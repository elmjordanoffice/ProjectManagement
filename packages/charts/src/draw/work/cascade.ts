import { formOf, most } from '@almodeer/tokens';
import { diamond, spanBar, type DiamondState } from '../marks';
import { across, clearOf, dayScale, down, type Shape } from '../shapes';
import { fewRows, monthAxis, sizeIn, todayEnds, todayMark, trace, type WorkPlace, type WorkRoom } from './room';
import type { Moving } from './travel';

/** A first and a last day. */
export type Stretch = readonly [number, number];

export interface CascadeRow {
  id: string;
  /** Its place in the Schedule. A milestone has none: its date is `due`. */
  planned: Stretch | null;
  due: { on: number; or: number | null } | null;
  lands: Stretch;
  /** With the change on; null where the change doesn't reach it. */
  tried: Stretch | null;
  drives?: boolean | undefined;
}

export interface CascadeData {
  today: number;
  over: Stretch;
  rows: readonly CascadeRow[];
  monthName: (day: number, year: boolean) => string;
}

/**
 * The cascade (docs/ui/house-style.md 6.3). One layout for both states: the words of both are measured, and the wider
 * and the taller of the two are used from the start, so that a tried change moves marks and dates and never the
 * drawing. The keys of its words: `name:<id>`, `now:<id>`, `tried:<id>`, `today`, `more` and the months.
 */
export interface CascadeLaid {
  /**
   * How a row's date is said: on lines as long as they come, in short lines one under the other where the marks need the
   * room, or on one line under the bar with large text on a narrow drawing.
   */
  dates: 'long' | 'stacked' | 'under';
  height: number;
  /** What the words may cover. */
  under: Shape[];
  today: Shape[];
  rows: { id: string; marks: Moving[] }[];
  /** How many rows are left for the list. */
  left: number;
  places: WorkPlace[];
}

/** Under this the dates no longer have room beside the names. */
const DATES_UNDER = 236;
/** Under this long dates would leave the marks too little to be told apart in. */
const DATES_LONG = 600;
/** What a dash keeps clear of a diamond, and a whole line, which may all but touch it. */
const CLEAR = 4;
const TOUCH = 1;
const LANDING = 7;
const PLACE = 6;

const still = (shape: Shape, seen: Moving['seen'] = [1, 1]): Moving => ({ shape, to: shape.d, seen });
/** The same mark in two places. */
const moving = (now: readonly Shape[], tried: readonly Shape[], seen: Moving['seen'] = [1, 1], turn?: number): Moving[] =>
  now.map((shape, i) => ({ shape, to: tried[i]!.d, seen, ...(turn === undefined ? {} : { turn }) }));

export function layCascade(room: WorkRoom, data: CascadeData): CascadeLaid {
  const { width: w, scale: k, small } = room;
  const size = sizeIn(room);
  const phone = formOf('cascade', w, k) === 0;
  const under = w / k < DATES_UNDER;
  const { shown, left } = fewRows(data.rows, { all: most.rows, kept: phone ? most.phoneRows : most.rows });
  const places: WorkPlace[] = [];

  const said = shown.flatMap((r) => [size(`now:${r.id}`), size(`tried:${r.id}`)]);
  const endW = Math.ceil(Math.max(0, ...said.map((s) => s.width))) + 4;
  const nameW = phone ? 0 : Math.min(240 * k, w * 0.36);
  const side = under ? w : w - endW - 12;
  const X = dayScale(data.over[0], data.over[1], nameW + (phone ? 1 : 14), under ? w - 10 : w - endW - (phone ? 12 : 18));

  const top = small + 10;
  const tall = shown.map((r) => ({ name: size(`name:${r.id}`).height, said: Math.max(size(`now:${r.id}`).height, size(`tried:${r.id}`).height) }));
  let y = top;
  const rows = shown.map((r, i) => {
    const { name, said: words } = tall[i]!;
    const start = y;
    const h = under ? name + 28 + words + 18 : phone ? Math.max(name + 24, words) + 10 : Math.max(50, words + 6, name + 20);
    y += h;
    const middle = phone ? start + name + 14 : start + h / 2;
    // The words of both states take the room of the widest, and grow from one edge.
    const dates = under ? { s: 0, y: middle + 14, w } : { s: w - endW, y: phone ? start : middle, w: Math.min(w * 0.6, 280 * k), mid: !phone };
    places.push(phone ? { key: `name:${r.id}`, s: 0, y: start, w: side } : { key: `name:${r.id}`, s: 0, y: middle, w: nameW, mid: true }, { key: `now:${r.id}`, ...dates });
    if (r.tried) places.push({ key: `tried:${r.id}`, ...dates });
    return { id: r.id, marks: r.planned ? taskMarks(r, r.planned, X.at, middle) : dateMarks(r, X.at, middle) };
  });
  const more = left > 0 ? Math.max(44, size('more').height + 12) : 0;
  if (left > 0) places.push({ key: 'more', s: 0, y: y + more / 2, w: nameW || w, mid: true });
  const base = y + more - (phone && more === 0 ? 8 : 0);

  const months = monthAxis(room, X, data.over[0], data.over[1], base, data.monthName, { edge: X.at(data.over[1]) + 6, ...(phone ? {} : { lines: top }) });
  const now = X.at(data.today);
  const line = phone ? todayEnds(room, now, base, months.places) : todayMark(room, now, top - 4, base - 4);
  return {
    dates: under ? 'under' : w / k < DATES_LONG ? 'stacked' : 'long',
    height: base + small,
    under: months.shapes,
    today: 'shape' in line ? [line.shape] : line.shapes,
    rows,
    left,
    places: [...months.places, line.place, ...places],
  };
}

/** A task: its old place dotted, its new one a dashed bar, and a grey line back to the place a tried change took it from. */
function taskMarks(r: CascadeRow, [from, to]: Stretch, at: (day: number) => number, y: number): Moving[] {
  const ends = [r.lands, r.tried ?? r.lands] as const;
  const [was, will] = ends.map(([a, b]) => ({ a: at(a), b: at(b + 1) })) as [{ a: number; b: number }, { a: number; b: number }];
  const old = ends.map(([a]) => trace(at(from), Math.min(at(to + 1), at(a) - 3), y));
  const bar = [was, will].map(({ a, b }) => spanBar(a, b, y, { kind: 'forecast', height: 11 }));
  const back = was.b - will.b > 2 ? [{ shape: { d: across(was.b, was.b, y), line: 'planned', width: 1.25 } as const, to: across(will.b + 2, was.b, y), seen: [0, 1] as const }, still({ d: down(was.b, y - 5, y + 5), line: 'planned', width: 1.25 }, [0, 1])] : [];
  return [...back, ...moving([old[0]!], [old[1]!]), ...moving([bar[0]!], [bar[1]!])];
}

/** Nearer to a place than its own size and this, a landing can't be told apart from it. */
const TOLD = 3;

/** A date the contract sets: the place it has left in eight dots, and where it lands in four corners, red while that is past its date. */
function dateMarks(r: CascadeRow, at: (day: number) => number, y: number): Moving[] {
  const now = r.lands[1];
  const tried = (r.tried ?? r.lands)[1];
  const { on, or } = r.due ?? { on: null, or: null };
  const place = (state: DiamondState, day: number, size: number) => diamond(state, at(day), y, { r: size });
  // Where the contract holds two dates both places are drawn, small enough to be told apart.
  const radius = on === null || or === null ? PLACE : Math.min(5, (at(or) - at(on)) / 2 + 0.2);
  /** Whether a landing stands so close to a place that the two can't be told apart. Then only the landing is drawn. */
  const covers = (landing: number, day: number) => Math.abs(at(landing) - at(day)) < radius + TOLD;
  /** A landing beside one of its dates is drawn smaller, so that both are seen. */
  const sizeAt = (landing: number) => Math.min(LANDING, ...[on, or].flatMap((day) => (day === null || covers(landing, day) ? [] : [Math.max(4, Math.abs(at(landing) - at(day)) - radius)])));
  const corners = (day: number, tone: 'ink' | 'late') => diamond('forecast', at(day), y, { r: sizeAt(day), tone });
  const back: Moving[] = [];
  if (now - tried > 1) {
    // A thin line from the landing's edge back to the place it left, broken round a date it passes.
    const end = at(now) - PLACE - TOUCH;
    const passed = [on, or].filter((day) => day !== null && day > tried && day < now && !covers(tried, day)).map((day) => at(day!));
    const ways = clearOf(passed, at(tried) + sizeAt(tried) + TOUCH, end, radius + TOUCH, 2);
    if (ways.length) back.push({ shape: { d: ways.map(() => across(end, end, y)).join(''), line: 'planned', width: 1.25 }, to: ways.map(([a, b]) => across(a, b, y)).join(''), seen: [0, 1] });
    back.push(...place('left', now, PLACE).map((shape) => still(shape, [0, 1])));
  }
  if (on === null) return [...back, ...moving(corners(now, 'ink'), corners(tried, 'ink'))];

  const last = or ?? on;
  const seen = (day: number, when: (landing: number) => boolean) => [now, tried].map((landing) => (when(landing) && !covers(landing, day) ? 1 : 0)) as [number, number];
  const old = (day: number) => trace(at(last) + radius + CLEAR, at(day) - sizeAt(day) - CLEAR, y);
  const second: Moving[] =
    or === null ? [] : [...place('left', or, radius).map((s) => still(s, seen(or, (day) => day > or))), ...place('promised', or, radius).map((s) => still(s, seen(or, (day) => day <= or)))];
  const first = place('left', on, radius).map((s) => still(s, seen(on, () => true)));
  const isLate = [now > on, tried > on] as const;
  const landing =
    isLate[0] === isLate[1]
      ? moving(corners(now, isLate[0] ? 'late' : 'ink'), corners(tried, isLate[0] ? 'late' : 'ink'))
      : (() => {
          const turn = (on + 0.5 - now) / (tried - now);
          return [...moving(corners(now, 'late'), corners(tried, 'late'), isLate[0] ? [1, 0] : [0, 1], turn), ...moving(corners(now, 'ink'), corners(tried, 'ink'), isLate[0] ? [0, 1] : [1, 0], turn)];
        })();
  return [...back, ...moving([old(now)], [old(tried)]), ...second, ...first, ...landing];
}
