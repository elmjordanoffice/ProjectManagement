/** Where the tiles of the morning stand and how they get there (`passing.ts`): boxes on the page, and the time each edge of one takes. */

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

export type Side = 'l' | 't' | 'r' | 'b';
export type Span = readonly [from: number, to: number];
/** When each edge of a tile goes. Its words go with the corner that they begin at. */
export type Pace = Record<Side, Span> & { words?: Span };
export const ALL: Span = [0, GOES];
export const EVEN: Pace = { l: ALL, t: ALL, r: ALL, b: ALL };
/** From one row to another it goes round what stands between them, and not behind it: along its own row first, or last. */
export const roundBy = (dx: number, dy: number): Pace => {
  if (Math.abs(dx) < 100 || Math.abs(dy) < 100) return EVEN;
  const [soon, late]: [Span, Span] = [[0, 230], [80, GOES]];
  return dy > 0 ? { l: soon, r: soon, t: late, b: late } : { l: late, r: late, t: soon, b: soon };
};
/** The edge of a tile that is outside the place of the thing in hand: soon in it when the tile comes, late out of it when it goes, so that what is outside holds words. */
export const edgeFirst = (tile: Box, place: Box, comes: boolean): Pace => {
  const span: Span = comes ? [0, 170] : [120, GOES];
  if (tile.t > place.b - 40) return { ...EVEN, b: span };
  return tile.l > place.l ? { ...EVEN, r: span } : { ...EVEN, l: span };
};

/** How far along an edge is at a time. */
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
export type Way = (side: Side) => number;
/** The frames of a way, one after the other. */
export const framed = (pace: Pace, at: (way: Way, ms: number) => Keyframe): Keyframe[] => Array.from({ length: STEPS + 1 }, (_, i) => at((side) => wayAt((GOES * i) / STEPS, pace[side]), (GOES * i) / STEPS));
/**
 * What a part does beside going with its tile: buttons that stood at the end of the words and now stand under them go down
 * first and then along, or they would go through the words. `by`: how far the tile itself goes.
 */
export interface Turn {
  by: { x: number; y: number };
  pace: Pace;
}
export const mid = (from: number, to: number, side: Side, way: Way, ms: number, turn: Turn | null): number => {
  if (!turn) return from + (to - from) * way(side);
  const by = side === 'l' || side === 'r' ? turn.by.x : turn.by.y;
  return to + by * (1 - way(side)) + (from - to - by) * (1 - wayAt(ms, turn.pace[side]));
};
export const between = (from: Box, to: Box, way: Way, ms = 0, turn: Turn | null = null): Box => {
  const side = (one: Side) => mid(from[one], to[one], one, way, ms, turn);
  return { l: side('l'), t: side('t'), r: side('r'), b: side('b') };
};
