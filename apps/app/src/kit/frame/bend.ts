/**
 * The bend at the edge of a pane of glass on the web: how far what is behind it is pulled in, point by point, as the picture
 * an SVG displacement filter reads. Nothing here needs a browser; `useBend` puts it in one.
 */

export interface PaneSize {
  width: number;
  height: number;
  corner: number;
}

/** How far the edge pulls, in points, on a pane with room for it. */
const STRENGTH = 62;
const ROOM = 30;
/** How fast it dies away from the edge. */
const FALL = 2.4;
/** A corner that is hardly round bends as if it were this round. */
const LEAST = 14;
/** Red is pulled this much more than green, and blue this much less, which leaves a trace of colour. */
export const PARTING = 0.13;
/** A map with more points than this is drawn at half its size: it is smooth, and the filter stretches it. */
const FINE = 40_000;

/** Whether a browser bends what is behind an element. Chromium alone does; the rest drop the whole declaration that asks for it. */
export function canBend(agent: string): boolean {
  return /Chrome\/\d/.test(agent);
}

/** Panes with the same key share one filter. Their kind makes no difference to it. */
export function bendKey({ width, height, corner }: PaneSize): string {
  return `${width}x${height}r${corner}`;
}

/** How far in from its edge a pane bends, and how strongly. */
export function bendOf({ width, height, corner }: PaneSize): { reach: number; strength: number } {
  const reach = Math.min(Math.max(corner, LEAST) * 1.05, Math.min(width, height) / 2);
  return { reach, strength: STRENGTH * Math.min(1, reach / ROOM) };
}

export interface BendMap {
  width: number;
  height: number;
  /** How many points of the pane one point of the map stands for, each way. */
  step: number;
  /** Four bytes a point: the pull along in red and down in green, 128 being none. */
  data: Uint8ClampedArray<ArrayBuffer>;
}

export function bendMap(size: PaneSize): BendMap {
  const { corner } = size;
  const { reach } = bendOf(size);
  const step = size.width * size.height > FINE ? 2 : 1;
  const [width, height] = [Math.ceil(size.width / step), Math.ceil(size.height / step)];
  const data = new Uint8ClampedArray(width * height * 4);
  // Nothing is pulled in the middle, which is most of a pane.
  new Uint32Array(data.buffer).fill(0xff808080);
  const set = (column: number, row: number, x: number, y: number) => {
    const at = (row * width + column) * 4;
    data[at] = 128 + x * 127;
    data[at + 1] = 128 + y * 127;
  };
  // One quarter is worked out and turned over for the others.
  for (let row = 0; row < height / 2; row++) {
    const y = (row + 0.5) * step;
    for (let column = 0; column < width / 2; column++) {
      const x = (column + 0.5) * step;
      if (x > reach + corner && y > reach) break;
      const [along, down] = [corner - x, corner - y];
      let inside: number;
      let [towardsX, towardsY] = [0, 0];
      if (along > 0 && down > 0) {
        const far = Math.hypot(along, down);
        inside = corner - far;
        [towardsX, towardsY] = [along / far, down / far];
      } else if (x < y) {
        inside = x;
        towardsX = 1;
      } else {
        inside = y;
        towardsY = 1;
      }
      if (inside >= reach) continue;
      const pull = (1 - Math.max(0, inside) / reach) ** FALL;
      const [px, py] = [towardsX * pull, towardsY * pull];
      const [last, foot] = [width - 1 - column, height - 1 - row];
      set(column, row, px, py);
      set(last, row, -px, py);
      set(column, foot, px, -py);
      set(last, foot, -px, -py);
    }
  }
  return { width, height, step, data };
}

/** Things made once per size and corner and shared by the panes that have them. A few that nobody uses any more are kept for the next. */
export function shelf<T>(make: (size: PaneSize) => T, drop: (made: T) => void, spare = 6) {
  const held = new Map<string, { made: T; users: number }>();
  return {
    take(size: PaneSize): T {
      const key = bendKey(size);
      const was = held.get(key);
      if (was) {
        was.users++;
        return was.made;
      }
      const made = make(size);
      held.set(key, { made, users: 1 });
      return made;
    },
    give(size: PaneSize): void {
      const key = bendKey(size);
      const was = held.get(key);
      if (!was) return;
      was.users--;
      if (was.users > 0) return;
      // It goes to the end of the line of those that are free.
      held.delete(key);
      held.set(key, was);
      const free = [...held].filter(([, one]) => one.users === 0);
      for (const [old, one] of free.slice(0, Math.max(0, free.length - spare))) {
        held.delete(old);
        drop(one.made);
      }
    },
  };
}
