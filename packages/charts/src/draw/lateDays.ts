import { marks as sizes } from '@almodeer/tokens';
import { countable, diamond, spanBar, ticks } from './marks';
import { dayScale, down, type Shape } from './shapes';

/** One thing that was owed by a day: the day it was due, the day it was delivered, and the day it was accepted. As day numbers. */
export interface LateDaysFacts {
  due: number;
  done: number;
  accepted: number | null;
}

export interface LateDaysDrawn {
  height: number;
  shapes: Shape[];
  /** Where the days between the due day and the delivery start, for the words that count them. */
  counted: number;
  width: number;
}

const HALF = 7;
/** Clear of a diamond, and of the bar that marks the delivery. */
const AIR = 4;
const TALL = 20;
const R = 6;

/**
 * Lateness is counted to the day a thing was delivered, never to the day it was accepted: a tick for each day late, then the
 * client's own days in ink. Past what anyone counts, each stretch is a bar on one scale of days. `top` is the room over it for words.
 */
export function lateDays({ due, done, accepted }: LateDaysFacts, width: number, top: number): LateDaysDrawn {
  const events = [
    { at: due, is: 'due' as const },
    { at: done, is: 'done' as const },
    ...(accepted === null ? [] : [{ at: accepted, is: 'accepted' as const }]),
  ].sort((a, b) => a.at - b.at);
  const days = events.at(-1)!.at - events[0]!.at;
  const middle = top + TALL / 2;
  const foot = middle + sizes.tick.tall / 2;
  const room = (is: (typeof events)[number]['is']) => (is === 'done' ? sizes.tick.width : HALF * 2) + AIR * 2;
  const own = events.reduce((sum, e) => sum + room(e.is), 0) - AIR * 2;
  const drawn = countable(days) && own + days * sizes.tick.pitch <= width;
  // A day is as long as another in every stretch, so the lengths compare whichever way they are drawn.
  const per = drawn ? sizes.tick.pitch : days ? dayScale(0, days, 0, Math.max(0, width - own)).per : 0;
  const shapes: Shape[] = [];
  let x = 0;
  let counted = 0;
  events.forEach((e, i) => {
    const before = events[i - 1];
    if (before) {
      const n = e.at - before.at;
      const tone = before.at >= due && e.at <= done ? 'late' : 'ink';
      if (before.is === 'due' || (e.is === 'due' && before.is === 'done')) counted = x;
      if (n > 0) shapes.push(drawn ? ticks(n, x + (per - sizes.tick.width) / 2, foot, { tone }) : spanBar(x, x + n * per, middle, { tone, height: sizes.bar.height }));
      x += n * per + AIR;
    }
    const wide = e.is === 'done' ? 2.5 : HALF * 2;
    if (e.is === 'done') shapes.push({ d: down(x + wide / 2, middle - TALL / 2, middle + TALL / 2), line: 'ink', width: 2.5 });
    else shapes.push(...diamond(e.is === 'due' ? 'promised' : 'met', x + HALF, middle, { r: R }));
    x += wide + AIR;
  });
  return { height: top + TALL, shapes, counted, width: x - AIR };
}
