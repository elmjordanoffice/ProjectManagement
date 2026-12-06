import { ScheduleInputError } from './errors';

/** Sunday to Thursday, the Saudi working week. Weekdays count from 0 = Sunday. */
export const SAUDI_WEEK: readonly number[] = [0, 1, 2, 3, 4];
/** Monday to Friday. */
export const WESTERN_WEEK: readonly number[] = [1, 2, 3, 4, 5];

export interface CalendarOptions {
  /** Working weekdays, 0 = Sunday … 6 = Saturday. */
  workingWeekdays: readonly number[];
  /** Non-working dates (YYYY-MM-DD). One that falls on a weekend changes nothing. */
  holidays?: readonly string[];
}

/** Working-day arithmetic over calendar dates (YYYY-MM-DD). */
export interface Calendar {
  readonly workingWeekdays: readonly number[];
  /** The holidays given, sorted, without repeats. */
  readonly holidays: readonly string[];
  isWorkday(date: string): boolean;
  /**
   * The date's working-day index: consecutive working days differ by 1, and a non-working date
   * takes the index of the next working day.
   */
  index(date: string): number;
  /** The working day with this index. */
  dateAt(index: number): string;
  /** The working day n working days after (or, for negative n, before) the date. A non-working date counts from the next working day. */
  addWorkdays(date: string, n: number): string;
  /** Working days from a up to, not including, b; negative when b is before a. */
  workdaysBetween(a: string, b: string): number;
  /** The first working day after the date. */
  nextWorkday(date: string): string;
  /** The last working day before the date. */
  previousWorkday(date: string): string;
}

const DAY_MS = 86_400_000;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970-01-01 for a YYYY-MM-DD date; throws on anything else. */
export function dayNumber(date: string): number {
  const match = typeof date === 'string' ? DATE.exec(date) : null;
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const time = Date.UTC(year, month - 1, day);
    const back = new Date(time);
    // Date.UTC rolls 2027-02-30 over into March, so a round trip catches impossible dates.
    if (back.getUTCFullYear() === year && back.getUTCMonth() === month - 1 && back.getUTCDate() === day) {
      return time / DAY_MS;
    }
  }
  throw new ScheduleInputError('invalid_date', String(date), `Not a calendar date (YYYY-MM-DD): ${String(date)}`);
}

export function assertDate(date: string): void {
  dayNumber(date);
}

function dateOf(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** How many items of an ascending array are below the value. */
function countBelow(sorted: readonly number[], value: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid]! < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function assertWhole(n: number, what: string): void {
  if (!Number.isInteger(n)) throw new ScheduleInputError('invalid_number', String(n), `${what} must be a whole number`);
}

/**
 * A working calendar. Lookups use week arithmetic plus a binary search over the holidays, so
 * jumping years ahead costs the same as jumping a day.
 */
export function createCalendar(options: CalendarOptions): Calendar {
  const weekdays = [...new Set(options.workingWeekdays)].sort((a, b) => a - b);
  for (const w of weekdays) {
    if (!Number.isInteger(w) || w < 0 || w > 6) {
      throw new ScheduleInputError('invalid_weekday', String(w), `Weekdays run from 0 (Sunday) to 6 (Saturday), not ${w}`);
    }
  }
  if (weekdays.length === 0) {
    throw new ScheduleInputError('no_working_days', '', 'A calendar needs at least one working weekday');
  }
  const perWeek = weekdays.length;
  const working = Array.from({ length: 7 }, (_, d) => weekdays.includes(d));
  // How many working weekdays come before each weekday within its week.
  const before = Array.from({ length: 7 }, (_, d) => weekdays.filter((w) => w < d).length);

  // Day 0 (1970-01-01) was a Thursday; shifting by 4 makes every week run Sunday to Saturday.
  const weekday = (day: number) => (((day + 4) % 7) + 7) % 7;
  const weeklyIndex = (day: number) => {
    const shifted = day + 4;
    const week = Math.floor(shifted / 7);
    return week * perWeek + before[shifted - week * 7]!;
  };

  const holidays = [...new Set((options.holidays ?? []).map(dayNumber))].sort((a, b) => a - b);
  const closed = holidays.filter((day) => working[weekday(day)]);
  // Where each closed day sits in the plain weekly count: strictly increasing, like the days.
  const closedWeekly = closed.map(weeklyIndex);

  const indexOfDay = (day: number) => weeklyIndex(day) - countBelow(closed, day);
  const dayAt = (index: number) => {
    // The closed days before the answer are exactly those whose weekly position minus their
    // rank is at most the index; that quantity never decreases, so binary search finds them.
    let lo = 0;
    let hi = closedWeekly.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (closedWeekly[mid]! - mid <= index) lo = mid + 1;
      else hi = mid;
    }
    const weekly = index + lo;
    const week = Math.floor(weekly / perWeek);
    return week * 7 + weekdays[weekly - week * perWeek]! - 4;
  };
  const isClosed = (day: number) => closed[countBelow(closed, day)] === day;

  return {
    workingWeekdays: weekdays,
    holidays: holidays.map(dateOf),
    isWorkday: (date) => {
      const day = dayNumber(date);
      return working[weekday(day)]! && !isClosed(day);
    },
    index: (date) => indexOfDay(dayNumber(date)),
    dateAt: (index) => {
      assertWhole(index, 'A working-day index');
      return dateOf(dayAt(index));
    },
    addWorkdays: (date, n) => {
      assertWhole(n, 'A working-day offset');
      return dateOf(dayAt(indexOfDay(dayNumber(date)) + n));
    },
    workdaysBetween: (a, b) => indexOfDay(dayNumber(b)) - indexOfDay(dayNumber(a)),
    nextWorkday: (date) => dateOf(dayAt(indexOfDay(dayNumber(date) + 1))),
    previousWorkday: (date) => dateOf(dayAt(indexOfDay(dayNumber(date)) - 1)),
  };
}
