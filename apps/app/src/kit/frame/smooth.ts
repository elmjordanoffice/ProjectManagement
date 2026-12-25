/**
 * How a box opens and goes. A box and what is in it are one thing: they move by where they stand and by how strong they are,
 * at the size they keep, and never one without the other. Each move is a spring that can be turned round at any moment,
 * from where it is and with the speed it has.
 *
 * `way` is how much of it is there: 0 is gone, 1 is open.
 */
export type Growth =
  /** A panel beside or over a page on a wide window: from the side of what was pressed. */
  | 'panel'
  /** A phone's sheet: whole, from under the window's foot. */
  | 'sheet'
  /** A menu, search, a source's words: from the corner its button stands at. */
  | 'menu'
  /** A message: up from under its own place. */
  | 'message';

/** Marks what the page has let go of and is still seen, on the web. */
export const LEAVING = 'data-leaving';

const between = (n: number) => Math.min(1, Math.max(0, n));

interface Moves {
  /** How soon it answers, in seconds, on the way in and out. None goes past its place. */
  opens: number;
  closes: number;
  /** By this much of the way in it is at its full strength; after this much of the way out nothing of it is left. */
  full: number;
  gone: number;
  /** How much smaller it is where it comes from. */
  scale: number;
  /** How far away it comes from, in points. */
  from: number;
}

export const moves: Record<Growth, Moves> = {
  panel: { opens: 0.38, closes: 0.3, full: 0.36, gone: 0.7, scale: 0.97, from: 28 },
  sheet: { opens: 0.44, closes: 0.36, full: 0, gone: 1, scale: 1, from: 0 },
  menu: { opens: 0.3, closes: 0.22, full: 0.4, gone: 0.7, scale: 0.94, from: 0 },
  message: { opens: 0.36, closes: 0.28, full: 0.45, gone: 0.7, scale: 1, from: 16 },
};

/** The rows under a fold, and what opens in it, which comes from a little over its place. */
export const folds = { opens: 0.32, closes: 0.26, from: 6 };
/** How strong what is in a fold is on the way: it comes once there is room for its first line, and has gone while there still is. */
export const unfolded = (way: number) => between((way - 0.15) / 0.6);

/** A press: where in the window, and when, in milliseconds. */
export interface Asked {
  x: number;
  y: number;
  time: number;
}

/** What is in a box takes a press on the spot it was opened from only this long after, in milliseconds. */
export const TAKES = 130;
/** A finger's width, in points, and how far a mouse slips in a shaking hand. */
const SPOT = 44;
const SLIP = 8;

/** How a browser counts a press of the mouse: the second half of a double click is counted two. Not every browser counts a finger's, and a key's has no count. */
export type Counted = 'alone' | 'half' | null;
export const countOf = ({ pointerType, detail }: { pointerType?: unknown; detail?: unknown }): Counted => (pointerType !== 'mouse' ? null : detail === 1 ? 'alone' : 'half');

/** Nobody can mean a press on what has not been on the screen. `drawn` is when it first had been, and null until then. */
export const isUnseen = (drawn: number | null, time: number): boolean => drawn === null || time < drawn;
/** Whether a press comes as soon as the second half of a double one: a click's comes that soon after the first, and a finger's that soon after there was something to see. */
export const isSoon = (asked: number, drawn: number, time: number, count: Counted): boolean => time - (count ? asked : drawn) < TAKES;
/**
 * Whether a press is meant for what is in the box. The second half of a double press on what opened it isn't. One that is
 * counted as the first of its kind is a press of its own, unless the hand has only slipped a little.
 */
export const isMeant = (asked: Asked | null, drawn: number | null, one: Asked, count: Counted): boolean =>
  drawn !== null && one.time >= drawn && !(asked && isSoon(asked.time, drawn, one.time, count) && Math.hypot(one.x - asked.x, one.y - asked.y) < (count === 'alone' ? SLIP : SPOT));

/** Where something is on its way, and how fast it goes, in ways a second. */
export interface Going {
  way: number;
  speed: number;
}

/** Near enough to its end that nobody sees the rest. */
const NEAR = 0.001;
/** Frames a second. */
const RATE = 60;
/** The most a sheet's edge goes in one frame, unless a finger threw it. More is seen as a jump. */
const STEP = 62;

/** How soon a spring answers that takes something this far, in seconds: never so soon that its edge jumps. */
export const answers = (soon: number, points: number) => Math.max(soon, (2 * Math.PI * points) / (Math.E * RATE * STEP));

/**
 * Where a spring that ends at `to` is after `t` seconds, and how fast. `damping` is 1 where nothing goes past its place.
 * Under 1 it goes a little past it and comes back, as a thing with weight does: at 0.8 by a sixtieth of its way, at 0.9 by nothing that is seen.
 */
export function springAt(from: Going, to: number, soon: number, t: number, damping = 1): Going {
  const pull = (2 * Math.PI) / soon;
  const off = from.way - to;
  const left = Math.exp(-damping * pull * t);
  if (damping < 1) {
    const swing = pull * Math.sqrt(1 - damping * damping);
    const push = (from.speed + damping * pull * off) / swing;
    const [cos, sin] = [Math.cos(swing * t), Math.sin(swing * t)];
    return { way: to + (off * cos + push * sin) * left, speed: (from.speed * cos - (off * swing + damping * pull * push) * sin) * left };
  }
  const push = from.speed + pull * off;
  return { way: to + (off + push * t) * left, speed: (from.speed - pull * push * t) * left };
}

/** The spring's way at every frame, until it is there. The first is where it starts and the last where it ends. */
export function framesOf(from: Going, to: number, soon: number, damping = 1): number[] {
  const all = [from.way];
  const pull = (2 * Math.PI) / soon;
  for (let i = 1; i < RATE * 4; i++) {
    const { way, speed } = springAt(from, to, soon, i / RATE, damping);
    if (Math.abs(way - to) < NEAR && Math.abs(speed) < NEAR * pull) break;
    all.push(way);
  }
  return [...all, to];
}

/** How long that many frames take, in milliseconds. */
export const lasts = (frames: number) => ((frames - 1) / RATE) * 1000;

/**
 * How strong it is on its way, from how strong it was where the way began. All of it has the one strength: glass, words,
 * edge and what dims the page behind it.
 */
export function strengthAt(how: Growth, to: 0 | 1, from: { way: number; strength: number }, way: number): number {
  const { full, gone } = moves[how];
  if (to === 1) return full && from.way < 1 ? from.strength + (1 - from.strength) * between((way - from.way) / (full * (1 - from.way))) : 1;
  return gone < 1 && from.way > 0 ? from.strength * (1 - between((from.way - way) / (gone * from.way))) : from.strength;
}

/** Points towards what was pressed, from the middle of what it opens. With nothing pressed it comes from the page's side. A message comes from under itself. */
export function towards(how: Growth, pressed: { x: number; y: number } | null, middle: { x: number; y: number }, rtl: boolean): { x: number; y: number } {
  const far = moves[how].from;
  if (how === 'message') return { x: 0, y: far };
  if (!pressed) return { x: rtl ? far : -far, y: 0 };
  const [x, y] = [pressed.x - middle.x, pressed.y - middle.y];
  const length = Math.hypot(x, y);
  return length < 1 ? { x: 0, y: far } : { x: (x / length) * far, y: (y / length) * far };
}
