import { isoOfDay, monthStarts, yearsSaid } from '../../time';
import { contractDay, diamond, spanBar } from '../marks';
import { across, box, type DayScale, type Shape } from '../shapes';

/**
 * The Schedule's drawing: every piece of work on its days, in one row, on one scale that runs from the reading side.
 * Solid has happened, on the days it happened. An outline is planned. Red is days past its date. What the row says
 * stands at its marks' end, where it covers nothing.
 */

/** The days as the Schedule holds them, or the same work with everything unfinished starting today. */
export type GanttReading = 'plan' | 'today';

/** A piece of work, its days as day numbers. */
export interface GanttWork {
  kind: 'phase' | 'task' | 'milestone';
  /** The planned first and last day. */
  from: number;
  to: number;
  /** The day it really began and the day it ended, as far as they are known. */
  began: number | null;
  ended: number | null;
  done: boolean;
  /** The day a milestone was delivered, while it waits for its party: still open, and nothing about it is late or still expected. */
  delivered?: number | null;
  /** How much of it is done, in percent. */
  share: number;
  /** Its days if everything unfinished starts today, where they differ from the plan's. */
  now: readonly [number, number] | null;
  /** The contract's days for it, the earlier first: none, one, or two while nobody has settled them. */
  dues: readonly number[];
  /** A day it owes to its own plan or baseline alone, where the planned days pass it. */
  own: number | null;
  late: boolean;
  /** It decides when the project ends. */
  critical: boolean;
  /** The days a saved baseline holds for it, where they differ from the plan's. */
  baseline: readonly [number, number] | null;
}

/** Where a line between two tasks leaves and arrives. */
export interface GanttEnds {
  from: number;
  to: number;
  y: number;
  stone: boolean;
}

export interface GanttMarks {
  /** What words may cover: the dots from an old place. */
  under: Shape[];
  over: Shape[];
  /** How far the marks reach. */
  from: number;
  to: number;
  /** The empty stretch between what is drawn of the piece and the day after it that it is owed on, where there is one. */
  clear: readonly [from: number, to: number] | null;
  ends: GanttEnds;
  /** The part that a hand takes hold of: the planned bar, or the milestone. */
  grip: readonly [from: number, to: number];
}

export interface GanttLook {
  reading: GanttReading;
  today: number;
  /** The path that decides the end is drawn heavier. */
  path?: boolean;
  /** How far a contract's date reaches above and below the line. */
  reach?: number;
  /** The saved baseline under the bars. */
  baseline?: boolean;
}

const BAR = 10;
const LOW = 6;
const OUTLINE = 1.5;
const HEAVY = 2.25;
const BEHIND = 1.25;

/** Under 14 wide a bar is 6 high, so it never reads as a ring. */
const high = (from: number, to: number) => (to - from < 14 ? LOW : BAR);

/** A planned length. */
function outline(from: number, to: number, y: number, width = OUTLINE, line: 'ink' | 'planned' = 'ink'): Shape {
  const h = high(from, to);
  return { d: box(from + width / 2, y - h / 2 + width / 2, Math.max(to - from - width, 1), h - width, (h - width) / 2), line, width };
}

const solid = (from: number, to: number, y: number): Shape => spanBar(from, to, y, { height: high(from, to) });

/** Days past the date, from the end of what was planned to today. A sliver would read as a mark of its own. */
function pastDays(from: number, to: number, y: number): Shape[] {
  return to - from < 2 ? [] : [spanBar(from, to, y, { tone: 'late', height: BAR })];
}

/** The dots from a place that has been left. */
const trace = (from: number, to: number, y: number): Shape[] => (to - from > 3 ? [{ d: across(from, to, y), line: 'planned', width: OUTLINE, dash: '1.5 3' }] : []);

/** A date that only the plan gives it: lower than the contract's, and grey. */
const ownDay = (x: number, y: number, reach: number): Shape => ({ ...contractDay(x, y, reach - 3), line: 'control' });

/** Room between a milestone's middle and what stands next to it, so that each can be read. */
const BESIDE = 9;

/**
 * One row's marks at the height `y`. The rows of the desktop and the lanes of a phone are both drawn by it, so a piece of
 * work looks the same on either.
 */
export function ganttMarks(work: GanttWork, scale: DayScale, y: number, { reading, today, path = false, reach = 9, baseline = false }: GanttLook): GanttMarks {
  const half = scale.per / 2;
  const middle = (day: number) => scale.at(day) + half;
  const end = (day: number) => scale.at(day) + scale.per;
  const now = scale.at(today);
  const planned = [scale.at(work.from), end(work.to)] as const;
  const next = reading === 'today' && !work.done && !work.delivered ? work.now : null;
  const [from, to] = next ? ([scale.at(next[0]), end(next[1])] as const) : planned;
  const heavy = path && work.critical ? HEAVY : OUTLINE;
  const under: Shape[] = [];
  const over: Shape[] = [];
  const reached = [from, to];
  /** The middles of the days it is owed on, once they are drawn. */
  const owing: number[] = [];
  const base = baseline && work.baseline && work.kind !== 'phase' ? work.baseline : null;
  if (base) {
    const [a, b] = work.kind === 'milestone' ? [middle(base[0]) - 4, middle(base[0]) + 4] : [scale.at(base[0]), end(base[1])];
    under.push({ d: across(a, b, y + 10), line: 'planned', width: 2 });
  }
  const give = (ends: Omit<GanttEnds, 'y'>, grip: readonly [number, number]): GanttMarks => {
    const last = Math.max(...reached);
    const next = Math.min(...owing.filter((x) => x > last));
    return { under, over, from: Math.min(...reached, ...owing.map((x) => x - 1)), to: Math.max(last, ...owing.map((x) => x + 1)), clear: Number.isFinite(next) ? [last, next - 1] : null, ends: { ...ends, y }, grip };
  };

  if (work.kind === 'phase') {
    const [a, b] = work.done ? [scale.at(work.began ?? work.from), end(work.ended ?? work.to)] : [from, to];
    if (next) under.push(...trace(planned[0], from, y));
    over.push({ d: `M${Math.round((a + 1) * 100) / 100} ${y + 5}V${y}H${Math.round((b - 1) * 100) / 100}V${y + 5}`, line: work.done ? 'ink' : 'planned', width: 2 });
    reached.splice(0, 2, next ? Math.min(planned[0], a) : a, b);
    return give({ from: a, to: b, stone: false }, [a, b]);
  }

  if (work.kind === 'milestone') {
    const plannedAt = middle(work.to);
    const given = work.done ? null : (work.delivered ?? null);
    const x = middle(given ?? (work.done ? (work.ended ?? work.to) : next ? next[1] : work.to));
    reached.splice(0, 2, x - 7, x + 7);
    if (work.done && work.ended !== null && work.ended !== work.to) {
      over.push({ d: diamond('promised', plannedAt, y, { r: 5 })[0]!.d, line: 'planned', width: BEHIND });
      reached.push(plannedAt - 6, plannedAt + 6);
    }
    if (next && Math.abs(x - plannedAt) > 1) {
      under.push(...trace(plannedAt + 7, x - BESIDE, y));
      over.push(...diamond('left', plannedAt, y, { r: 5 }));
      reached.push(plannedAt - 6);
    }
    const due = work.dues[0] ?? (work.late ? work.own : null);
    if (due !== null && due !== undefined && !work.done && reading === 'plan' && work.late && now - middle(due) > 2) {
      over.push({ d: across(middle(due), now, y), line: 'late', width: 4 });
      reached.push(now);
    }
    for (const day of work.dues) {
      over.push(contractDay(middle(day), y, reach));
      owing.push(middle(day));
    }
    if (work.own !== null && !work.done) {
      over.push(ownDay(middle(work.own), y, reach));
      owing.push(middle(work.own));
    }
    const owed = work.dues[0] ?? work.own;
    const past = next !== null && (work.late || (owed !== null && next[1] > owed));
    over.push(...diamond(work.done ? 'met' : next ? 'forecast' : 'promised', x, y, { r: 6, tone: past ? 'late' : 'ink' }));
    return give({ from: x - 7, to: x + 7, stone: true }, [x - 7, x + 7]);
  }

  if (work.done) {
    const a = scale.at(work.began ?? work.from);
    const b = Math.max(end(work.ended ?? work.to), a + 1);
    if ((work.began ?? work.from) !== work.from || (work.ended ?? work.to) !== work.to) over.push(outline(planned[0], planned[1], y, BEHIND, 'planned'));
    over.push(solid(a, b, y));
    reached.push(a, b);
    return give({ from: a, to: b, stone: false }, planned);
  }

  if (work.share > 0) {
    const a = scale.at(work.began ?? work.from);
    const b = Math.max(a + ((planned[1] - planned[0]) * work.share) / 100, a + 2);
    reached.push(a);
    if (next) {
      over.push(solid(a, Math.min(b, now), y));
      under.push(...trace(Math.min(b, now) + 3, now - 1, y));
      over.push(outline(Math.max(now, from), to, y, heavy));
    } else {
      over.push(outline(planned[0], planned[1], y, path && work.critical ? HEAVY : BEHIND, path && work.critical ? 'ink' : 'planned'), solid(a, b, y));
      reached.push(b);
      if (work.late) {
        const lost = pastDays(Math.max(planned[1], b) + 1.5, now - 1, y);
        over.push(...lost);
        if (lost.length) reached.push(now);
      }
    }
  } else {
    if (next) {
      under.push(...trace(planned[0], from - 2, y));
      reached.push(planned[0]);
    }
    over.push(outline(from, to, y, heavy));
    if (reading === 'plan' && work.late) {
      const lost = pastDays(planned[1] + 1.5, now - 1, y);
      over.push(...lost);
      if (lost.length) reached.push(now);
    }
  }
  // The contract's date stands taller than one the row owes only to its plan.
  for (const day of work.dues) {
    over.push(contractDay(middle(day), y, reach));
    owing.push(middle(day));
  }
  if (work.own !== null) {
    over.push(ownDay(middle(work.own), y, reach));
    owing.push(middle(work.own));
  }
  return give({ from: next ? from : planned[0], to, stone: false }, next ? [work.share > 0 ? Math.max(now, from) : from, to] : planned);
}

export type GanttLink = 'FS' | 'SS' | 'FF' | 'SF';

const door = (ends: GanttEnds, atEnd: boolean) => (ends.stone ? ends.from + 7 : atEnd ? Math.max(ends.to - 6, (ends.from + ends.to) / 2) : Math.min(ends.from + 6, (ends.from + ends.to) / 2));
const landing = (ends: GanttEnds, way: 1 | -1) => ends.y - way * (ends.stone ? 10 : 8);

/**
 * What waits for what. The line leaves the first bar's end from below, runs between two rows and comes down on the
 * second, so it never runs through a word and never doubles back over a bar.
 */
export function ganttLink(a: GanttEnds, b: GanttEnds, type: GanttLink, row: number, { line, width }: { line: 'ink' | 'planned' | 'late'; width: number }): Shape[] {
  const way = b.y > a.y ? 1 : -1;
  const from = door(a, type[0] === 'F');
  const to = door(b, type[1] === 'F');
  const land = landing(b, way);
  const n = (v: number) => Math.round(v * 10) / 10;
  const turn = Math.abs(from - to) < 1 ? '' : `V${n(b.y - way * (row / 2))}H${n(to)}`;
  return [
    { d: `M${n(from)} ${n(a.y + way * (a.stone ? 8 : 6))}${turn}V${n(land)}`, line, width },
    { d: `M${n(to - 3.5)} ${n(land - way * 4)}L${n(to)} ${n(land)}L${n(to + 3.5)} ${n(land - way * 4)}`, line, width, round: true },
  ];
}

/** How far a tie hangs straight before it bends. */
const HANGS = 26;

/** A link while one of its bars is in the hand: a cord that hangs from the first bar and comes down on the second, in a box of its own. */
export function ganttTie(a: GanttEnds, b: GanttEnds, type: GanttLink): { x: number; y: number; width: number; height: number; d: string } {
  const way = b.y > a.y ? 1 : -1;
  const [from, to] = [door(a, type[0] === 'F'), door(b, type[1] === 'F')];
  const [out, land] = [a.y + way * (a.stone ? 8 : 6), landing(b, way)];
  const bend = Math.min(HANGS, Math.abs(land - out) / 2);
  const [x, y] = [Math.floor(Math.min(from, to)) - 1, Math.floor(Math.min(out, land)) - 1];
  const at = (across: number, down: number) => `${Math.round((across - x) * 10) / 10} ${Math.round((down - y) * 10) / 10}`;
  return {
    x,
    y,
    width: Math.ceil(Math.max(from, to)) + 1 - x,
    height: Math.ceil(Math.max(out, land)) + 1 - y,
    d: `M${at(from, out)}C${at(from, out + way * bend)} ${at(to, land - way * bend)} ${at(to, land)}`,
  };
}

/** Where some words stand at the marks: `x` is their edge at `from`'s side. */
export interface GanttWords {
  /** Which of the sayings. */
  say: number;
  x: number;
  width: number;
  /** They start at `x`, or they end there. */
  at: 'start' | 'end';
  /** They take two lines. */
  two: boolean;
  /** They had no room beside a line, so they stand on it, on a ground of their own. */
  crosses: boolean;
}

export interface GanttSay {
  /** How wide it is on one line. */
  width: number;
  /** The least width it can stand in on two lines. */
  narrow: number;
  /** It says how the row stands, so it is never left out for want of room. */
  state: boolean;
}

/** Between the marks and their words, and between the words and a line they keep clear of. */
const AIR = 9;
const CLEAR = 6;

/**
 * Finds a place for what a row says, from its whole to its least (`says`): after its marks, else before them, else between the
 * piece and the day it is owed on, never over one of the lines `keep` or past the drawing's edge. A row with room for two lines uses them before it says less. How a
 * row stands is always said: at worst its words cross a line, on a ground of their own.
 */
export function ganttWords(says: readonly GanttSay[], marks: Pick<GanttMarks, 'from' | 'to' | 'clear'>, { width, keep, tall }: { width: number; keep: readonly number[]; tall: boolean }): GanttWords | null {
  const after = marks.to + AIR;
  const before = marks.from - AIR;
  const free = (a: number, b: number) => a >= 0 && b <= width && !keep.some((x) => a - CLEAR < x && b + CLEAR - 1 > x);
  const between = (marks.clear?.[0] ?? 0) + AIR;
  const place = (w: number): Pick<GanttWords, 'x' | 'at'> | null => {
    if (free(after, after + w)) return { x: after, at: 'start' };
    if (free(before - w, before)) return { x: before, at: 'end' };
    return marks.clear && between + w + AIR <= marks.clear[1] && free(between, between + w) ? { x: between, at: 'start' } : null;
  };
  for (const [say, { width: whole, narrow, state }] of says.entries()) {
    const one = place(whole);
    if (one) return { say, width: whole, two: false, crosses: false, ...one };
    if (!tall || !state || narrow >= whole) continue;
    const wide = Math.min(whole, Math.max(narrow, whole * 0.58));
    for (const w of [wide, narrow]) {
      const pair = place(w);
      if (pair) return { say, width: w, two: true, crosses: false, ...pair };
    }
  }
  const last = says.findLastIndex((s) => s.state);
  if (last < 0) return null;
  const { width: whole } = says[last]!;
  const there = { say: last, width: whole, two: false, crosses: true };
  return after + whole <= width ? { ...there, x: after, at: 'start' } : { ...there, x: Math.max(before, whole), at: 'end' };
}

export interface GanttAxis {
  /** Lines down the drawing: a month's whole, a week's fainter. */
  lines: { x: number; faint: boolean }[];
  /** What the axis names, and where: a month by its first day, with its year where `yearsSaid` has it, or in weeks a Sunday. */
  names: { x: number; day: number; room: number; year: boolean }[];
}

/** The month a day stands in, and the days that start a week. The drawing's first month is named too, where it has room. */
export function ganttAxis(scale: DayScale, from: number, to: number, weeks: boolean, nameWidth: (day: number, year: boolean) => number): GanttAxis {
  const months = monthStarts(from, to - 1);
  const starts = [from, ...months];
  const lines = months.map((day) => ({ x: scale.at(day), faint: false }));
  if (!weeks) {
    const at = (i: number) => scale.at(starts[i]!) + (i ? 5 : 0);
    const month = 30 * scale.per;
    // Every month, or every second or third, always evenly. The first and the last may be cut short by the drawing's edge.
    const every = (n: number) => {
      const kept = starts.map((day, i) => ({ day, i })).filter(({ i }) => i === 0 || (i - 1) % n === 0);
      const years = yearsSaid(kept.map(({ day }) => day));
      return kept.map((one, j) => ({ ...one, year: years[j]! }));
    };
    const shown = every([1, 2, 3, 6].find((n) => every(n).every(({ day, i, year }) => i === 0 || nameWidth(day, year) + 8 <= n * month)) ?? 12);
    return {
      lines,
      names: shown
        .map(({ day, i, year }, j) => ({ x: at(i), day, year, room: scale.at(shown[j + 1]?.day ?? to) - at(i) }))
        .filter(({ day, room, year }) => nameWidth(day, year) + 3 <= room),
    };
  }
  // 4 January 1970, day 3, was a Sunday.
  const first = from + ((3 - (from % 7) + 7) % 7);
  const sundays = Array.from({ length: Math.max(0, Math.ceil((to - first) / 7)) }, (_, i) => first + i * 7);
  const each = 7 * scale.per;
  const step = Math.max(1, Math.ceil((Math.max(...sundays.slice(0, 8).map((day) => nameWidth(day, false)), 0) + 8) / each));
  return {
    lines: [...sundays.map((day) => ({ x: scale.at(day), faint: true })), ...lines],
    names: sundays.filter((_, i) => i % step === 0).map((day) => ({ x: scale.at(day) + 5, day, year: false, room: each * step - 8 })),
  };
}

/** Whether a day is in its month's first week, where an axis of weeks names the month beside the day. */
export const opensMonth = (day: number): boolean => Number(isoOfDay(day).slice(8)) <= 7;

/** Days before the first mark and after the last, so that the words at a bar's end have room. */
export function ganttRange(days: readonly number[], today: number): readonly [from: number, to: number] {
  const from = Math.min(today, ...days);
  const to = Math.max(today, ...days) + 1;
  const span = to - from;
  return [from - 7, to + Math.max(14, Math.round(span * 0.12))];
}

/** The days a row's marks take, the last not included, and how wide what it must say is at the least. */
export interface GanttTold {
  from: number;
  to: number;
  width: number;
}

/** Half a milestone. */
const STONE = 7;

/**
 * The day the drawing ends, later than `to` where a row needs it. One whose marks begin at the drawing's start has no room
 * for its words before them, so it has it after them, and its words never lie over its own marks. `per` is the least a day is
 * wide; nothing where all of the days are drawn in `room`.
 */
export function ganttUntil([from, to]: readonly [from: number, to: number], told: readonly GanttTold[], room: number, per = 0): number {
  return told.reduce((until, { from: a, to: b, width }) => {
    const need = Math.min(width + AIR + STONE, room / 3);
    const day = Math.max(room / (until - from), per);
    if ((a - from) * day >= need || (until - b) * day >= need) return until;
    const drawn = from + ((b - from) * room) / (room - need);
    return Math.max(until, Math.ceil(per ? Math.min(drawn, b + need / per) : drawn));
  }, to);
}
