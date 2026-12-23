/**
 * The milestone track (docs/design-system.md section 14.4, the timeline's milestones): done
 * milestones, the one now, those upcoming and the contract date on one time axis, with today
 * marked. Labels take up to four rows so none overlaps another; time runs right to left in Arabic.
 */
import { clamp, labelRoom, round } from './geometry';
import { MARK, type Dir } from './sizes';
import { dayNumber, isoOfDay, monthStarts } from './time';

export type MilestoneState = 'done' | 'now' | 'upcoming';

export interface MilestoneInput {
  id: string;
  /** ISO date. */
  date: string;
  done: boolean;
  /** Past its date or its deadline: a red diamond with the word "Late". */
  late?: boolean;
  /** The key date, named at every size. */
  key?: boolean;
  /** How wide its label is. */
  labelWidth: number;
}

/**
 * How a label's words sit in its box, physically: centred on their mark, or held to the edge of the
 * visual they were pushed against, so they stay as close to their mark as the width allows.
 */
export type LabelAlign = 'left' | 'center' | 'right';

export interface PlacedLabel {
  /** Physical start of the label's box. */
  x: number;
  width: number;
  row: number;
  align: LabelAlign;
}

export interface MilestoneMark {
  id: string;
  date: string;
  x: number;
  state: MilestoneState;
  late: boolean;
  key: boolean;
  /** Null when no row has room; the mark then carries its date in the list beneath. */
  label: PlacedLabel | null;
}

export interface MilestoneTrackLayout {
  width: number;
  dir: Dir;
  /** The axis: its first and last day, and the inset that keeps a diamond at either end whole. */
  from: number;
  to: number;
  inset: number;
  marks: MilestoneMark[];
  today: { x: number; label: PlacedLabel | null } | null;
  contract: { x: number; label: PlacedLabel | null } | null;
  /** Rows of milestone labels beneath the marks, and of "Today" and contract labels above them. */
  rows: number;
  topRows: number;
  /** Month starts, thinned so their labels never crowd, each with its name's box where it fits. */
  ticks: MonthTick[];
}

/** The milestones' states: done ones, the earliest still open (now), and the rest. */
export function milestoneStates<T extends { date: string; done: boolean }>(milestones: readonly T[]): MilestoneState[] {
  const open = milestones
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => !m.done)
    .sort((a, b) => dayNumber(a.m.date) - dayNumber(b.m.date) || a.i - b.i)[0];
  return milestones.map((m, i) => (m.done ? 'done' : i === open?.i ? 'now' : 'upcoming'));
}

/**
 * Places labels, in the order given (most important first), each centred on its mark and kept
 * inside the width, in the first row where it overlaps nothing. A label with no room gets null. A
 * label pushed against either edge of the width is held to that edge, so its words sit as near
 * their mark as they can.
 */
export function packLabels(
  items: readonly { id: string; center: number; width: number }[],
  width: number,
  maxRows: number,
  gap: number = MARK.labelLine,
): Map<string, PlacedLabel | null> {
  const rows: { start: number; end: number }[][] = [];
  const out = new Map<string, PlacedLabel | null>();
  for (const item of items) {
    const w = Math.min(item.width, width);
    const centred = item.center - w / 2;
    const x = clamp(centred, 0, Math.max(0, width - w));
    const align: LabelAlign = x > centred + 0.5 ? 'left' : x < centred - 0.5 ? 'right' : 'center';
    let placed: PlacedLabel | null = null;
    for (let row = 0; row < maxRows; row++) {
      const taken = (rows[row] ??= []);
      if (taken.every((s) => x + w + gap <= s.start || x >= s.end + gap)) {
        taken.push({ start: x, end: x + w });
        placed = { x: round(x), width: w, row, align };
        break;
      }
    }
    out.set(item.id, placed);
  }
  return out;
}

/** A milestone's name up to this wide stays on one line across the track; a longer one wraps onto two. */
export const LABEL_WRAP = 120;

/**
 * The room a milestone's label takes across the track, and how many lines its name takes there: a
 * short name keeps its own width on one line, a longer one wraps onto two lines about half as wide, so
 * the full name shows and neighbouring labels keep their room. The room allows for the width estimate
 * falling short of the drawn text, for the name and for the date under it, which never wraps.
 */
export function milestoneLabelRoom(nameWidth: number, dateWidth: number): { width: number; lines: 1 | 2 } {
  const needed = labelRoom(nameWidth);
  const date = labelRoom(dateWidth);
  if (needed <= Math.max(LABEL_WRAP, date)) return { width: Math.max(date, needed), lines: 1 };
  return { width: Math.max(date, LABEL_WRAP, Math.ceil(needed / 2) + MARK.labelGap), lines: 2 };
}

/** Where a date falls on a track's axis; a date outside it sits at the nearer end. */
export function trackX(layout: Pick<MilestoneTrackLayout, 'width' | 'dir' | 'from' | 'to' | 'inset'>, iso: string): number {
  const { width, dir, from, to, inset } = layout;
  const span = Math.max(0, width - 2 * inset);
  const day = clamp(dayNumber(iso), from, to);
  const along = to === from ? span / 2 : ((day - from) / (to - from)) * span;
  return round(dir === 'rtl' ? width - inset - along : inset + along);
}

/**
 * Month gridlines no closer than `minGap`: every month, else every second, third, sixth or twelfth.
 * With `january`, the months kept are counted from January, so each January is one of them and its
 * year can be named there.
 */
export function monthTicks(from: number, to: number, scale: (day: number) => number, minGap: number, january = false): number[] {
  const starts = monthStarts(from, to);
  const perMonth = Math.abs(scale(from + 30.44) - scale(from));
  const step = [1, 2, 3, 6, 12].find((s) => perMonth * s >= minGap) ?? 12;
  if (january) return starts.filter((day) => new Date(day * 86_400_000).getUTCMonth() % step === 0);
  return starts.filter((_, i) => i % step === 0);
}

/** A month's gridline, and its name's box beside it; null where the name would not fit inside the width. */
export interface MonthTick {
  day: number;
  x: number;
  label: { x: number; width: number } | null;
  /** Whether its name carries its year: each January and the ends, on an axis that runs past a year. */
  year?: boolean;
}

/**
 * Month gridlines with their names, each name on the side time runs toward. Gridlines are thinned so
 * the widest name shown fits between two of them, so a name is never cut short: where the months
 * would crowd, every second, third, sixth or twelfth is named instead. `monthWidth` is how wide a
 * month's name is, with its year or without.
 *
 * With `years`, an axis that runs past a year counts its months from January and names the year at
 * each January and at both ends, so no month reads twice (docs/design-system.md section 14.5); the
 * gridlines are thinned for the names with their years.
 */
export function monthGridlines({
  from,
  to,
  scale,
  width,
  dir,
  minGap = 56,
  monthWidth,
  years = false,
}: {
  from: number;
  to: number;
  scale: (day: number) => number;
  width: number;
  dir: Dir;
  minGap?: number;
  monthWidth?: (day: number, withYear: boolean) => number;
  years?: boolean;
}): MonthTick[] {
  const yearOf = (day: number) => new Date(day * 86_400_000).getUTCFullYear();
  const crosses = years && yearOf(from) !== yearOf(to);
  const room = (day: number, withYear: boolean) => (monthWidth ? labelRoom(monthWidth(day, withYear)) : 0);
  const place = (day: number, withYear: boolean) => {
    const x = scale(day);
    const w = room(day, withYear);
    const start = dir === 'rtl' ? x - MARK.labelGap - w : x + MARK.labelGap;
    return start >= 0 && start + w <= width ? { x: round(start), width: w } : null;
  };
  // Thinned for the names as they will read: with their years at each January and near the ends, without elsewhere, so a
  // narrow axis keeps a gridline every six months rather than one a year.
  const gapFor = (days: number[]) => {
    const nearEnd = new Set([...days.slice(0, 2), ...days.slice(-2)]);
    // A name needs its own room and a line's gap before the next gridline: tighter than the even axis's two, so a phone's axis keeps its half-years.
    return Math.max(minGap, ...days.map((day) => room(day, crosses && (nearEnd.has(day) || new Date(day * 86_400_000).getUTCMonth() === 0)) + MARK.labelLine));
  };
  const perMonth = Math.abs(scale(from + 30.44) - scale(from));
  const steps = [1, 2, 3, 6, 12].map((step) => ({ step, days: monthTicks(from, to, scale, perMonth * step, crosses) }));
  const days = crosses
    ? (steps.find((s) => perMonth * s.step >= gapFor(s.days)) ?? steps.at(-1)!).days
    : monthTicks(from, to, scale, Math.max(minGap, Math.max(0, ...monthStarts(from, to).map((day) => room(day, false))) + MARK.labelLine * 2));
  if (!monthWidth) return days.map((day) => ({ day, x: scale(day), label: null }));
  if (!crosses) return days.map((day) => ({ day, x: scale(day), label: place(day, false) }));
  // The ends are the first and last names that fit; each carries its year, as each January does.
  const fits = days.filter((day) => place(day, true) !== null);
  const ends = new Set([fits[0], fits.at(-1)]);
  return days.map((day) => {
    const year = ends.has(day) || new Date(day * 86_400_000).getUTCMonth() === 0;
    return { day, x: scale(day), label: place(day, year), year };
  });
}

export function layoutMilestoneTrack({
  milestones,
  today,
  contractDate,
  width,
  dir = 'ltr',
  maxRows = 4,
  todayLabelWidth = 0,
  contractLabelWidth = 0,
  minTickGap = 56,
  monthWidth,
}: {
  milestones: readonly MilestoneInput[];
  today?: string | null;
  contractDate?: string | null;
  width: number;
  dir?: Dir;
  maxRows?: number;
  todayLabelWidth?: number;
  contractLabelWidth?: number;
  minTickGap?: number;
  /** How wide a month's name is, to place it beside its gridline. */
  monthWidth?: (day: number) => number;
}): MilestoneTrackLayout {
  const days = [...milestones.map((m) => dayNumber(m.date)), ...(today ? [dayNumber(today)] : []), ...(contractDate ? [dayNumber(contractDate)] : [])];
  const inset = MARK.diamond;
  if (days.length === 0) return { width, dir, from: 0, to: 0, inset, marks: [], today: null, contract: null, rows: 0, topRows: 0, ticks: [] };
  const axis = { width, dir, from: Math.min(...days), to: Math.max(...days), inset };
  const { from, to } = axis;
  const scale = (day: number) => trackX(axis, isoOfDay(day));
  const states = milestoneStates(milestones);
  const marks = milestones.map((m, i) => ({ m, x: scale(dayNumber(m.date)), state: states[i]! }));
  // The key date first, then late ones, whose red needs its word beside it, then the one now, then
  // the nearest upcoming, then the most recent done.
  const rank = (m: MilestoneInput, state: MilestoneState) => (m.key ? 0 : m.late && state !== 'done' ? 1 : state === 'now' ? 2 : state === 'upcoming' ? 3 : 4);
  const priority = marks
    .map((mk, i) => ({ ...mk, i }))
    .sort((a, b) => {
      const r = rank(a.m, a.state) - rank(b.m, b.state);
      if (r !== 0) return r;
      const da = dayNumber(a.m.date);
      const db = dayNumber(b.m.date);
      return (a.state === 'done' ? db - da : da - db) || a.i - b.i;
    });
  const placed = packLabels(
    priority.map((p) => ({ id: p.m.id, center: p.x, width: p.m.labelWidth })),
    width,
    maxRows,
  );
  const top = packLabels(
    [
      ...(today ? [{ id: 'today', center: scale(dayNumber(today)), width: todayLabelWidth }] : []),
      ...(contractDate ? [{ id: 'contract', center: scale(dayNumber(contractDate)), width: contractLabelWidth }] : []),
    ],
    width,
    2,
  );
  const usedRows = [...placed.values()].reduce((n, l) => (l ? Math.max(n, l.row + 1) : n), 0);
  const usedTop = [...top.values()].reduce((n, l) => (l ? Math.max(n, l.row + 1) : n), 0);
  return {
    ...axis,
    marks: marks.map(({ m, x, state }) => ({ id: m.id, date: m.date, x, state, late: m.late ?? false, key: m.key ?? false, label: placed.get(m.id) ?? null })),
    today: today ? { x: scale(dayNumber(today)), label: top.get('today') ?? null } : null,
    contract: contractDate ? { x: scale(dayNumber(contractDate)), label: top.get('contract') ?? null } : null,
    rows: usedRows,
    topRows: usedTop,
    ticks: monthGridlines({ from, to, scale, width, dir, minGap: minTickGap, monthWidth }),
  };
}

export type MilestoneRow =
  | { kind: 'milestone'; id: string; date: string; state: MilestoneState; late: boolean; key: boolean; y: number }
  | { kind: 'contract'; date: string; y: number };

/**
 * The phone drawing: time running down, one row per milestone, a contract-date row after the key
 * date (or at its own date when there is no key date), and today as a line between rows.
 */
export function layoutMilestoneList({
  milestones,
  today,
  contractDate,
  rowHeight,
}: {
  milestones: readonly Omit<MilestoneInput, 'labelWidth'>[];
  today?: string | null;
  contractDate?: string | null;
  rowHeight: number;
}): { rows: MilestoneRow[]; todayY: number | null; height: number } {
  const states = milestoneStates(milestones);
  const sorted = milestones
    .map((m, i) => ({ m, i, state: states[i]! }))
    .sort((a, b) => dayNumber(a.m.date) - dayNumber(b.m.date) || a.i - b.i);
  type Row = { kind: 'milestone'; m: Omit<MilestoneInput, 'labelWidth'>; state: MilestoneState } | { kind: 'contract'; date: string };
  const rows: Row[] = sorted.map(({ m, state }) => ({ kind: 'milestone', m, state }));
  if (contractDate) {
    const keyAt = rows.findIndex((r) => r.kind === 'milestone' && r.m.key);
    const byDate = rows.findIndex((r) => r.kind === 'milestone' && dayNumber(r.m.date) > dayNumber(contractDate));
    const at = keyAt >= 0 ? keyAt + 1 : byDate >= 0 ? byDate : rows.length;
    rows.splice(at, 0, { kind: 'contract', date: contractDate });
  }
  const placed: MilestoneRow[] = rows.map((r, i) =>
    r.kind === 'contract'
      ? { kind: 'contract', date: r.date, y: i * rowHeight }
      : { kind: 'milestone', id: r.m.id, date: r.m.date, state: r.state, late: r.m.late ?? false, key: r.m.key ?? false, y: i * rowHeight },
  );
  let todayY: number | null = null;
  if (today) {
    const t = dayNumber(today);
    const after = placed.findIndex((r) => dayNumber(r.date) > t);
    todayY = (after < 0 ? placed.length : after) * rowHeight;
  }
  return { rows: placed, todayY, height: placed.length * rowHeight };
}
