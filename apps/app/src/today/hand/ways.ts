/** Where the tiles of the morning stand and how they get there (`passing.ts`): boxes on the page, and how far along they are at a time. */

/** From where a tile stood to where it stands, in milliseconds. */
export const GOES = 316;
export const EASE = [0.42, 0, 0.12, 1] as const;
/** As many frames of a way are worked out as make it even. */
export const STEPS = 20;

/** In points of the window, from its own first corner: a drawing on its way knows no language. */
export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
export const wide = (b: Box) => b.r - b.l;
export const high = (b: Box) => b.b - b.t;
export const boxOf = (node: Element | Range): Box => {
  const at = node.getBoundingClientRect();
  return { l: at.left, t: at.top, r: at.right, b: at.bottom };
};
export const shifted = (box: Box, dx: number, dy: number): Box => ({ l: box.l + dx, r: box.r + dx, t: box.t + dy, b: box.b + dy });
/** The corner that words begin at. */
export const startOf = (box: Box, rtl: boolean): number => (rtl ? box.r : box.l);
/** What the two have in common; where they have nothing, it is less than nothing wide or high. */
export const common = (a: Box, b: Box): Box => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });

export type Span = readonly [from: number, to: number];
export const ALL: Span = [0, GOES];

/** How far along a thing is at a time. All four edges of a tile and all that is in it go together, so it is one box on its whole way. */
export function wayAt(ms: number, [from, to]: Span = ALL): number {
  const x = Math.min(1, Math.max(0, (ms - from) / (to - from)));
  const at = (u: number, a: number, b: number) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  let [low, up] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const u = (low + up) / 2;
    if (at(u, EASE[0], EASE[2]) < x) low = u;
    else up = u;
  }
  return at(low, EASE[1], EASE[3]);
}
/** The frames of a way, one after the other. */
export const framed = (at: (way: number, ms: number) => Keyframe): Keyframe[] => Array.from({ length: STEPS + 1 }, (_, i) => at(wayAt((GOES * i) / STEPS), (GOES * i) / STEPS));

/**
 * What a part does beside going with its tile: buttons that stood at the end of the words and now stand under them go down
 * first and then along, or they would go through the words. `by`: how far the tile itself goes.
 */
export interface Turn {
  by: { x: number; y: number };
  x: Span;
  y: Span;
}
export const mid = (from: number, to: number, on: 'x' | 'y', way: number, ms: number, turn: Turn | null): number =>
  turn ? to + turn.by[on] * (1 - way) + (from - to - turn.by[on]) * (1 - wayAt(ms, turn[on])) : from + (to - from) * way;
export const between = (from: Box, to: Box, way: number, ms = 0, turn: Turn | null = null): Box => ({
  l: mid(from.l, to.l, 'x', way, ms, turn),
  t: mid(from.t, to.t, 'y', way, ms, turn),
  r: mid(from.r, to.r, 'x', way, ms, turn),
  b: mid(from.b, to.b, 'y', way, ms, turn),
});

/** One that goes from where it stood to where it stands. */
export type Goes = readonly [from: Box, to: Box];
const far = ([from, to]: Goes) => Math.hypot((from.l + from.r - to.l - to.r) / 2, from.t - to.t);
/** Whether the one would lie on the other at some time of its way, though it doesn't as they set out. */
function meets(one: Goes, other: Goes): boolean {
  const on = (way: number) => {
    const { l, t, r, b } = common(between(...one, way), between(...other, way));
    return r - l > 12 && b - t > 12;
  };
  return !on(0) && Array.from({ length: 19 }, (_, i) => (i + 1) / 20).some(on);
}
/** Those whose straight way would lead over the place of the thing in hand, or over another that goes less far: they can't go it as a whole box. */
export function crossing<K>(all: ReadonlyMap<K, Goes>, place: Goes | null): Set<K> {
  return new Set(
    [...all].filter(([, one]) => far(one) > 1 && ((place && meets(one, place)) || [...all.values()].some((other) => other !== one && far(other) < far(one) && meets(one, other)))).map(([key]) => key),
  );
}
