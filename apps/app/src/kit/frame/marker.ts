/**
 * The dark place in a phone's tab bar on its way from one tab to another, apart from the browser. Its two ends are two
 * springs: the one ahead answers sooner than the one that follows, so it grows long as it sets off and round as it arrives.
 */
import { springAt, type Going } from './smooth';

/** Where its two ends are across the window, `low` the one nearer its left side, in points, and how fast they go, in points a second. */
export interface Ends {
  low: Going;
  high: Going;
}
/** Where they are to stand, and how soon each answers. */
export interface Aim {
  low: number;
  high: number;
  soon: { low: number; high: number };
}

/** How soon they answer, in seconds: to a press, and to the thumb that takes the place along. */
export const TO_TAB = { ahead: 0.22, behind: 0.4 } as const;
export const TO_THUMB = { ahead: 0.1, behind: 0.2 } as const;

const RATE = 60;
/** Nobody sees less than this, in points and in points a second. */
const NEAR = { off: 0.2, speed: 8 } as const;

export const restsAt = (low: number, high: number): Ends => ({ low: { way: low, speed: 0 }, high: { way: high, speed: 0 } });

/** The end on the side it goes to is the one ahead. */
export function aimAt(from: Ends, low: number, high: number, { ahead, behind }: { ahead: number; behind: number }): Aim {
  const up = low + high > from.low.way + from.high.way;
  return { low, high, soon: up ? { low: behind, high: ahead } : { low: ahead, high: behind } };
}

export const endsAt = (from: Ends, aim: Aim, t: number): Ends => ({
  low: springAt(from.low, aim.low, aim.soon.low, t),
  high: springAt(from.high, aim.high, aim.soon.high, t),
});

/** Where its ends are in every frame, until they are there. */
export function waysOf(from: Ends, aim: Aim): Ends[] {
  const all = [from];
  const there = (one: Going, to: number) => Math.abs(one.way - to) < NEAR.off && Math.abs(one.speed) < NEAR.speed;
  for (let i = 1; i < RATE * 2; i += 1) {
    const ends = endsAt(from, aim, i / RATE);
    if (there(ends.low, aim.low) && there(ends.high, aim.high)) break;
    all.push(ends);
  }
  return [...all, restsAt(aim.low, aim.high)];
}

/** It gets this much thinner on each side at most, and the whole of it at this speed. */
const THINNER = { most: 3, at: 2700 } as const;

/** How it is drawn, from its middle: `y` and `height` are a tab's. */
export function drawn({ low, high }: Ends, y: number, height: number): { x: number; y: number; w: number; h: number } {
  const thinner = THINNER.most * Math.min(1, (Math.abs(low.speed) + Math.abs(high.speed)) / THINNER.at);
  const h = height - 2 * thinner;
  return { x: (low.way + high.way) / 2, y: y + height / 2, w: Math.max(h, high.way - low.way), h };
}

/** What is written on a tab is as wide as this. */
const WORDS = 32;

/** How much of what is written round `middle` stands on the dark. */
export const litAt = ({ low, high }: Ends, middle: number): number => Math.min(1, Math.max(0, (Math.min(high.way, middle + WORDS / 2) - Math.max(low.way, middle - WORDS / 2)) / WORDS));
