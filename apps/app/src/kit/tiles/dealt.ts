/**
 * The numbers of a stack of questions, apart from the browser: how an answered card leaves it, how the next one comes to the
 * front from where it waited, and how the front one goes along with a thumb. Everything follows from how much of its way a
 * card has gone, so it can be turned round anywhere.
 */
import { part, type Box } from './parting';

/** How soon each answers, in seconds, and how long it waits first, in milliseconds. */
export const DEALS = {
  /** The answered card goes once its answer was seen, and the next one comes when it is all but gone. */
  leaves: { soon: 0.3, after: 50 },
  follows: { soon: 0.4, after: 110 },
  /** Taken back, or refused: the same card again. */
  returns: { soon: 0.36, after: 40 },
  /** A card behind is pressed. */
  brought: { soon: 0.46, after: 0 },
  /** Let go by a thumb: over the side, or back to where it was. */
  thrown: { soon: 0.28, after: 0 },
  settles: { soon: 0.34, after: 0 },
} as const;

/** What was done is said once the card that stood there is all but gone, in milliseconds, and comes from this many points below its place. */
export const SAYS = { after: 160, takes: 260, from: 8 } as const;

/** The card leaves whole, as every box does: up, a little smaller. `way` is how much of it is there. */
const UP = 28;
export const leavingAt = (way: number) => `translateY(${(-UP * (1 - way)).toFixed(2)}px) scale(${(1 - 0.03 * (1 - way)).toFixed(4)})`;

/** The front card goes back into the stack: it is let go before the one that takes its place has come. */
export const backAt = (p: number) => ({ opacity: 1 - part(p, 0.02, 0.34), transform: `scale(${(1 - 0.04 * p).toFixed(4)})` });

/** A card on its way from one place in the stack to another, from the place it has in the end. Its top goes from the one top to the other. */
export function placedAt(p: number, from: Box, to: Box): string {
  const size = 1 + (from.w / to.w - 1) * (1 - p);
  const x = (from.x + from.w / 2 - to.x - to.w / 2) * (1 - p);
  const y = (from.y - to.y) * (1 - p) - ((1 - size) * to.h) / 2;
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${size.toFixed(4)})`;
}

/** What a card showed gives way to what it shows now, each moving by this much. One of them can always be read. */
const MOVES = 8;
export const showsAt = (p: number) => {
  const now = part(p, 0.16, 0.54);
  const was = 1 - part(p, 0.18, 0.56);
  return { now, was, nowBy: MOVES * (1 - now), wasBy: -MOVES * (1 - was) };
};

const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** The front card under a thumb that has taken it `x` points along: it turns as far as it is pulled, and rises a little. */
export const pulledAt = (x: number): string => `translateX(${x.toFixed(2)}px) rotate(${between(x * 0.018, -7, 7).toFixed(3)}deg) scale(${(1 + 0.012 * Math.min(1, Math.abs(x) / 60)).toFixed(4)})`;
/** And how far those behind it have come up by then, in a stack this wide. */
export const cameUp = (x: number, width: number): number => 0.92 * Math.min(1, Math.abs(x) / (width * 0.7));

/** How far it would still run by itself with this speed, in points a second. */
const runsOn = (speed: number) => ((speed / 1000) * 0.99) / (1 - 0.99);
/** Let go here, it goes to the end of the stack: it is past the middle, or was thrown there. Otherwise it goes back. */
export function goesOver(x: number, speed: number, width: number): boolean {
  const far = x + runsOn(speed);
  return Math.abs(far) > width * 0.45 && Math.sign(far) === Math.sign(x);
}
