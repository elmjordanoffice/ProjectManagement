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

/** Round a corner: first along the one side and then along the other, each in its own time. */
export interface Bend {
  x: Span;
  y: Span;
}
/** The first has all but arrived as the second sets out, so what it goes round is never under it. */
const [FIRST, THEN]: [Span, Span] = [[0, 225], [160, GOES]];
export const BENDS: readonly Bend[] = [{ x: FIRST, y: THEN }, { x: THEN, y: FIRST }];

/** How far along a thing is at a time, across and down. The two are one where it goes straight. */
export interface Way {
  ms: number;
  x: number;
  y: number;
}
export const wayOn = (ms: number, bend: Bend | null = null): Way => ({ ms, x: wayAt(ms, bend?.x), y: wayAt(ms, bend?.y) });
/** The frames of a way, one after the other. */
export const framed = (at: (way: Way) => Keyframe, bend: Bend | null = null): Keyframe[] => Array.from({ length: STEPS + 1 }, (_, i) => at(wayOn((GOES * i) / STEPS, bend)));

/**
 * What a part does beside going with its tile: buttons that stood at the end of the words and now stand under them go down
 * first and then along, or they would go through the words. `by`: how far the tile itself goes.
 */
export interface Turn {
  by: { x: number; y: number };
  x: Span;
  y: Span;
}
export const mid = (from: number, to: number, on: 'x' | 'y', way: Way, turn: Turn | null): number =>
  turn ? to + turn.by[on] * (1 - way[on]) + (from - to - turn.by[on]) * (1 - wayAt(way.ms, turn[on])) : from + (to - from) * way[on];
export const between = (from: Box, to: Box, way: Way, turn: Turn | null = null): Box => ({
  l: mid(from.l, to.l, 'x', way, turn),
  t: mid(from.t, to.t, 'y', way, turn),
  r: mid(from.r, to.r, 'x', way, turn),
  b: mid(from.b, to.b, 'y', way, turn),
});

/** One that goes from where it stood to where it stands, straight or round a corner. */
export type Goes = readonly [from: Box, to: Box, bend?: Bend | null];
/** Where it is at a time. */
export const goneBy = ([from, to, bend]: Goes, ms: number): Box => between(from, to, wayOn(ms, bend));
const far = ([from, to]: Goes) => Math.hypot((from.l + from.r - to.l - to.r) / 2, from.t - to.t);
/** Each kind of way at the times it is looked at, from its first moment on. */
const LOOKS = 2 * STEPS;
const looked = new Map([null, ...BENDS].map((bend) => [bend, Array.from({ length: LOOKS + 1 }, (_, i) => wayOn((GOES * i) / LOOKS, bend))]));
/** Whether the one would lie on the other at some time of its way, though it doesn't as they set out. */
function meets([from, to, bend = null]: Goes, [other, its, round = null]: Goes): boolean {
  const on = looked.get(bend)!.map((way, i) => {
    const { l, t, r, b } = common(between(from, to, way), between(other, its, looked.get(round)![i]!));
    return r - l > 12 && b - t > 12;
  });
  return !on[0] && on.includes(true);
}
/**
 * How each of the tiles gets to its place as a whole box: straight, or else round the corner of what stands in its way. `past`:
 * what is in hand, which nothing goes over, and what goes from there. Whoever goes less far has the way, and one that has none
 * left isn't among them.
 */
export function routes<K>(all: ReadonlyMap<K, Goes>, past: readonly Goes[]): Map<K, Goes> {
  const found = new Map<K, Goes>();
  for (const [key, [from, to]] of [...all].sort(([, a], [, b]) => far(a) - far(b))) {
    const ways: Goes[] = far([from, to]) > 1 ? [[from, to], ...BENDS.map((bend): Goes => [from, to, bend])] : [[from, to]];
    const way = ways.length > 1 ? ways.find((one) => ![...past, ...found.values()].some((other) => meets(one, other))) : ways[0];
    if (way) found.set(key, way);
  }
  return found;
}
