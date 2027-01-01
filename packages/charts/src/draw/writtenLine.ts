import { monthStarts } from '../time';
import { nameSteps } from './nameSteps';
import { across, box, dayScale, down, evenly, type Shape } from './shapes';

/**
 * The days a contract writes, on the line of time as soon as they are known (docs/delivery-and-agile.md section 4.2). Each
 * is a tick; those that have room carry their name, the next of them before all others. With no days it is the line of the
 * months to come, so that what comes onto it moves nothing.
 */
export interface WrittenFacts {
  today: number;
  /** In their order. */
  days: readonly number[];
}

export interface WrittenRoom {
  width: number;
  /** The reader's text size. */
  scale: number;
  /** How wide a day's words come out on one line. */
  name: (i: number) => number;
  /** How wide a month's name is, and a year's. */
  month: number;
  year: number;
  /** How many steps the names may take, one over the other. */
  steps: number;
}

export interface WrittenDrawn {
  height: number;
  /** What is there with no day known: the line and its months, then what has passed and Today. */
  under: Shape[];
  over: Shape[];
  /** The days themselves, on the line at `y`: how far along each stands, and how far it reaches over the line and under it. */
  y: number;
  ticks: { x: number; reach: number }[];
  /** From each day up to its name. */
  stems: Shape[];
  names: { i: number; s: number; y: number; w: number; end: boolean }[];
  months: { on: number; s: number; y: number; year: boolean }[];
  today: { s: number; y: number };
}

/** With nothing on it, the line shows this many days to come. */
const AHEAD = 240;
/** More names than these are no longer read as one line. */
const NAMED = 12;
const STEP = 25;

/** The ticks of the days while they set out from Today to their places, `t` from 0 to 1. */
export function ticksAt(ticks: readonly { x: number; reach: number }[], y: number, from: number, t: number): string {
  'worklet';
  return ticks.map(({ x, reach }) => down(from + (x - from) * t, y - reach * t, y + reach * t)).join('');
}

const january = (day: number) => new Date(day * 86_400_000).getUTCMonth() === 0;

/** Which days carry their name: the next and the last of them, then one after another while there is room. */
function named(at: readonly number[], next: number, room: WrittenRoom, wide: (i: number) => { start: number; width: number }): { i: number; step: number }[] {
  const last = at.length - 1;
  const order = [...new Set([next, last, ...at.map((_, i) => i).filter((i) => i > next), ...at.map((_, i) => i).filter((i) => i < next).reverse()])];
  let held: number[] = [];
  let steps: number[] = [];
  for (const i of order) {
    if (held.length === NAMED) break;
    // In a narrow window with large letters a day in the middle may have room for its words on neither side.
    if (wide(i).start < 0) continue;
    const wanted = [...held, i].sort((a, b) => a - b);
    const found = nameSteps(wanted.map((one) => ({ x: at[one]!, ...wide(one) })));
    if (Math.max(...found) >= room.steps) continue;
    held = wanted;
    steps = found;
  }
  return held.map((i, n) => ({ i, step: steps[n]! }));
}

export function writtenLine({ today, days }: WrittenFacts, room: WrittenRoom): WrittenDrawn {
  const { width: w, scale: k } = room;
  const first = Math.min(today, ...days);
  const last = Math.max(today, ...days);
  const from = first === today ? today : first - Math.max(2, Math.round((last - first) * 0.02));
  const to = days.length ? last + Math.max(21, Math.round((last - from) * 0.05)) : today + AHEAD;
  const X = dayScale(from, to, 0, w);
  const at = days.map(X.at);
  const next = days.findIndex((day) => day >= today);
  // A name that would run past the end stands before its stem.
  const turned = (i: number) => at[i]! + 9 + room.name(i) > w;
  const names = days.length ? named(at, next < 0 ? days.length - 1 : next, room, (i) => ({ start: turned(i) ? at[i]! - room.name(i) - 9 : at[i]! + 9, width: room.name(i) })) : [];
  const step = STEP * k;
  const Y = Math.max(0, ...names.map((n) => n.step + 1)) * step + 26;
  const T = X.at(today);

  const stems: Shape[] = [];
  const under: Shape[] = [{ d: across(0, w, Y), line: 'planned', width: 1.5 }];
  const over: Shape[] = [];
  if (T > 2) over.push({ d: box(0, Y - 2.5, T, 5, 2.5), fill: 'ink' });
  const placed = names.map(({ i, step: up }) => {
    const y = Y - 22 - (up + 1) * step + 4;
    stems.push({ d: down(at[i]!, y + 6, Y), line: 'planned', width: 1.25 });
    return { i, s: turned(i) ? at[i]! - 9 : at[i]! + 9, y, w: room.name(i) + 8, end: turned(i) };
  });
  // One with its name under it stands a little taller than those that only have their place.
  const ticks = at.map((x, i) => ({ x, reach: names.some((n) => n.i === i) ? 9 : 6 }));
  // On a line that is its whole width ahead, Today stands on its first point and would be cut in half.
  const mark = Math.max(T, 1.25);
  over.push({ d: down(mark, Y - 12, Y + 14), line: 'today', width: 2.5, round: true });

  const by = Y + 9;
  const starts = monthStarts(from, to).map((on) => ({ on, x: X.at(on) }));
  // Over many years the months are too close to be told apart, and the years are named instead.
  const long = starts.length > 30;
  const all = starts.filter(({ on }) => !long || january(on)).map((one) => ({ ...one, w: !long && january(one.on) ? Math.max(room.month, room.year) : long ? room.year : room.month }));
  // January is among those that are named, since it is where the year is said.
  const months = evenly(all, Math.max(0, all.findIndex(({ on }) => january(on)))).filter(({ x, w: own }) => x < w - own - 8);
  under.push(...months.map(({ x }): Shape => ({ d: down(x, by + 3, by + 3 + 11 * k), line: 'planned', width: 1 })));
  const near = (x: number, own: number) => x > T - own - 10 && x < T + 52 * k;
  return {
    height: by + 20 * k,
    under,
    over,
    y: Y,
    ticks,
    stems,
    names: placed,
    months: months.filter((m) => !near(m.x, m.w)).map(({ on, x }) => ({ on, s: x + 5, y: by, year: long || january(on) })),
    today: { s: mark + 6, y: by },
  };
}
