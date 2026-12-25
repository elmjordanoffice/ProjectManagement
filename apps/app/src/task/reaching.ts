/**
 * The numbers of a milestone being reached, apart from the browser: the line runs to its stone, the stone fills, and one thin
 * line goes out from it as from a stone dropped in water. What that line passes has changed because of it, and is seen then.
 * All in milliseconds and points.
 */
import { framesOf, lasts } from '../kit/frame/smooth';

/** The line, from the stone before. */
export const RUNS = 560;
/** The one line that goes out, how long it takes, and how wide it is drawn: a browser draws an edge in whole points, and it is seen at from half to the whole of its size. */
export const GOES = 900;
export const WIDTH = 2;
/** It starts at the stone's own edge. */
const FROM = 9;
/** It slows as it goes, as one in water does. */
const SLOWS = 1.7;

/** How far out the line is after `t`, on its way to `reach`. */
export const outAt = (t: number, reach: number): number => FROM + (1 - (1 - Math.min(1, t / GOES)) ** SLOWS) * reach;
/** When it passes something this far away: at once where that is nearer than it starts. */
export const passes = (distance: number, reach: number): number => GOES * (1 - (1 - Math.min(1, Math.max(0, (distance - FROM) / reach))) ** (1 / SLOWS));

/** How large the filled stone is at every frame, as a part of its size. It has weight: it goes a little past it, once. */
export const FILLS = framesOf({ way: 0, speed: 0 }, 1, 0.3, 0.72);
/** It is full this long after it began, and then only comes to rest. */
export const FULL = lasts(FILLS.findIndex((way) => way >= 1) + 1);

/**
 * The line that goes out is about as thin at the end as at the start, and is only ever moved by its scale. So it is a few
 * rings, each twice as large as the one before: one takes over when the line is at half its size, and gives way at the whole of it.
 */
export interface Ring {
  /** Its own size, from its middle. */
  radius: number;
  /** When it takes over, and for how long. */
  after: number;
  takes: number;
  at: { scale: number; opacity: number }[];
}
/** How strong the line is at first, and how much of its way it goes before it begins to fade. It has gone by the time it is all the way out. */
const STRONG = 0.42;
const FADES = 0.35;
const strongAt = (t: number) => STRONG * (1 - Math.max(0, t / GOES - FADES) / (1 - FADES));
export function rings(reach: number): Ring[] {
  const all: Ring[] = [];
  for (let radius = FROM * 2; radius / 2 < outAt(GOES, reach); radius *= 2) {
    const after = passes(radius / 2, reach);
    const takes = passes(radius, reach) - after;
    const steps = Math.max(1, Math.round(takes / (1000 / 60)));
    const at = Array.from({ length: steps + 1 }, (_, i) => after + (takes * i) / steps);
    all.push({ radius, after, takes, at: at.map((t) => ({ scale: Number((outAt(t, reach) / radius).toFixed(4)), opacity: Number(strongAt(t).toFixed(3)) })) });
  }
  return all;
}
