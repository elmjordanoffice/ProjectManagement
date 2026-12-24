import { round } from '../geometry';
import type { Shape } from './shapes';

/**
 * Who waits on whom, one person at a time (docs/ui/pages/workbench.md section 5): in the middle what this person has
 * promised, one block under the other; before it, on the reading side, what each promise waits for; after it, what waits
 * for each. A line for every link. Places are counted from the reading side, as in every drawing.
 */
export interface WebPromise {
  id: string;
  height: number;
  /** What it waits for, in the order it should be read. One that is itself in the middle isn't repeated at the side. */
  before: readonly string[];
  /** What waits for it. */
  after: readonly string[];
}

export interface WebPlace {
  id: string;
  y: number;
  height: number;
}

export interface WebLine {
  side: 'before' | 'after';
  /** Where it leaves the gap's start edge and where it reaches its end edge. */
  from: number;
  to: number;
  /** The work that comes first, and the work that waits for it. */
  first: string;
  then: string;
}

export interface WebLayout {
  promises: (WebPlace & { /** It comes straight after the block over it. */ follows: boolean })[];
  before: WebPlace[];
  after: WebPlace[];
  lines: WebLine[];
  height: number;
}

/**
 * Each promise takes the room its neighbours need. A neighbour stands at the first promise that names it, and a second
 * line reaches it from the next, so nobody is on the page twice.
 */
export function layoutWeb(promises: readonly WebPromise[], heightOf: (side: 'before' | 'after', id: string) => number, { gap = 26, apart = 0 }: { gap?: number; /** Between two neighbours under each other. */ apart?: number } = {}): WebLayout {
  const own = new Set(promises.map((p) => p.id));
  const seen = { before: new Set<string>(), after: new Set<string>() };
  const out: WebLayout = { promises: [], before: [], after: [], lines: [], height: 0 };
  let y = 0;
  promises.forEach((promise, i) => {
    const sides = (['before', 'after'] as const).map((side) => {
      const ids = promise[side].filter((id) => !own.has(id) && !seen[side].has(id));
      for (const id of ids) seen[side].add(id);
      const heights = ids.map((id) => heightOf(side, id));
      return { side, ids, heights, height: heights.reduce((sum, h) => sum + h, 0) + Math.max(0, ids.length - 1) * apart };
    });
    const height = Math.max(promise.height, ...sides.map((s) => s.height));
    const middle = y + height / 2;
    const above = promises[i - 1];
    out.promises.push({ id: promise.id, y: middle - promise.height / 2, height: promise.height, follows: !!above && promise.before.includes(above.id) });
    for (const { side, ids, heights, height: all } of sides) {
      let at = middle - all / 2;
      ids.forEach((id, k) => {
        out[side].push({ id, y: at, height: heights[k]! });
        at += heights[k]! + apart;
      });
    }
    y += height + gap;
  });
  out.height = Math.max(0, y - gap);
  const middleOf = (places: readonly WebPlace[], id: string) => {
    const place = places.find((p) => p.id === id);
    return place && place.y + place.height / 2;
  };
  for (const promise of promises) {
    const middle = middleOf(out.promises, promise.id)!;
    for (const id of promise.before) {
      const from = middleOf(out.before, id);
      if (from !== undefined) out.lines.push({ side: 'before', from, to: middle, first: id, then: promise.id });
    }
    for (const id of promise.after) {
      const to = middleOf(out.after, id);
      if (to !== undefined) out.lines.push({ side: 'after', from: middle, to, first: promise.id, then: id });
    }
  }
  return out;
}

/** How a line stands: red and heavier where what comes first is late, faded while another one is looked at. */
export interface WebLook {
  late: (id: string) => boolean;
  /** The piece that is looked at; its own lines keep their ink. */
  lit: string | null;
}

/** The lines of one gap, the late ones over the rest. */
export function webLines(lines: readonly WebLine[], width: number, { late, lit }: WebLook): Shape[] {
  const half = round(width / 2);
  return [...lines]
    .sort((a, b) => Number(late(a.first)) - Number(late(b.first)))
    .map(({ from, to, first, then }) => ({
      d: `M0 ${round(from)}C${half} ${round(from)} ${half} ${round(to)} ${round(width)} ${round(to)}`,
      line: late(first) ? ('late' as const) : ('planned' as const),
      width: late(first) ? 2.5 : 1.5,
      ...(lit !== null && lit !== first && lit !== then ? { opacity: 0.2 } : {}),
    }));
}
