/**
 * The lifecycle track (docs/design-system.md section 14.4): the stages in the reading direction as
 * one 8-thick path, ink up to and including the current stage, `fill` after it, with a band beneath
 * the stages that a continuing activity runs alongside (Keeping on course, beneath Planning and
 * Delivering). Across on tablet and desktop; down on a phone.
 */
import { clamp, round } from './geometry';
import { MARK, type Dir } from './sizes';

export type StageState = 'done' | 'current' | 'ahead';

export interface LifecycleStage {
  index: number;
  state: StageState;
  /** The stage's point on the path. */
  x: number;
  y: number;
  /** The stage's own column (across) or row (down), for its name and its tap area. */
  slot: { x: number; y: number; width: number; height: number };
}

export interface LifecycleLayout {
  thickness: number;
  stages: LifecycleStage[];
  /** The path from the first stage to the last, split where the ink run ends. */
  done: { x1: number; y1: number; x2: number; y2: number } | null;
  ahead: { x1: number; y1: number; x2: number; y2: number } | null;
  band: { x: number; y: number; width: number; height: number } | null;
  width: number;
  height: number;
}

export function stageStates(count: number, current: number): StageState[] {
  return Array.from({ length: count }, (_, i) => (i < current ? 'done' : i === current ? 'current' : 'ahead'));
}

export function layoutLifecycle({
  count,
  current,
  width,
  drawing,
  band,
  slotHeight = 44,
  bandHeight = 8,
  lane,
  dir = 'ltr',
}: {
  count: number;
  /** The current stage's index; below 0 nothing has started, at `count` or more every stage is done. */
  current: number;
  width: number;
  drawing: 'across' | 'down';
  /** The stages a continuing activity runs beneath, by index, inclusive. */
  band?: { from: number; to: number } | null;
  /** Down, each stage's row; across, the height of the row of names under the path. */
  slotHeight?: number;
  bandHeight?: number;
  /** Down, the width of the strip the path runs in, wide enough for the markers drawn on it; by default the path's own thickness. */
  lane?: number;
  dir?: Dir;
}): LifecycleLayout {
  const n = Math.max(0, Math.floor(count));
  const thickness = MARK.path;
  if (n === 0) return { thickness, stages: [], done: null, ahead: null, band: null, width, height: 0 };
  const states = stageStates(n, Math.floor(current));
  const lastInk = clamp(Math.floor(current), -1, n - 1);
  const b = band ? { from: clamp(band.from, 0, n - 1), to: clamp(band.to, 0, n - 1) } : null;
  if (drawing === 'across') {
    const column = width / n;
    const along = (i: number) => (i + 0.5) * column;
    const px = (v: number) => round(dir === 'rtl' ? width - v : v);
    const y = thickness / 2;
    const stages = states.map((state, i) => ({
      index: i,
      state,
      x: px(along(i)),
      y,
      slot: { x: round(dir === 'rtl' ? width - (i + 1) * column : i * column), y: 0, width: round(column), height: thickness + slotHeight },
    }));
    const first = along(0);
    const last = along(n - 1);
    const split = lastInk < 0 ? first : along(lastInk);
    return {
      thickness,
      stages,
      done: lastInk >= 0 && n > 1 ? { x1: px(first), y1: y, x2: px(split), y2: y } : null,
      ahead: split < last ? { x1: px(split), y1: y, x2: px(last), y2: y } : null,
      band: b
        ? {
            x: round(dir === 'rtl' ? width - (b.to + 1) * column : b.from * column),
            y: thickness + slotHeight + MARK.labelGap,
            width: round((b.to - b.from + 1) * column),
            height: bandHeight,
          }
        : null,
      width,
      height: thickness + slotHeight + (b ? MARK.labelGap + bandHeight : 0),
    };
  }
  // Down: the path on the start side, centred in its lane so its markers are whole; each stage a row;
  // the band is a strip beside the rows it spans.
  const pathX = (b ? bandHeight + MARK.labelLine : 0) + Math.max(lane ?? thickness, thickness) / 2;
  const px = (v: number) => round(dir === 'rtl' ? width - v : v);
  const rowY = (i: number) => (i + 0.5) * slotHeight;
  const stages = states.map((state, i) => ({
    index: i,
    state,
    x: px(pathX),
    y: rowY(i),
    slot: { x: 0, y: i * slotHeight, width, height: slotHeight },
  }));
  const split = lastInk < 0 ? rowY(0) : rowY(lastInk);
  return {
    thickness,
    stages,
    done: lastInk >= 0 && n > 1 ? { x1: px(pathX), y1: rowY(0), x2: px(pathX), y2: split } : null,
    ahead: split < rowY(n - 1) ? { x1: px(pathX), y1: split, x2: px(pathX), y2: rowY(n - 1) } : null,
    band: b ? { x: dir === 'rtl' ? round(width - bandHeight) : 0, y: b.from * slotHeight, width: bandHeight, height: (b.to - b.from + 1) * slotHeight } : null,
    width,
    height: n * slotHeight,
  };
}
