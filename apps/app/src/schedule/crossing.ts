/**
 * The numbers of the way between Today and the Schedule, apart from the browser. `way` is how much of it is behind: 0 is
 * Today and 1 is the Schedule. Both pages and what travels between them follow the one number, so it can be turned round
 * anywhere, from where it is and with the speed it has.
 */
import type { Going } from '../kit/frame/smooth';

/** How soon it answers, in seconds, there and back. */
export const CROSSES = { there: 0.42, back: 0.36 } as const;

/** The page that goes has gone by this much of the way; the one that comes is seen from here to there. */
const GONE = 0.32;
const COMES = [0.22, 0.7] as const;
/** The page's own mark comes under what has travelled as it lands, and only then does what travelled go. */
const LANDS = { comes: [0.97, 0.988], goes: [0.99, 0.998] } as const;

const between = (n: number) => Math.min(1, Math.max(0, n));

/** Where a way begins, or was turned round, and how strong each page was then. */
export interface Turn {
  from: Going;
  to: 0 | 1;
  goes: number;
  comes: number;
}

/** How strong both pages are. No edge of one is ever seen over the words of the other. */
export function strengths({ from, to, goes, comes }: Turn, way: number): { goes: number; comes: number } {
  const far = to - from.way;
  const gone = far === 0 ? 1 : between((way - from.way) / far);
  return { goes: goes * (1 - between(gone / GONE)), comes: comes + (1 - comes) * between((gone - COMES[0]) / (COMES[1] - COMES[0])) };
}

/** A place in the window. */
export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A tick of a late row, and how strong it is there. */
export interface Tick extends Place {
  strength: number;
}

/**
 * Where each of the ticks goes: together they are the red end of the bar, the oldest day at the side reading starts from. The
 * same number of days on another scale, so however many there are they leave no gap.
 */
export function laidDown(ticks: number, bar: Place, rtl: boolean): Place[] {
  const width = bar.width / ticks;
  return Array.from({ length: ticks }, (_, i) => ({ ...bar, x: bar.x + (rtl ? ticks - 1 - i : i) * width, width }));
}

/** How strong the page's own mark is where a tick lands, and what has travelled there, by how much of the whole way it has come to that side. */
export const landing = (there: number): { own: number; travels: number } => ({
  own: between((there - LANDS.comes[0]) / (LANDS.comes[1] - LANDS.comes[0])),
  travels: 1 - between((there - LANDS.goes[0]) / (LANDS.goes[1] - LANDS.goes[0])),
});

/** By this much of the way every tick is as strong as the bar it becomes. */
const FULL = 0.3;

/** A tick on its way, as the browser moves it: it is laid out at the size it has in the bar, and only stands elsewhere and at another scale. */
export function tickAt(tick: Tick, end: Place, way: number): { transform: string; opacity: number } {
  const mix = (a: number, b: number) => a + (b - a) * way;
  const [x, y] = [mix(tick.x, end.x), mix(tick.y, end.y)];
  const [across, down] = [mix(tick.width, end.width) / end.width, mix(tick.height, end.height) / end.height];
  return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${across.toFixed(4)}, ${down.toFixed(4)})`, opacity: Number((tick.strength + (1 - tick.strength) * between(way / FULL)).toFixed(3)) };
}
