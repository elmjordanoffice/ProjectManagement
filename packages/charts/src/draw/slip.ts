import { formOf, marks, most } from '@almodeer/tokens';
import { round } from '../geometry';
import { monthStarts } from '../time';
import { contractDay, cornersPath, diamond, diamondPath, spanBar, touching } from './marks';
import { across, bend, bendAt, bendDown, clearOf, dashes, down, namedMonths, type NamedMonth, type Shape } from './shapes';

/**
 * The slip line (docs/ui/house-style.md section 6.3): the calendar runs along it and each day behind the contract is one
 * step away from it, so the contract is always straight and what is drawn between two marks is exactly the days its
 * label says. Solid has happened, dotted is the plan if the rest goes to plan, dashed is the pace so far.
 *
 * Everything that holds still is worked out once for every set of dates a page can show, so a change bends the line and
 * never the drawing. Only what travels is worked out again, from the dates alone (`lyingMarks`, `standingMarks`).
 * Days are whole numbers (`dayNumber`); words are pieces that a pen measures, because only the app can set letters.
 */

/** When something lands: if the rest goes to plan, and at the pace so far. */
export type SlipLanding = readonly [plan: number | null, pace: number | null];

/** A date in the contract, and the second one while it gives two. */
export interface SlipDate {
  on: number;
  or: number | null;
}

/** One plan: where each open date lands, and where the dates with a lane of their own do. */
export interface SlipSet {
  open: readonly SlipLanding[];
  apart: readonly SlipLanding[];
}

export interface SlipFacts {
  start: number;
  today: number;
  /** The days contract dates were met. */
  met: readonly number[];
  /** The contract's open dates in their order. The last one is go-live; there are none once it is live. */
  open: readonly SlipDate[];
  /** Go-live, once it is live. */
  live: { due: SlipDate; on: number } | null;
  /** Dates go-live waits for that don't set its day. */
  apart: readonly SlipDate[];
  /** The plan as it is, then every change that can be tried. */
  sets: readonly SlipSet[];
}

/** What a date rests on, or that it is the day it went live. */
export type SlipOf = 'due' | 'plan' | 'pace' | 'live';

/** Something a drawing says, for the app to write in the reader's words. */
export type SlipPiece =
  | { is: 'month'; on: number; year: boolean }
  | { is: 'today' }
  /** A contract date on its flag: the date and the name, on one line. */
  | { is: 'flag'; i: number }
  /** A landing's date, how it stands to its own, or both on one line. */
  | { is: 'landed'; i: number; on: number; part: 'date' | 'late' | 'both' }
  /** One of go-live's days with all it rests on. `block`: what it rests on takes a line of its own. `early`: with no pace yet, that is said here. */
  | { is: 'end'; on: number; of: readonly SlipOf[]; block: boolean; early: boolean }
  /** The same in one line, in the short words of a narrow place. */
  | { is: 'brief'; on: number; of: readonly SlipOf[] }
  /** Where the plan as it is lands, beside its trace. */
  | { is: 'old'; on: number }
  /** A date with a lane of its own: its name, its landing, its date and the room before go-live. `rests`: what its landing rests on, where that isn't what go-live's own rests on. `stands`: a line for each. */
  | { is: 'apart'; i: number; on: number | null; rests: 'plan' | null; before: number | null; stands: boolean }
  /** Standing up: a contract date that has been met, one that was missed, and a row. */
  | { is: 'met'; i: number }
  | { is: 'missed'; i: number }
  | { is: 'row'; i: number; lands: SlipLanding }
  /** Standing up: how many of the contract's dates are only in the list. */
  | { is: 'more'; left: number };

/** Measures words as the app sets them. */
export interface SlipPen {
  /** On one line. */
  width: (piece: SlipPiece) => number;
  /** In a column of `room`. */
  height: (piece: SlipPiece, room: number) => number;
}

export interface SlipLabel {
  key: string;
  piece: SlipPiece;
  s: number;
  y: number;
  w: number;
  a?: 'start' | 'mid' | 'end';
  mid?: boolean;
  silent?: boolean;
  /** Its words go out while the marks travel. */
  lands?: boolean;
}

/** What a drawing is given to stand in. */
export interface SlipRoom {
  width: number;
  /** The reader's text size, and how tall it makes a line of each style. */
  scale: number;
  lines: { small: number; note: number; name: number };
}

export interface SlipLayers {
  under: Shape[];
  over: Shape[];
}

/** Two dates less than half a day apart are one. */
const SAME = 0.5;
const same = (a: number | null, b: number | null) => {
  'worklet';
  return a === b || (a !== null && b !== null && Math.abs(a - b) < SAME);
};

/** Where a date with a lane of its own lands: at the pace so far, as the line over it does, or if the rest goes to plan where that is all that is known. */
const laneOn = ([plan, pace]: SlipLanding = [null, null]): number | null => pace ?? plan;

/** The same with its room before go-live, counted between two landings that rest on one thing. */
export function slipLane(set: SlipSet, i: number): { on: number | null; rests: 'plan' | null; before: number | null } {
  const [plan, pace] = set.apart[i] ?? [null, null];
  const go = set.open.at(-1) ?? [null, null];
  const [on, live] = pace === null ? [plan, go[0]] : [pace, go[1]];
  return { on, rests: on !== null && pace === null && go[1] !== null ? 'plan' : null, before: on !== null && live !== null ? live - on : null };
}

/** The dates of a set in one row of numbers, as they travel from one plan to another: each landing's two, then the lanes'. */
export function slipDays(set: SlipSet): (number | null)[] {
  return [...set.open.flatMap(([plan, pace]) => [plan, pace]), ...set.apart.map((lands) => laneOn(lands))];
}

/** The dates on their way between two plans. A date that only one of them has is there at once. */
export function slipBetween(from: readonly (number | null)[], to: readonly (number | null)[], along: number): (number | null)[] {
  'worklet';
  return to.map((end, i) => {
    const start = from[i] ?? null;
    return end === null || start === null ? end : start + (end - start) * along;
  });
}

/**
 * The dates that are named. With more than a drawing holds they are go-live, the next one, and those that were missed from
 * the first on, because the line leaves the contract there: seven at most, however many were missed. The list has them all.
 */
function named(open: readonly SlipDate[], today: number): boolean[] {
  const next = open.findIndex((date) => date.on >= today);
  const first = [open.length - 1, ...(next < 0 ? [] : [next]), ...open.map((_, i) => i).filter((i) => open[i]!.on < today)];
  const kept = open.length <= most.flags ? null : new Set([...new Set(first)].slice(0, most.flags));
  return open.map((_, i) => kept === null || kept.has(i));
}

/** How far every set reaches: the last day, and the most days late and early. The scale is worked out from this once. */
function reach(open: readonly SlipDate[], sets: readonly SlipSet[]) {
  const all = sets.flatMap((set) => set.open.flatMap((lands, i) => lands.filter((on) => on !== null).map((on) => ({ on, late: on - open[i]!.on }))));
  return {
    last: Math.max(...open.map((date) => Math.max(date.on, date.or ?? 0)), ...all.map(({ on }) => on)),
    late: Math.max(0, ...all.map(({ late }) => late)),
    early: Math.max(0, ...all.map(({ late }) => -late)),
  };
}

/** Go-live's days in the calendar's order, those that fall together once. While the contract gives two dates, no landing is joined to one of them. */
function byDay(due: SlipDate, [plan, pace]: SlipLanding): { on: number; of: SlipOf[] }[] {
  const days: { on: number; of: SlipOf[] }[] = [{ on: due.on, of: ['due'] }];
  const add = (on: number | null, of: SlipOf) => {
    if (on === null) return;
    const together = days.find((day) => day.on === on && !(due.or !== null && day.of.includes('due')));
    if (together) together.of.push(of);
    else days.push({ on, of: [of] });
  };
  add(plan, 'plan');
  add(pace, 'pace');
  return days.sort((a, b) => a.on - b.on);
}

/** Moves labels apart that would lie on each other, each as little as it can: neighbours that meet share the shift between them. */
export function spreadLabels(wanted: readonly number[], pitch: readonly number[], least: number): number[] {
  const off = pitch.reduce((all, p) => [...all, all.at(-1)! + p], [0]);
  const runs: [at: number, count: number][] = [];
  wanted.forEach((y, i) => {
    runs.push([y - off[i]!, 1]);
    while (runs.length > 1 && runs.at(-2)![0] > runs.at(-1)![0]) {
      const [b, nb] = runs.pop()!;
      const [a, na] = runs.pop()!;
      runs.push([(a * na + b * nb) / (na + nb), na + nb]);
    }
  });
  return runs.flatMap(([at, count]) => Array.from({ length: count }, () => Math.max(at, least))).map((at, i) => at + off[i]!);
}

type Point = [along: number, value: number];

/**
 * The two forecasts as dated points. Where work is late already they are one line until the first landing, a day lost for
 * each day passed, and the pace so far leaves it at that diamond: the future is seen to part, not to lie on itself.
 */
function forecasts(now: Point, plan: readonly (Point | null)[], pace: readonly (Point | null)[], missed: boolean): { plan: Point[]; pace: Point[] } {
  'worklet';
  const held = (points: readonly (Point | null)[]) => points.filter((point): point is Point => point !== null).sort((a, b) => a[0] - b[0]);
  const [planned, paced] = [held(plan), held(pace)];
  const first = plan[0];
  const parts = missed && first && paced.length > 0 && paced[0]![0] >= first[0];
  return { plan: planned.length ? [now, ...planned] : [], pace: paced.length ? [parts ? first : now, ...paced] : [] };
}

/** A mark on the contract's line as it is drawn: one of its days, or a date that was met. */
interface Post {
  x: number;
  y: number;
  r: number;
}

/** A landing as it is drawn. */
interface Landed extends Post {
  i: number;
  is: 'plan' | 'pace';
}

const apartBy = (a: Pick<Post, 'x' | 'y'>, b: Pick<Post, 'x' | 'y'>): number => {
  'worklet';
  return Math.hypot(a.x - b.x, a.y - b.y);
};
/** Two marks nearer than this lie on each other even at the smaller size, and then one is drawn. */
const ONE = 11;
/** Two marks nearer than this are drawn at the smaller size. */
const CLOSE = 16;

/**
 * The landings that are drawn. Where two marks would lie on each other one is: the contract's, then go-live's, then that of a
 * date before it in `order`, and of one date's two landings the pace so far. The words say both.
 */
function landingsOf(posts: readonly Post[], order: readonly number[], at: (i: number, is: 'plan' | 'pace') => Pick<Post, 'x' | 'y'> | null, sizeOf: (i: number, is: 'plan' | 'pace') => number): Landed[] {
  'worklet';
  const out: Landed[] = [];
  for (const i of order) {
    for (const is of ['pace', 'plan'] as const) {
      const mark = at(i, is);
      const other = at(i, is === 'pace' ? 'plan' : 'pace');
      if (!mark) continue;
      const near = Math.min(Infinity, ...posts.map((post) => apartBy(post, mark)), ...out.map((one) => apartBy(one, mark)));
      if (near < ONE) continue;
      const both = other ? apartBy(other, mark) : Infinity;
      out.push({ i, is, x: mark.x, y: mark.y, r: near < CLOSE || (both >= ONE && both < CLOSE) ? 5 : sizeOf(i, is) });
    }
  }
  return out;
}

/** The diamonds of `all` that are drawn, the first of them kept where two would lie on each other. */
function postsOf<T extends Pick<Post, 'x' | 'y'>>(all: readonly T[], r: number): (T & Post)[] {
  const kept = all.reduce<T[]>((out, one) => (out.some((other) => apartBy(one, other) < ONE) ? out : [...out, one]), []);
  return kept.map((one) => ({ ...one, r: kept.some((other) => other !== one && apartBy(one, other) < CLOSE) ? 5 : r }));
}

/** The paths of everything that travels, each drawn as one. An empty one isn't there. */
export interface SlipMarks {
  strands: string;
  plan: string;
  /** The pace so far, in one of the two: red while it lands go-live past the contract. */
  paceLate: string;
  paceInk: string;
  /** Landings: each kind's ground first, so that no line shows through a mark. */
  planGround: string;
  planMarks: string;
  paceGround: string;
  paceLateMarks: string;
  paceInkMarks: string;
  /** From the date of a thing with its own lane or row to where it lands, late or with days to spare. */
  laneLate: string;
  laneInk: string;
}
/** Nothing on its way. */
export function noMarks(): SlipMarks {
  'worklet';
  return { strands: '', plan: '', paceLate: '', paceInk: '', planGround: '', planMarks: '', paceGround: '', paceLateMarks: '', paceInkMarks: '', laneLate: '', laneInk: '' };
}

/** How each of them is drawn. */
export const SLIP_LOOK: Record<keyof SlipMarks, Omit<Shape, 'd'>> = {
  strands: { line: 'control', width: marks.line.hair, opacity: 0.55 },
  plan: { line: 'ink', width: marks.line.plan, dash: '0.1 6', round: true },
  paceLate: { line: 'late', width: marks.line.pace, dash: '10 5' },
  paceInk: { line: 'ink', width: marks.line.pace, dash: '10 5' },
  planGround: { fill: 'ground' },
  planMarks: { line: 'ink', width: 1.9 },
  paceGround: { fill: 'ground' },
  paceLateMarks: { line: 'late', width: 1.9 },
  paceInkMarks: { line: 'ink', width: 1.9 },
  laneLate: { line: 'late', width: 1.75, dash: '5 4' },
  laneInk: { line: 'ink', width: 1.75, dash: '5 4' },
};
/** In the order they lie: the strands under the words, which may cover them; the lines over those; and the landings over what holds still. */
export const SLIP_LAYERS = {
  strands: ['strands'],
  lines: ['paceLate', 'paceInk', 'plan', 'laneLate', 'laneInk'],
  lands: ['planGround', 'planMarks', 'paceGround', 'paceLateMarks', 'paceInkMarks'],
} as const satisfies Record<string, readonly (keyof SlipMarks)[]>;

const TRACE = { line: 'planned', width: 1.5, round: true } as const;
const CONTRACT = { line: 'ink', width: marks.line.contract } as const;
const PAST = { line: 'ink', width: marks.line.past, round: true } as const;
const TODAY = { line: 'today', width: 2, round: true } as const;
const LEADER = { line: 'control', width: 1, round: true } as const;

/* ------------------------------------------------------------------------------------------------ lying */

/** The frame of the line lying down, in numbers alone, so that what travels can be worked out from it on any thread. */
export interface Lying {
  width: number;
  height: number;
  scale: number;
  lines: SlipRoom['lines'];
  /** The calendar's first day, where it stands, and a day's length along it. */
  from: number;
  x0: number;
  per: number;
  /** Its last day. */
  to: number;
  /** The contract's line, and a day's length away from it. */
  top: number;
  drop: number;
  /** Where the flags end, and where the calendar's strip begins. */
  flagsEnd: number;
  base: number;
  today: number;
  /** The most days late of all the sets. */
  late: number;
  dues: number[];
  seconds: (number | null)[];
  /** The lanes of the dates that have their own, and those dates. */
  lanes: number[];
  apart: number[];
  /** Which dates are named. */
  said: boolean[];
  /** The marks on the contract's line, solid diamonds where the date was met, and the dates they belong to in the order their landings are drawn. */
  posts: (Post & { met: boolean })[];
  order: number[];
}

/** Where a day stands along the calendar. */
export function alongAt(frame: Pick<Lying, 'x0' | 'from' | 'per'>, day: number): number {
  'worklet';
  return frame.x0 + (day - frame.from) * frame.per;
}
/** Where a day late stands under the contract's line, or a day early over it. */
export function belowAt(frame: Pick<Lying, 'top' | 'drop'>, late: number): number {
  'worklet';
  return frame.top + late * frame.drop;
}

const STEP = 25;
/** How far go-live's words stand from their diamond, and the room between two of them. */
const BESIDE = 15;
const APART = 4;
/** The most of a flag's words that the calendar gives way to. Past it a long name is cut. */
const FLAG = 320;

interface End {
  on: number;
  of: SlipOf[];
  /** Its diamond. */
  x: number;
  y: number;
  /** Its words: their start, the middle of their first line, and the box they take. */
  lx: number;
  cy: number;
  block: boolean;
  early: boolean;
  box: Box;
}
type Box = readonly [x0: number, y0: number, x1: number, y1: number];

const goLiveOf = (facts: SlipFacts) => facts.live?.due ?? facts.open.at(-1)!;

/** Go-live's own date, once it has passed: the line falls away from it, and its words stand over that. */
const fallsFrom = (facts: SlipFacts): number | null => {
  const { on } = goLiveOf(facts);
  return facts.live ? (facts.live.on > on ? on : null) : facts.open[0]!.on === on && facts.today > on ? on : null;
};

/** The days of go-live that a set's words name, and the diamond each stands beside: a date given twice, the second. */
function endDays(facts: SlipFacts, set: SlipSet): { on: number; by: number; of: SlipOf[]; early: boolean }[] {
  const due = goLiveOf(facts);
  const beside = (day: { on: number; of: SlipOf[] }) => (day.of.includes('due') ? (due.or ?? day.on) : day.on);
  if (facts.live) {
    const days: { on: number; of: SlipOf[] }[] = facts.live.on === due.on && due.or === null ? [{ on: due.on, of: ['due', 'live'] }] : [{ on: due.on, of: ['due'] }, { on: facts.live.on, of: ['live'] }];
    return days.sort((a, b) => a.on - b.on).map((day) => ({ ...day, by: beside(day), early: false }));
  }
  const lands = set.open.at(-1)!;
  // A project too young for a pace says so where the forecast would be.
  const says: SlipOf = lands[0] !== null ? 'plan' : 'due';
  return byDay(due, lands).map((day) => ({ ...day, by: beside(day), early: lands[1] === null && day.of.includes(says) }));
}

/** Go-live's dates, set in one pass, so that none lies on another: each keeps to its own diamond's height while it can. */
function endsOf(frame: Pick<Lying, 'x0' | 'from' | 'per' | 'top' | 'drop' | 'width' | 'lines' | 'flagsEnd'>, facts: SlipFacts, set: SlipSet, pen: SlipPen): End[] {
  const { width, lines } = frame;
  const due = goLiveOf(facts).on;
  const marksAt = endDays(facts, set).map((day) => ({ ...day, x: alongAt(frame, day.by), y: belowAt(frame, day.on - due) }));
  /** The words one under the other, from the start each has. What moves aside for a diamond has less room, so it is tried again. */
  const place = (starts: readonly number[]): End[] => {
    const list = marksAt.map((mark, i) => {
      const { on, of, early } = mark;
      const room = width - starts[i]!;
      const block = pen.width({ is: 'end', on, of, block: false, early: false }) > room;
      const height = block || early ? pen.height({ is: 'end', on, of, block, early }, room) : lines.name;
      return { ...mark, lx: starts[i]!, block, below: height - lines.name / 2 };
    });
    const middles = spreadLabels(list.map(({ y, on, below }) => (fallsFrom(facts) === on ? y - 4 - below : y)), list.slice(1).map((_, i) => list[i]!.below + lines.name / 2 + APART), frame.flagsEnd + lines.name / 2 + 2);
    return list.map(({ below, ...end }, i): End => {
      const cy = middles[i]!;
      const wide = end.block ? width - end.lx : pen.width({ is: 'end', on: end.on, of: end.of, block: false, early: false });
      return { ...end, cy, box: [end.lx - PATCH, cy - lines.name / 2, Math.min(width, end.lx + wide + PATCH), cy + below] };
    });
  };
  // Words at the height of a diamond that isn't theirs start past it, whether it is another day of go-live, another date in the contract, a landing or the place it has left. So they do past a line still on its way to go-live.
  const left = trace(facts, set);
  const was = left === null ? null : facts.sets[0]!.open.at(-1)![left];
  const { plan, pace, lines: drawn } = lyingPoints({ ...frame, today: facts.today, dues: facts.open.map(({ on }) => on) }, slipDays(set));
  const inTheWay = [
    ...marksAt.map(({ x, y }) => [x, y]),
    ...(was === null ? [] : [[alongAt(frame, was), belowAt(frame, was - due)]]),
    ...facts.open.flatMap(({ on, or }) => (or === null ? [on] : [on, or])).map((on) => [alongAt(frame, on), frame.top]),
    ...[...plan.slice(0, -1), ...pace.slice(0, -1)].filter((point) => point !== null),
  ].map(([x, y]) => ({ x: x!, y: y!, r: 4, aside: BESIDE + 1 }));
  for (const line of [drawn.plan, drawn.pace]) {
    const at = bendAt(line);
    for (let x = alongAt(frame, due); x < (line.at(-1)?.[0] ?? 0); x += 3) inTheWay.push({ x, y: at(x) ?? frame.top, r: 1, aside: 8 });
  }
  let starts = marksAt.map(({ x }) => x + BESIDE);
  for (let tries = 0; ; tries += 1) {
    const ends = place(starts);
    const past = ends.map((end, i) => Math.max(starts[i]!, ...inTheWay.filter(({ x, y, r }) => x + r > end.box[0] && x !== end.x && y + r > end.box[1] && y - r < end.box[3]).map(({ x, aside }) => x + aside)));
    if (tries === 4 || past.every((x, i) => x === starts[i])) return ends;
    starts = past;
  }
}
/** The ground a label brings past its words. */
const PATCH = 4;

/** Works out the frame once for every set of dates, so that trying a change never moves it. */
export function lying(facts: SlipFacts, room: SlipRoom, pen: SlipPen): Lying {
  const { width, scale: k, lines } = room;
  const { open, sets, apart } = facts;
  const live = goLiveOf(facts);
  const wide = formOf('slip', width, k) === 2;
  const own = facts.live ? { last: facts.live.on, late: Math.max(0, facts.live.on - live.on), early: Math.max(0, live.on - facts.live.on) } : reach(open, sets);
  const last = Math.max(own.last, live.on, facts.today, ...apart.map((date) => date.on), ...sets.flatMap((set) => set.apart.map((lands) => laneOn(lands)).filter((on) => on !== null)));
  // A date the contract gives may lie before the day the project began.
  const from = Math.min(facts.start, facts.today, ...facts.met, ...open.map((date) => date.on), ...apart.map((date) => date.on));
  const to = last + 2;
  const said = named(open, facts.today);
  const flags = open.map((_, i) => i).filter((i) => i < open.length - 1 && said[i]);

  const step = STEP * k;
  const drop = wide ? 2.05 : 1.75;
  const flagsEnd = flags.length ? 10 * k + (flags.length - 1) * step + lines.note / 2 : 0;
  const top = 22 * k + (flags.length + 1) * step + (own.early ? own.early * drop + 2 * lines.small : 0) + (fallsFrom(facts) === null ? 0 : lines.small);

  // No date's words pass the drawing's edge: the calendar is only as wide as the longest of them allows.
  const inline = ({ on, of }: { on: number; of: SlipOf[] }) => Math.min(pen.width({ is: 'end', on, of, block: false, early: false }) + 6, width * 0.46);
  const crowded = own.late * drop < 3 * lines.name;
  const needs = crowded ? Math.max(...sets.flatMap((set) => endDays(facts, set)).map(inline)) + 44 * k : inline({ on: live.on, of: ['due'] }) + 18;
  const x0 = 3;
  const fits = (space: number, day: number) => x0 + ((width - space - x0) * (to - from)) / Math.max(1, day - from);
  const flagWidth = (i: number) => Math.min(pen.width({ is: 'flag', i }), FLAG * k) + 18;
  // What a day of go-live rests on stands whole under it.
  const under = ({ on, of }: { on: number; of: SlipOf[] }) => Math.min(pen.width({ is: 'end', on, of, block: true, early: false }) + BESIDE + 2, width * 0.3);
  const rests = sets.flatMap((set) => endDays(facts, set)).map((day) => fits(under(day), day.by));
  const end = Math.max(width / 2, Math.min(width - (wide ? 160 : 122) * k, fits(needs, live.or ?? live.on), ...rests, ...flags.map((i) => fits(flagWidth(i), open[i]!.on))));
  const per = (end - x0) / (to - from);

  const frame = { x0, from, per, top, drop, width, lines, flagsEnd };
  const lost = !facts.live && open[0] ? Math.max(0, facts.today - open[0].on) : 0;
  const floor = Math.max(belowAt(frame, own.late) + 11 + 2 * lines.small, belowAt(frame, lost) + 16 + lines.small, ...sets.flatMap((set) => endsOf(frame, facts, set, pen).map(({ box }) => box[3])));
  // Each date with a lane of its own has room for its words, however many lines they take in any of the sets.
  const lanes: number[] = [];
  let foot = floor;
  apart.forEach((_, i) => {
    const tall = Math.max(...sets.map((set) => laneWords({ ...frame, apart: apart.map((date) => date.on) }, facts, set, i)).map(({ piece, w }) => pen.height(piece, w)));
    lanes.push(foot + 10 + tall / 2);
    foot += 10 + tall;
  });
  const base = foot + 12;
  // Go-live's diamond first, then what was met and what is named: the others give way to them.
  const first = open.map((_, i) => i).sort((a, b) => Number(b === open.length - 1) - Number(a === open.length - 1) || Number(said[b]) - Number(said[a]) || a - b);
  const on = (day: number, met = false) => ({ x: alongAt(frame, day), y: top, met });
  const [goes, ...others] = first.map((i) => [on(open[i]!.on), ...(open[i]!.or === null ? [] : [on(open[i]!.or!)])]);
  const posts = postsOf([...(goes ?? []), ...facts.met.map((day) => on(day, true)), ...others.flat()], 6);
  const order = first.filter((i) => posts.some(({ x, met }) => !met && x === alongAt(frame, open[i]!.on)));
  return {
    ...frame, to, posts, order, scale: k, base, lanes, said,
    height: base + lines.small,
    today: facts.today,
    late: own.late,
    dues: open.map((date) => date.on),
    seconds: open.map((date) => date.or),
    apart: apart.map((date) => date.on),
  };
}

/** The words of a lane: after its landing, or before its date where the edge is too near. */
function laneWords(frame: Pick<Lying, 'x0' | 'from' | 'per' | 'width' | 'apart'>, facts: SlipFacts, set: SlipSet, i: number): { piece: SlipPiece; s: number; w: number; a: 'start' | 'end' } {
  const lands = slipLane(set, i);
  // A place it has left has its own diamond, which the words clear too.
  const right = alongAt(frame, Math.max(frame.apart[i]!, lands.on ?? 0, laneOn(facts.sets[0]!.apart[i]) ?? 0)) + BESIDE;
  const left = alongAt(frame, frame.apart[i]!) - BESIDE;
  const piece: SlipPiece = { is: 'apart', i, ...lands, stands: false };
  return frame.width - right >= 200 || frame.width - right >= left ? { piece, s: right, w: frame.width - right, a: 'start' } : { piece, s: left, w: left, a: 'end' };
}

/** Where the marks of some dates stand, lying down. */
function lyingPoints(frame: Pick<Lying, 'x0' | 'from' | 'per' | 'top' | 'drop' | 'today' | 'dues'>, days: readonly (number | null)[]) {
  'worklet';
  const point = (day: number | null, i: number): Point | null => (day === null ? null : [alongAt(frame, day), belowAt(frame, day - frame.dues[i]!)]);
  const missed = frame.dues.length > 0 && frame.dues[0]! < frame.today;
  const now: Point = [alongAt(frame, frame.today), belowAt(frame, missed ? frame.today - frame.dues[0]! : 0)];
  const plan = frame.dues.map((_, i) => point(days[i * 2] ?? null, i));
  const pace = frame.dues.map((_, i) => point(days[i * 2 + 1] ?? null, i));
  return { now, missed, plan, pace, lines: forecasts(now, plan, pace, missed) };
}

const lyingLandings = (frame: Pick<Lying, 'posts' | 'order' | 'dues'>, plan: readonly (Point | null)[], pace: readonly (Point | null)[]): Landed[] => {
  'worklet';
  const last = frame.dues.length - 1;
  return landingsOf(
    frame.posts,
    frame.order,
    (i, is) => {
      const point = (is === 'plan' ? plan : pace)[i];
      return point ? { x: point[0], y: point[1] } : null;
    },
    (i, is) => (is === 'pace' && i === last ? 7.5 : 6.5),
  );
};

/** Everything that travels, for the dates as they stand now. */
export function lyingMarks(frame: Lying, days: readonly (number | null)[]): SlipMarks {
  'worklet';
  const { missed, plan, pace, lines } = lyingPoints(frame, days);
  const out = noMarks();
  out.plan = bend(lines.plan);
  const last = frame.dues.length - 1;
  const land = (x: number, y: number, r: number, kind: 'plan' | 'paceLate' | 'paceInk') => {
    out[kind === 'plan' ? 'planGround' : 'paceGround'] += diamondPath(x, y, r);
    out[kind === 'plan' ? 'planMarks' : kind === 'paceLate' ? 'paceLateMarks' : 'paceInkMarks'] += cornersPath(x, y, r);
  };
  const landed = lyingLandings(frame, plan, pace);
  for (const { i, is, x, y, r } of landed) {
    const due = frame.dues[i]!;
    land(x, y, r, is === 'plan' ? 'plan' : days[i * 2 + 1]! > due ? 'paceLate' : 'paceInk');
    // One strand to each date, to the pace so far where there is one. The first date that was missed needs none: the line itself is its strand, a day lost for each day passed until it lands.
    if ((is === 'plan' && pace[i]) || (i === 0 && missed)) continue;
    const second = frame.seconds[i] ?? null;
    out.strands += `M${round((alongAt(frame, due) + alongAt(frame, second ?? due)) / 2)} ${round(frame.top + (y < frame.top ? -1 : 1) * (second === null ? 7 : 3))}L${round(x)} ${round(y)}`;
  }
  frame.apart.forEach((due, i) => {
    const on = days[(last + 1) * 2 + i] ?? null;
    if (on === null || Math.abs(on - due) * frame.per < ONE) return;
    land(alongAt(frame, on), frame.lanes[i]!, 6.5, on > due ? 'paceLate' : 'plan');
    // Two diamonds that nearly touch have no line between them.
    if (Math.abs(on - due) * frame.per >= 20) out[on > due ? 'laneLate' : 'laneInk'] += across(alongAt(frame, Math.min(on, due)) + 9, alongAt(frame, Math.max(on, due)) - 9, frame.lanes[i]!);
  });
  const end = lines.pace.at(-1);
  if (end) out[end[1] > frame.top + SAME * frame.drop ? 'paceLate' : 'paceInk'] = bend(lines.pace);
  return out;
}

/** Whether a set's pace, or its plan while there is no pace, differs from the plan as it is. */
function trace(facts: SlipFacts, set: SlipSet): 0 | 1 | null {
  const base = facts.sets[0]!;
  if (set === base || base.open.length === 0) return null;
  const j = base.open.at(-1)![1] !== null ? 1 : 0;
  return base.open.some((lands, i) => !same(lands[j], set.open[i]![j])) ? j : null;
}

/** What holds still while the marks travel to `shown`: the contract with its flags and diamonds, what has happened, today, and the grey trace of the plan as it is. */
export function lyingStill(frame: Lying, facts: SlipFacts, shown: number, pen: SlipPen): SlipLayers {
  const { scale: k, top } = frame;
  const at = (day: number) => alongAt(frame, day);
  const live = goLiveOf(facts);
  const firstDue = frame.dues[0] ?? live.on;
  const under: Shape[] = [...months(frame, pen).map(({ x }) => ({ d: down(x, frame.base + 3, frame.base + 15 * k), line: 'planned' as const, width: 1 }))];
  const over: Shape[] = [];
  const off = facts.live ? facts.live.on - live.on : 0;
  // What went live early or late left the contract's line a day for each day of it.
  const past = facts.live ? Math.max(facts.start, facts.live.on - Math.abs(off)) : Math.min(facts.today, firstDue);
  // The contract is whole from its first open date to go-live, the missed ones included, and on to its second date while it gives two.
  const end = at(live.or ?? live.on);
  if (end > at(past)) under.push({ ...CONTRACT, d: across(at(past), end, top) });
  flagRows(frame).forEach(({ i, y }) => under.push({ d: down(at(frame.dues[i]!), y - 6, top - 7), line: 'planned', width: 1 }));

  const { now } = lyingPoints(frame, []);
  if (facts.live) over.push({ ...PAST, d: `M${round(at(Math.min(facts.start, ...facts.met)))} ${round(top)}H${round(at(past))}${off ? `L${round(at(facts.live.on))} ${round(belowAt(frame, off))}` : ''}` });
  else over.push({ ...PAST, d: `M${round(at(Math.min(facts.start, ...facts.met)))} ${round(top)}H${round(at(Math.max(facts.start, past)))}${facts.today > firstDue ? `L${round(now[0])} ${round(now[1])}` : ''}` });

  const wentLive = facts.live ? diamond('met', at(facts.live.on), belowAt(frame, off), { r: 7 }) : [];
  const went = facts.live ? { x: at(facts.live.on), y: belowAt(frame, off) } : null;
  const own = went ? postsOf([live.on, ...(live.or === null ? [] : [live.or])].map((on) => ({ x: at(on), y: top, met: false })), 6) : [];
  const clear = (all: Lying['posts'], of: readonly Pick<Post, 'x' | 'y'>[]) => all.filter((post) => of.every((other) => apartBy(post, other) >= ONE));
  const promised = went ? clear(own, [went]) : [];
  over.push(...[...clear(frame.posts, went ? [went, ...promised] : []), ...promised].flatMap(({ x, y, r, met }) => (met ? diamond('met', x, y, { r }) : [contractDay(x, y, r * 1.5)])), ...wentLive);
  if (!facts.live) under.push({ ...TODAY, d: down(at(facts.today), top + 14, frame.base - 4) });

  const j = trace(facts, facts.sets[shown]!);
  const base = facts.sets[0]!;
  if (j !== null) {
    const { lines: were } = lyingPoints(frame, slipDays(base));
    const on = base.open.at(-1)![j]!;
    under.push({ ...TRACE, d: bend(j === 1 ? were.pace : were.plan) });
    const left = { x: at(on), y: belowAt(frame, on - live.on) };
    const { plan, pace } = lyingPoints(frame, slipDays(facts.sets[shown]!));
    if ([...lyingLandings(frame, plan, pace), ...frame.posts].every((mark) => apartBy(mark, left) >= ONE)) over.push(...diamond('left', left.x, left.y, { r: 6 }));
  }
  facts.apart.forEach((date, i) => over.push(...laneStill(date, laneOn(base.apart[i]), laneOn(facts.sets[shown]!.apart[i]), at, frame.lanes[i]!)));
  return { under, over };
}

/** A lane's own marks: its date in the contract, the second one where it stands clear of the first, and the place its landing has left. */
function laneStill(date: SlipDate, was: number | null, is: number | null, at: (day: number) => number, y: number): Shape[] {
  const clear = (day: number, of: readonly (number | null)[]) => of.every((other) => other === null || Math.abs(at(other) - at(day)) >= ONE);
  return [
    ...(was !== null && clear(was, [date.on, is]) ? diamond('left', at(was), y, { r: 5.5 }) : []),
    ...(date.or !== null && clear(date.or, [date.on, is]) ? [contractDay(at(date.or), y, 8)] : []),
    contractDay(at(date.on), y, 8),
  ];
}

/** Thin lines back to the diamonds that go-live's words had to leave. They belong to the words, and go and come with them. */
export function lyingLeaders(frame: Lying, facts: SlipFacts, told: number, pen: SlipPen): Shape[] {
  return endsOf(frame, facts, facts.sets[told]!, pen).flatMap((end) => {
    if (Math.abs(end.cy - end.y) <= 4 && end.lx - end.x <= 18) return [];
    const [dx, dy] = [end.lx - 7 - end.x, end.cy - end.y];
    const long = Math.hypot(dx, dy);
    return [{ ...LEADER, d: `M${round(end.x + (dx / long) * 10)} ${round(end.y + (dy / long) * 10)}L${round(end.lx - 7)} ${round(end.cy)}` }];
  });
}

const flagRows = (frame: Lying) =>
  frame.dues
    .map((_, i) => i)
    .filter((i) => i < frame.dues.length - 1 && frame.said[i])
    .map((i, row) => ({ i, y: (10 + row * STEP) * frame.scale }));

/** The months of the calendar's strip: every one of them, or every second or third, always evenly. */
function months(frame: Pick<Lying, 'x0' | 'from' | 'per' | 'to' | 'width'>, pen: SlipPen): NamedMonth[] {
  return namedMonths(monthStarts(frame.from - 1, frame.to - 1), (on) => alongAt(frame, on), (on, year) => pen.width({ is: 'month', on, year })).filter(({ x, w }) => x + 5 + w <= frame.width);
}

/** The words of one set, at the places its marks come to rest. */
export function lyingWords(frame: Lying, facts: SlipFacts, told: number, pen: SlipPen): SlipLabel[] {
  const { lines, scale: k, top, width } = frame;
  const { small: s, note } = lines;
  const set = facts.sets[told]!;
  const at = (day: number) => alongAt(frame, day);
  const last = frame.dues.length - 1;
  const labels: SlipLabel[] = months(frame, pen).map(({ on, x, w, year }) => ({ key: `month:${on}`, piece: { is: 'month', on, year }, s: x + 5, y: frame.base, w: w + 6, silent: true }));
  flagRows(frame).forEach(({ i, y }) => {
    const x = at(frame.dues[i]!);
    labels.push({ key: `flag:${i}`, piece: { is: 'flag', i }, s: x + 8, y: y - note / 2, w: width - x - 8 });
  });

  const { now, plan, pace, lines: drawn } = lyingPoints(frame, slipDays(set));
  const ends = endsOf(frame, facts, set, pen);
  const taken: Box[] = ends.map(({ box }) => box);
  const tx = at(facts.today);
  if (!facts.live) {
    const near = tx < 60 * k;
    const w = pen.width({ is: 'today' }) + PATCH;
    const y = Math.max(belowAt(frame, frame.late * 0.62), top + 14, now[1] + 12);
    labels.push({ key: 'today', piece: { is: 'today' }, s: near ? tx + 7 : tx - 7, y, w: 60 * k, a: near ? 'start' : 'end' });
    taken.push(near ? [tx - 2, y, tx + 7 + w, y + s] : [tx - 7 - w, y, tx + 2, y + s]);
  }

  const j = trace(facts, set);
  const old = j === null ? null : lyingPoints(frame, slipDays(facts.sets[0]!)).lines[j === 1 ? 'pace' : 'plan'];
  /** No line runs through a word: neither the two forecasts, which lie over the labels, nor the contract, which stays whole. */
  const crosses = (line: readonly Point[], [x0, y0, x1, y1]: Box, by: number) => {
    if (line.length < 2 || x1 < line[0]![0] || x0 > line.at(-1)![0]) return false;
    const at = bendAt(line);
    for (let x = x0; x <= x1; x += 2) {
      const y = at(x);
      if (y !== null && y > y0 - by && y < y1 + by) return true;
    }
    // Two dates that land on one day are joined straight down.
    return line.slice(1).some((to, i) => to[0] - line[i]![0] < 2 && to[0] > x0 - 2 && to[0] < x1 + 2 && Math.max(to[1], line[i]![1]) > y0 - by && Math.min(to[1], line[i]![1]) < y1 + by);
  };
  const contract: Point[] = [[at(Math.min(facts.today, frame.dues[0] ?? facts.today)), top], [at(goLiveOf(facts).or ?? goLiveOf(facts).on) + 8, top]];
  const past: Point[] = [[at(Math.min(facts.today, frame.dues[0] ?? facts.today)), top], now];
  const diamonds: Point[] = [...lyingLandings(frame, plan, pace), ...frame.posts].map(({ x, y }): Point => [x, y]);
  if (j !== null) {
    const was = facts.sets[0]!.open.at(-1)![j]!;
    diamonds.push([at(was), belowAt(frame, was - goLiveOf(facts).on)]);
  }
  const onMark = ([x0, y0, x1, y1]: Box) => diamonds.some(([x, y]) => x > x0 - 7 && x < x1 + 7 && y > y0 - 7 && y < y1 + 7);
  const onWords = ([x0, y0, x1, y1]: Box) => taken.some((o) => x1 > o[0] && x0 < o[2] && y1 > o[1] && y0 < o[3]);
  const free = (boxes: readonly Box[], clearOfTrace: boolean) =>
    boxes.every((box) => box[0] >= 0 && box[2] <= width && !onWords(box) && !onMark(box) && !crosses(contract, box, 2) && !crosses(past, box, 3) && !crosses(drawn.plan, box, 2) && !crosses(drawn.pace, box, 2.5) && !(clearOfTrace && old && crosses(old, box, 2)));

  // The next date first, then the first that was missed, then the rest in their order: where dates stand closer than their words, the ones in between give way.
  const next = facts.open.findIndex((date) => date.on >= facts.today);
  const named = facts.open.map((_, i) => i).filter((i) => i !== last && frame.said[i]);
  [...named].sort((a, b) => Number(b === next) - Number(a === next) || a - b).forEach((i) => {
    const date = facts.open[i]!;
    const on = set.open[i]![1] ?? set.open[i]![0];
    const mark = pace[i] ?? plan[i];
    if (on === null || !mark) return;
    const [x, y] = mark;
    const before = pace[i - 1] ?? plan[i - 1];
    // Under its mark while the line falls, over it where the line rises or the date lands early.
    const rises = on < date.on || (!!before && y < before[1] - 4);
    const [dateW, lateW] = (['date', 'late'] as const).map((part) => pen.width({ is: 'landed', i, on, part }) + PATCH * 2);
    const bothW = pen.width({ is: 'landed', i, on, part: 'both' }) + PATCH * 2;
    const half = Math.max(dateW!, lateW!) / 2;
    // Words never stand on the Today line: a landing close to it says itself on the far side.
    const aside = (reach: number, shift: number) => (Math.abs(x + shift - tx) < reach + 4 ? tx + (x < tx ? -1 : 1) * (reach + 6) : x + shift);
    // They clear the plan's diamond too, where it stands in their way.
    const by = plan[i] && Math.abs(plan[i]![0] - x) < half + 10 ? plan[i]![1] : y;
    const over = (tall: number) => (by < y && by > y - 19 - tall ? by : y) - 11 - tall;
    const under = (tall: number) => (by > y && by < y + 19 + tall ? by : y) + 11;
    // Where the line falls away close under a mark, its words stand a little to the side that the line has left; over a mark, to the other.
    const shifts = (side: typeof over) => [0, 10, 20].map((by) => (side === under ? -by : by) * k);
    // Over a late landing the plan's own line may run between, and words there would be read as the plan's.
    const between = !!plan[i] && y - plan[i]![1] >= ONE;
    const sides = rises ? [over, under] : between ? [under] : [under, over];
    const two = (side: typeof over, shift: number, sink = 0) => {
      const [cx, ty] = [aside(half, shift), side(2 * s) + (side === under ? sink : -sink)];
      return { boxes: [[cx - dateW! / 2, ty, cx + dateW! / 2, ty + s], [cx - lateW! / 2, ty + s, cx + lateW! / 2, ty + 2 * s]] as Box[], cx, ty, both: false };
    };
    const one = (side: typeof over, shift: number) => {
      const [cx, ty] = [aside(bothW / 2, shift), side(s)];
      return { boxes: [[cx - bothW / 2, ty, cx + bothW / 2, ty + s]] as Box[], cx, ty, both: true };
    };
    // Where the line falls through the words, they stand a little further from their mark before they share a line or change sides.
    const tries = sides.flatMap((side) => [...shifts(side).map((shift) => two(side, shift)), two(side, 0, 5 * k), two(side, 0, 10 * k), ...shifts(side).map((shift) => one(side, shift))]);
    // Words that find no room give way to the ones before them; their name and date are in the list.
    const found = tries.find((o) => free(o.boxes, true)) ?? tries.find((o) => free(o.boxes, false));
    if (!found) return;
    taken.push(...found.boxes);
    const { cx, ty, both } = found;
    const landed = (part: 'date' | 'late' | 'both', row: number): SlipLabel => ({ key: `landed:${i}:${part}`, piece: { is: 'landed', i, on, part }, s: cx, y: ty + row * s, w: (part === 'both' ? bothW : part === 'date' ? dateW! : lateW!) + 2, a: 'mid', lands: true });
    labels.push(...(both ? [landed('both', 0)] : [landed('date', 0), landed('late', 1)]));
  });

  ends.forEach(({ on, of, block, early, lx, cy }, n) => labels.push({ key: `end:${n}`, piece: { is: 'end', on, of, block, early }, s: lx, y: cy - lines.name / 2, w: width - lx, lands: true }));
  if (j !== null) {
    // At the end of the trace stands the date it held, so the grey explains itself. A move of a few days leaves no room for it, and then its dotted diamond says it alone.
    const on = facts.sets[0]!.open.at(-1)![j]!;
    const [x, y] = [at(on), belowAt(frame, on - goLiveOf(facts).on)];
    const w = pen.width({ is: 'old', on }) + PATCH * 2;
    const box: Box = [x + BESIDE, y - lines.name / 2, x + BESIDE + w, y - lines.name / 2 + 2 * note];
    if (x + BESIDE + w <= width + PATCH * 2 && !onWords(box) && !onMark(box) && !crosses(drawn.pace, box, 2.5)) labels.push({ key: 'old', piece: { is: 'old', on }, s: x + BESIDE, y: y - lines.name / 2, w, lands: true });
  }
  facts.apart.forEach((_, i) => {
    const { piece, ...place } = laneWords(frame, facts, set, i);
    labels.push({ key: `apart:${i}`, piece, ...place, y: frame.lanes[i]!, mid: true, lands: true });
  });
  return labels;
}

/** The plan's landings between today and go-live keep their dates to themselves until they are pointed at, reached with the keyboard or pressed. */
export interface SlipPeek {
  i: number;
  on: number;
  x: number;
  y: number;
}
export function lyingPeeks(frame: Lying, facts: SlipFacts, told: number): SlipPeek[] {
  return facts.sets[told]!.open.slice(0, -1).flatMap(([plan, pace], i) => (!frame.said[i] || plan === null || pace === null || same(plan, pace) ? [] : [{ i, on: plan, x: alongAt(frame, plan), y: belowAt(frame, plan - frame.dues[i]!) }]));
}

/* ------------------------------------------------------------------------------------------------ standing */

/** The frame of the line standing up, for a phone: time runs down, one contract date a row, and lateness runs across at one scale. */
export interface Standing {
  width: number;
  height: number;
  scale: number;
  lines: SlipRoom['lines'];
  /** The contract's straight edge, and a day's length away from it. */
  x0: number;
  per: number;
  /** Where the words start, and the width they have. */
  tx: number;
  textWidth: number;
  /** The first mark, Today, and each date's row. */
  top: number;
  now: number;
  /** Null for a date that isn't named. */
  rows: (number | null)[];
  /** Where a named date that was missed stands, over Today; null for the rest. */
  missed: (number | null)[];
  today: number;
  dues: number[];
  seconds: (number | null)[];
  /** The contract's days in the rows. */
  posts: Post[];
  /** How many dates aren't named, and where the line that says so stands. */
  left: number;
  more: number;
}

/** A name's line in a row, as it is drawn there. */
const NAME = 19;

/** How the standing form shares its width. A row of a date that has its own keeps to the same step. */
function columnsOf(facts: SlipFacts, { width, scale: k }: Pick<SlipRoom, 'width' | 'scale'>) {
  const { late, early } = facts.live ? { late: Math.max(0, facts.live.on - facts.live.due.on), early: Math.max(0, facts.live.due.on - facts.live.on) } : reach(facts.open, facts.sets);
  const textWidth = width / k >= 480 ? 300 * k : Math.min(212 * k, width * 0.64);
  const tx = width - textWidth;
  const per = (tx - 24 - 9) / Math.max(45, late + early);
  return { textWidth, tx, per, x0: 9 + early * per };
}

/** What each row stands for: the open dates, or go-live alone once it is live. */
const rowsOf = (facts: SlipFacts): readonly SlipDate[] => (facts.live ? [facts.live.due] : facts.open);
const landsIn = (facts: SlipFacts, set: SlipSet, i: number): SlipLanding => (facts.live ? [null, null] : set.open[i]!);

/** How tall a missed date's words are where the leaning line leaves them least room, so with large text the next line stands clear of their second. */
const missedTall = (frame: Pick<Standing, 'width' | 'x0' | 'per'>, facts: SlipFacts, pen: SlipPen, i: number): number =>
  pen.height({ is: 'missed', i }, frame.width - Math.max(frame.x0 + BESIDE, asideAt(frame, facts.today - facts.open[0]!.on) + 6));

export function standing(facts: SlipFacts, room: SlipRoom, pen: SlipPen, rowGap = 17): Standing {
  const { width, scale: k, lines } = room;
  const columns = columnsOf(facts, room);
  const rows = rowsOf(facts);
  const said = facts.live ? [true] : named(rows, facts.today);
  const left = said.filter((one) => !one).length;
  const top = 10 * k;
  let [at, before] = [top, lines.small];
  const missed = rows.map((date, i) => {
    if (facts.live || date.on >= facts.today || !said[i]) return null;
    at += before + 14;
    before = missedTall({ width, ...columns }, facts, pen, i);
    return at;
  });
  const now = facts.live ? at : at + before + 8;
  // A row is as tall as its words in any of the sets, so nothing under it moves when a change is tried.
  const tall = rows.map((_, i) => Math.max(...facts.sets.map((set) => pen.height({ is: 'row', i, lands: landsIn(facts, set, i) }, columns.textWidth))));
  let y = now + lines.small + 14;
  const places = tall.map((height, i) => {
    if (!said[i]) return null;
    const place = y;
    y += height + rowGap;
    return place;
  });
  // The rest are said in one line under the rows, as tall as a finger needs.
  const foot = places.at(-1)! - (NAME * k) / 2 + tall.at(-1)!;
  const more = left ? Math.max(44, pen.height({ is: 'more', left }, columns.textWidth) + 12) : 0;
  const posts = places.flatMap((place, i) => {
    const date = rows[i]!;
    if (place === null || missed[i] !== null) return [];
    return postsOf([date.on, ...(date.or === null ? [] : [date.or])].map((on) => ({ x: asideAt(columns, on - date.on), y: place })), 5.5);
  });
  return {
    width, scale: k, lines, ...columns, top, now, missed, posts, left,
    rows: places, more: foot + more / 2 + 4, height: foot + (more ? more + 4 : 0),
    today: facts.today, dues: rows.map((date) => date.on), seconds: rows.map((date) => date.or),
  };
}

/** Where a day late stands beside the contract's edge. */
export function asideAt(frame: Pick<Standing, 'x0' | 'per'>, late: number): number {
  'worklet';
  return frame.x0 + late * frame.per;
}

function standingPoints(frame: Standing, days: readonly (number | null)[]) {
  'worklet';
  // Time runs down, so it is what the line is bent along.
  const point = (day: number | null, i: number): Point | null => {
    const row = frame.rows[i] ?? null;
    return day === null || row === null ? null : [row, asideAt(frame, day - frame.dues[i]!)];
  };
  const missed = frame.missed[0] !== null && frame.missed.length > 0;
  const now: Point = [frame.now, asideAt(frame, missed ? frame.today - frame.dues[0]! : 0)];
  const plan = frame.dues.map((_, i) => point(days[i * 2] ?? null, i));
  const pace = frame.dues.map((_, i) => point(days[i * 2 + 1] ?? null, i));
  return { now, missed, plan, pace, lines: forecasts(now, plan, pace, missed) };
}

export function standingMarks(frame: Standing, days: readonly (number | null)[]): SlipMarks {
  'worklet';
  const { plan, pace, lines } = standingPoints(frame, days);
  const out = noMarks();
  out.plan = bendDown(lines.plan);
  const last = frame.dues.length - 1;
  const at = (i: number, is: 'plan' | 'pace') => {
    const point = (is === 'plan' ? plan : pace)[i];
    return point ? { x: point[1], y: point[0] } : null;
  };
  const landed = landingsOf(frame.posts, frame.dues.map((_, i) => i), at, (i, is) => (is === 'pace' && i === last ? 7 : 6));
  for (const { i, is, x, y, r } of landed) {
    out[is === 'plan' ? 'planGround' : 'paceGround'] += diamondPath(x, y, r);
    out[is === 'plan' ? 'planMarks' : days[i * 2 + 1]! > frame.dues[i]! ? 'paceLateMarks' : 'paceInkMarks'] += cornersPath(x, y, r);
    if (is === 'plan' && pace[i]) continue;
    // One strand to each date, from its second diamond where it has two, or from its place over Today.
    const missed = frame.missed[i] ?? null;
    if (missed !== null) out.strands += `M${round(frame.x0 + 4)} ${round(missed + 5)}L${round(x)} ${round(y)}`;
    else if (x < frame.x0) out.strands += across(frame.x0 - 7, x, y);
    else out.strands += across(Math.max(...frame.posts.filter((post) => post.y === y).map((post) => post.x)) + 7, x, y);
  }
  const end = lines.pace.at(-1);
  if (end) out[end[1] > frame.x0 + SAME * frame.per ? 'paceLate' : 'paceInk'] = bendDown(lines.pace);
  return out;
}

export function standingStill(frame: Standing, facts: SlipFacts, shown: number): SlipLayers {
  const { x0, top, now, rows, tx } = frame;
  const live = rows.at(-1)!;
  // Every contract date stands on this edge, each with its own mark, so the edge itself is only ruled.
  const under: Shape[] = [{ ...CONTRACT, line: 'planned', d: down(x0, top, live) }];
  const over: Shape[] = [];
  const j = trace(facts, facts.sets[shown]!);
  if (j !== null) {
    const base = facts.sets[0]!;
    under.push({ ...TRACE, d: bendDown(standingPoints(frame, slipDays(base)).lines[j === 1 ? 'pace' : 'plan']) });
    const at = (on: number) => asideAt(frame, on - frame.dues.at(-1)!);
    const left = at(base.open.at(-1)![j]!);
    if ([...facts.sets[shown]!.open.at(-1)!.filter((on) => on !== null).map(at), x0].every((x) => Math.abs(x - left) >= ONE)) over.push(...diamond('left', left, live, { r: 5.5 }));
  }
  if (facts.live) {
    const days = facts.live.on - facts.live.due.on;
    over.push({ ...PAST, d: `M${round(x0)} ${round(top - 4)}V${round(live - (days ? 24 : 0))}${days ? `L${round(asideAt(frame, days))} ${round(live)}` : ''}` });
    if (Math.abs(asideAt(frame, days) - x0) >= ONE) over.push(contractDay(x0, live));
    over.push(...diamond('met', asideAt(frame, days), live, { r: 7 }));
  } else {
    const { now: point } = standingPoints(frame, []);
    const first = frame.missed.find((y) => y !== null) ?? null;
    // It lies over the thin line of the first date that was missed, which runs beside it.
    over.push({ ...PAST, d: `M${round(x0)} ${round(top - 4)}V${round(first ?? now)}${first !== null ? `L${round(point[1])} ${round(now)}` : ''}` });
    over.push({ ...TODAY, d: across(point[1] + 6, tx - 8, now) });
    const missed = frame.missed.flatMap((y, i) => (y === null ? [] : postsOf([0, ...(frame.seconds[i] === null ? [] : [frame.seconds[i]! - frame.dues[i]!])].map((days) => ({ x: asideAt(frame, days), y })), 5.5)));
    over.push(...[...missed, ...frame.posts].map(({ x, y }) => contractDay(x, y)));
  }
  if (facts.met.length) over.push(...diamond('met', x0, top, { r: 6 }));
  return { under, over };
}

export function standingWords(frame: Standing, facts: SlipFacts, told: number, pen: SlipPen): SlipLabel[] {
  const { x0, tx, textWidth, width, lines, scale: k } = frame;
  const labels: SlipLabel[] = [];
  // Over Today there is only the contract's edge, so words start on the names' column, and nearer to the edge where large letters need it.
  const startsAt = (piece: SlipPiece) => Math.min(tx, width - pen.width(piece) - 1);
  if (facts.met.length) {
    const piece = { is: 'met', i: facts.met.length - 1 } as const;
    const s = Math.max(x0 + BESIDE, startsAt(piece));
    labels.push({ key: 'met', piece, s, y: frame.top - lines.note / 2, w: width - s });
  }
  const { now } = standingPoints(frame, []);
  const first = frame.missed[0] ?? null;
  frame.missed.forEach((y, i) => {
    if (y === null) return;
    // From the first date that was missed the line leaves the contract's edge, and these words start past it.
    const line = first === null ? x0 : x0 + ((now[1] - x0) * Math.min(1, (y - lines.small / 2 + missedTall(frame, facts, pen, i) + 5 - first) / (frame.now - first)));
    const s = Math.max(x0 + BESIDE, line + 6, startsAt({ is: 'missed', i }));
    labels.push({ key: `missed:${i}`, piece: { is: 'missed', i }, s, y: y - lines.small / 2, w: width - s });
  });
  if (!facts.live) labels.push({ key: 'today', piece: { is: 'today' }, s: tx, y: frame.now - lines.small / 2, w: textWidth });
  // A name is level with its mark, however many lines stand under it.
  frame.rows.forEach((y, i) => {
    if (y !== null) labels.push({ key: `row:${i}`, piece: { is: 'row', i, lands: landsIn(facts, facts.sets[told]!, i) }, s: tx, y: y - (NAME * k) / 2, w: textWidth });
  });
  if (frame.left) labels.push({ key: 'more', piece: { is: 'more', left: frame.left }, s: tx, y: frame.more, w: textWidth, mid: true });
  return labels;
}

/* ------------------------------------------------------------------------------------------------ a row of its own */

/** On a phone, the dates that have a lane of their own: rows under the page's action, on the same days a step as the line above them. */
export interface RoomRows extends Pick<Standing, 'width' | 'height' | 'x0' | 'per' | 'tx' | 'textWidth' | 'scale'> {
  rows: number[];
  apart: number[];
  /** How many of the numbers before theirs are the line's own. */
  skip: number;
}

const roomPiece = (set: SlipSet, i: number): SlipPiece => ({ is: 'apart', i, ...slipLane(set, i), stands: true });

export function roomRows(facts: SlipFacts, room: SlipRoom, pen: SlipPen): RoomRows {
  const { textWidth, ...columns } = columnsOf(facts, room);
  const half = (NAME * room.scale) / 2;
  let y = half;
  const rows = facts.apart.map((_, i) => {
    const place = y;
    y += Math.max(...facts.sets.map((set) => pen.height(roomPiece(set, i), textWidth))) + 17;
    return place;
  });
  return { width: room.width, scale: room.scale, ...columns, textWidth, rows, height: Math.max(0, y - half - 17), apart: facts.apart.map((date) => date.on), skip: facts.open.length * 2 };
}

/** What travels in them: the dashed lines, then the landings, red past their date. */
export function roomMarks(frame: RoomRows, days: readonly (number | null)[]): SlipMarks {
  'worklet';
  const out = noMarks();
  frame.apart.forEach((due, i) => {
    const on = days[frame.skip + i] ?? null;
    const [x, y] = [asideAt(frame, (on ?? due) - due), frame.rows[i]!];
    if (on === null || Math.abs(x - frame.x0) < ONE) return;
    if (Math.abs(x - frame.x0) > 18) out[on > due ? 'laneLate' : 'laneInk'] += across(Math.min(x, frame.x0) + 8, Math.max(x, frame.x0) - 8, y);
    out.paceGround += diamondPath(x, y, 6);
    out[on > due ? 'paceLateMarks' : 'paceInkMarks'] += cornersPath(x, y, 6);
  });
  return out;
}

export function roomStill(frame: RoomRows, facts: SlipFacts, shown: number): Shape[] {
  return facts.apart.flatMap((date, i) => {
    return laneStill(date, laneOn(facts.sets[0]!.apart[i]), laneOn(facts.sets[shown]!.apart[i]), (day) => asideAt(frame, day - date.on), frame.rows[i]!);
  });
}

export const roomWords = (frame: RoomRows, facts: SlipFacts, told: number): SlipLabel[] =>
  frame.rows.map((y, i) => ({ key: `apart:${i}`, piece: roomPiece(facts.sets[told]!, i), s: frame.tx, y: y - (NAME * frame.scale) / 2, w: frame.textWidth }));

/* ------------------------------------------------------------------------------------------------ go-live, flat */

/** The slip line's last step by itself: go-live's date in the contract and its two landings on one flat calendar. */
export interface Flat {
  width: number;
  height: number;
  /** The line. */
  y: number;
  from: number;
  x0: number;
  per: number;
  due: number;
  /** The contract's days. */
  posts: Post[];
  /** How many open dates there are. */
  open: number;
}

type FlatEnd = { on: number; of: SlipOf[] };
const flatPiece = ({ on, of }: FlatEnd): SlipPiece => ({ is: 'brief', on, of });

/** Which of go-live's days stand over the line's ends, and which one under its own diamond. */
function flatPlaces(facts: SlipFacts, set: SlipSet, width: number, pen: SlipPen) {
  const list = endDays(facts, set);
  const sized = (end: FlatEnd) => {
    const w = Math.min(width, pen.width(flatPiece(end)) + PATCH * 2);
    return { ...end, w, h: pen.height(flatPiece(end), w) };
  };
  const [first, last] = [sized(list[0]!), list.length > 1 ? sized(list.at(-1)!) : null];
  const stacks = !!last && first.w + last.w > width;
  // Two dates that don't fit over one line: the contract's stays over it, and another goes under.
  const low = list.length > 2 ? sized(list.at(-2)!) : stacks && !first.of.includes('due') ? first : null;
  const head = low === first ? null : first;
  // With large text the ends stand one over the other.
  const over = head && last ? (stacks ? head.h + last.h : Math.max(head.h, last.h)) : (head ?? last)!.h;
  return { head, last, low, over, stacked: !!head && stacks };
}

export function flatSlip(facts: SlipFacts, room: SlipRoom, pen: SlipPen): Flat {
  const { width, lines } = room;
  const due = goLiveOf(facts);
  const all = [due.on, ...(due.or === null ? [] : [due.or]), ...facts.sets.flatMap((set) => endDays(facts, set).map(({ on }) => on))];
  const [from, to] = [Math.min(...all), Math.max(...all) + 3];
  const places = facts.sets.map((set) => flatPlaces(facts, set, width, pen));
  // The height is the most any set needs, so the row under a person's finger never moves.
  const y = Math.max(...places.map(({ over }) => over)) + 11;
  const under = Math.max(lines.small, ...places.map(({ low }) => low?.h ?? 0));
  const scale = { from, x0: 7, per: (width - 15) / (to - from) };
  const posts = postsOf([due.on, ...(due.or === null ? [] : [due.or])].map((on) => ({ x: alongAt(scale, on), y })), 6);
  return { width, height: y + 10 + under, y, ...scale, due: due.on, posts, open: facts.open.length };
}

/** What travels on it. Of the dates only go-live's are read, the last two before the lanes'. */
export function flatMarks(frame: Flat, days: readonly (number | null)[]): SlipMarks {
  'worklet';
  const { y, due, open } = frame;
  const at = (day: number) => alongAt(frame, day);
  const [plan, pace] = [days[open * 2 - 2] ?? null, days[open * 2 - 1] ?? null];
  const out = noMarks();
  if (pace !== null && !same(pace, due)) out[pace > due ? 'paceLate' : 'paceInk'] = across(at(due), at(pace), y);
  const where = (is: 'plan' | 'pace') => {
    const on = is === 'plan' ? plan : pace;
    return on === null ? null : { x: at(on), y };
  };
  for (const { is, x, r } of landingsOf(frame.posts, [0], (_, is) => where(is), (_, is) => (is === 'pace' ? 6.5 : 5.5))) {
    out[is === 'plan' ? 'planGround' : 'paceGround'] = diamondPath(x, y, r);
    out[is === 'plan' ? 'planMarks' : pace! > due ? 'paceLateMarks' : 'paceInkMarks'] = cornersPath(x, y, r);
  }
  return out;
}

export function flatStill(frame: Flat, facts: SlipFacts, shown: number): SlipLayers {
  const { y } = frame;
  const at = (day: number) => alongAt(frame, day);
  const under: Shape[] = [];
  const over: Shape[] = [];
  const clear = (day: number, of: readonly (number | null)[]) => of.every((other) => other === null || Math.abs(at(other) - at(day)) >= ONE);
  const promised = (posts: readonly Post[]) => posts.map(({ x, r }) => contractDay(x, y, r * 1.5));
  if (facts.live) return { under, over: [...promised(clear(facts.live.on, [frame.due]) ? frame.posts.slice(0, 1) : []), ...diamond('met', at(facts.live.on), y, { r: 7 })] };
  const [was, is] = [facts.sets[0]!.open.at(-1)!, facts.sets[shown]!.open.at(-1)!];
  if (was.some((on, i) => !same(on, is[i]!))) {
    const days = was.filter((on) => on !== null);
    if (days.length) under.push({ ...TRACE, d: across(at(Math.min(frame.due, ...days)), at(Math.max(frame.due, ...days)), y) });
    over.push(...postsOf(days.filter((on) => clear(on, is) && frame.posts.every(({ x }) => Math.abs(x - at(on)) >= ONE)).map((on) => ({ x: at(on), y })), 5).flatMap(({ x }) => diamond('left', x, y, { r: 5 })));
  }
  over.push(...promised(frame.posts));
  return { under, over };
}

export function flatWords(frame: Flat, facts: SlipFacts, told: number, pen: SlipPen): SlipLabel[] {
  const { width, y } = frame;
  const { head, last, low, stacked } = flatPlaces(facts, facts.sets[told]!, width, pen);
  // The three places are always the same three labels, so the words of one never fade into another's place.
  const label = (key: string, end: FlatEnd & { w: number }, place: Pick<SlipLabel, 's' | 'y'> & Partial<SlipLabel>): SlipLabel => ({ key, piece: flatPiece(end), w: end.w, lands: true, ...place });
  const foot = y - 11;
  return [
    ...(head ? [label('head', head, { s: 0, y: foot - head.h - (stacked ? last!.h : 0) })] : []),
    ...(low ? [label('low', low, { s: Math.min(Math.max(0, alongAt(frame, low.on) - 6), width - low.w), y: y + 10 })] : []),
    ...(last ? [label('last', last, { s: width, y: foot - last.h, a: 'end' })] : []),
  ];
}

/** How far a heavy line stays from the contract's day: ink on ink would hide it. */
const BY = 3.5;

/** What go-live's small line is drawn from, as days. */
export interface GoLiveDays {
  /** Null where nobody has said when the project starts: then nothing says how much has passed. */
  start: number | null;
  today: number;
  due: number;
  or: number | null;
  pace: number | null;
  live: number | null;
  /** The reader isn't told whether it is live, so nothing is drawn past the contract's date. */
  untold?: boolean;
}

/**
 * Go-live's small line: what has passed is solid, the contract's day stands across it, and the pace so far is dashed, red past
 * the contract and ink up to it. It stands on glass, where no mark can hide a line under it, so dashes stop short of a mark.
 * `per` is how many points a day takes from its first day on, at 1, and `stones` is where the contract's days stand.
 */
export function goLiveLine({ start, today, due, or, pace, live, untold = false }: GoLiveDays, width: number): SlipLayers & { height: number; per: number; stones: readonly number[] } {
  const y = 8;
  const now = live ?? (untold ? Math.min(today, due) : today);
  const from = start ?? Math.min(now, due);
  const to = Math.max(due, or ?? 0, pace ?? 0, now);
  const end = Math.max(due, or ?? 0, live ?? 0) === to ? width - 8 : width - 1;
  const per = (end - 1) / Math.max(1, to - from);
  const at = (day: number) => 1 + (day - from) * per;
  const met = live === null ? null : at(live);
  // Where two would lie on each other one is drawn: the day it went live, then the contract's first date. The words say both.
  const promised = [due, ...(or === null ? [] : [or])].map(at).filter((x, i, all) => (met === null || !touching(x, met, 5.5)) && (i === 0 || !touching(x, all[0]!)));
  const quiet = (a: number, b: number): Shape[] => clearOf(promised, a, b, 0).map(([a, b]) => ({ line: 'planned', width: 1.5, d: across(a, b, y) }));
  const dashed = (a: number, b: number, look: Omit<Shape, 'd'>) => clearOf(promised, a, b, 5).flatMap(([a, b]) => dashes(a, b, y, [5, 4], look));
  const past = at(Math.max(from, now));
  const ahead = (): Shape[] => {
    if (pace === null || pace > due) return [...quiet(past, at(due)), ...(pace === null ? [] : dashed(Math.max(past, at(due)), at(pace), { line: 'late', width: 2.5 }))];
    return [...dashed(past + 5, at(pace), { line: 'ink', width: 2 }), ...quiet(at(pace), at(due))];
  };
  return {
    height: 16,
    per,
    stones: promised,
    under: live === null ? ahead() : [],
    over: [
      ...(start !== null && now > start ? clearOf(promised, at(start), met === null ? past : met - 6, BY).map(([a, b]) => spanBar(a, b, y, { height: 4 })) : []),
      ...promised.map((x) => contractDay(x, y, 7)),
      ...(met === null ? [] : diamond('met', met, y, { r: 6 })),
    ],
  };
}
