/**
 * The way of Deputy's stone between its button and the title of its panel, apart from the browser. It goes across by itself
 * and up or down with the panel, so its way is a bow, and it can be turned round anywhere with the speed it has.
 */
import { answers, moves, springAt, type Going } from './smooth';

/** The middle of it in the window and how wide it is, in points. */
export interface Spot {
  x: number;
  y: number;
  w: number;
}
/** Where it is, and how fast each of these goes, in points a second. */
export type Flying = Record<keyof Spot, Going>;

/** How soon it answers, in seconds, and how long it waits first, in milliseconds. */
interface Answers {
  soon: number;
  after: number;
}
export interface Flight {
  from: Flying;
  to: Spot;
  across: Answers;
  upright: Answers;
}

const HOW = {
  computer: { out: { across: { soon: 0.2, after: 0 }, upright: { soon: moves.panel.opens, after: 0 } }, back: { across: { soon: 0.3, after: 34 }, upright: { soon: 0.14, after: 0 } } },
  phone: { out: { across: { soon: 0.32, after: 0 }, upright: { soon: moves.sheet.opens, after: 0 } }, back: { across: { soon: 0.36, after: 40 }, upright: { soon: moves.sheet.closes, after: 40 } } },
} as const;

/** At rest here. */
export const resting = ({ x, y, w }: Spot): Flying => ({ x: { way: x, speed: 0 }, y: { way: y, speed: 0 }, w: { way: w, speed: 0 } });

/**
 * The way from there to here: `out` to the panel, or `back` to its button. A sheet's own way up is as `tall` as it is. None
 * goes faster than the eye follows, so a longer way takes longer, and one that is turned round on its way doesn't wait.
 */
export function flight(from: Flying, to: Spot, way: 'out' | 'back', phone: boolean, tall = 0): Flight {
  const { across, upright } = HOW[phone ? 'phone' : 'computer'][way];
  const goes = from.x.speed !== 0 || from.y.speed !== 0;
  const far = { x: Math.abs(to.x - from.x.way), y: Math.max(tall, Math.abs(to.y - from.y.way)) };
  return {
    from,
    to,
    across: { soon: answers(across.soon, far.x), after: goes ? 0 : across.after },
    upright: { soon: answers(upright.soon, far.y), after: goes ? 0 : upright.after },
  };
}

/** Where it is after `ms` milliseconds. */
export function flownAt({ from, to, across, upright }: Flight, ms: number): Flying {
  const at = (axis: keyof Spot, { soon, after }: Answers) => springAt(from[axis], to[axis], soon, Math.max(0, ms - after) / 1000);
  return { x: at('x', across), y: at('y', upright), w: at('w', across) };
}

/** Where the letters of a title stand in the window. */
export interface Letters {
  from: number;
  to: number;
  top: number;
  foot: number;
}

/** From which of its frames on it stands on none of these letters any more; 0 where it never does. */
export const clearOf = (way: readonly Spot[], { from, to, top, foot }: Letters): number =>
  way.reduce((clear, { x, y, w }, i) => (x + w / 2 > from && x - w / 2 < to && y + w / 2 > top && y - w / 2 < foot ? i + 1 : clear), 0);

const RATE = 60;
/** So near its end, in points and in points a second, that nobody sees the rest. */
const NEAR = 0.2;
const SLOW = 8;

/** Where it is in every frame, until it is there. */
export function flown(of: Flight): Spot[] {
  const all: Spot[] = [];
  for (let i = 0; i < RATE * 3; i++) {
    const now = flownAt(of, (i / RATE) * 1000);
    if (i > 0 && (['x', 'y', 'w'] as const).every((axis) => Math.abs(now[axis].way - of.to[axis]) < NEAR && Math.abs(now[axis].speed) < SLOW)) break;
    all.push({ x: now.x.way, y: now.y.way, w: now.w.way });
  }
  return [...all, of.to];
}
