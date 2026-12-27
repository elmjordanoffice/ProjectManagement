/**
 * The way of a ruler's days under its mark, apart from what draws them. They go with the hand one to one, follow it less and less
 * past the first and the last of them, and let go they run on as fast as the hand was and stop on a working day. `way` is the
 * day in the middle, which may be a part of one.
 */
import { answers, springAt, type Going } from '../../kit/frame/smooth';

export interface Ends {
  first: number;
  last: number;
}

/** How soon the days answer, in seconds: let go of, to a day that was pressed, and to one that a button, a key or a page gives. */
export const ROLLS = { letGo: 0.34, pressed: 0.26, given: 0.22 } as const;
/** How much of its speed a hand leaves with them from one millisecond to the next. */
const KEEPS = 0.99;
/** How they follow past an end: by this much at first, and never further than so many points. */
const GIVES = 0.55;
const MOST = 108;
/** How many days a working one is looked for on each side. */
const LOOKS = 14;

const past = (points: number) => (points * MOST * GIVES) / (MOST + GIVES * points);

/** The day under the mark while the hand is `day` of the way, at `pitch` points a day. */
export function follows(day: number, { first, last }: Ends, pitch: number): number {
  if (day < first) return first - past((first - day) * pitch) / pitch;
  if (day > last) return last + past((day - last) * pitch) / pitch;
  return day;
}

/** The day they stop on, let go of at `way` with `speed` days a second: a working day, unless there is none near. */
export function stopsOn({ way, speed }: Going, { first, last }: Ends, isOff: (day: number) => boolean): number {
  const runs = ((speed / 1000) * KEEPS) / (1 - KEEPS);
  const day = Math.min(last, Math.max(first, Math.round(way + runs)));
  const ahead = speed < 0 ? -1 : 1;
  for (let far = 0; far <= LOOKS; far += 1) for (const one of [day + far * ahead, day - far * ahead]) if (one >= first && one <= last && !isOff(one)) return one;
  return day;
}

/** From where they are to a day. A longer way takes a little longer, so that no day jumps. */
export interface Roll {
  from: Going;
  to: number;
  soon: number;
}
export const roll = (from: Going, to: number, how: keyof typeof ROLLS, pitch: number): Roll => ({ from, to, soon: answers(ROLLS[how], Math.abs(to - from.way) * pitch) });
export const rolledAt = ({ from, to, soon }: Roll, ms: number): Going => springAt(from, to, soon, ms / 1000);

const RATE = 60;
/** So near its end, in points and in points a second, that nobody sees the rest. */
const NEAR = 0.2;
const SLOW = 8;

/** The day in the middle at every frame, until they stand. */
export function rolled(of: Roll, pitch: number): number[] {
  const all = [of.from.way];
  for (let i = 1; i < RATE * 3; i += 1) {
    const { way, speed } = rolledAt(of, (i / RATE) * 1000);
    if (Math.abs(way - of.to) * pitch < NEAR && Math.abs(speed) * pitch < SLOW) break;
    all.push(way);
  }
  return [...all, of.to];
}
