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
/** 0000-03-01 and 1970-01-01, in days between them: the year is counted from March, so a leap day ends it. */
const TO_1970 = 719_468;
const FOUR_CENTURIES = 146_097;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isLeap = (year: number) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

/** The number the text's digits write, from one place up to another. */
function numberIn(text: string, from: number, to: number): number {
  let n = 0;
  for (let i = from; i < to; i++) n = n * 10 + text.charCodeAt(i) - 48;
  return n;
}

/**
 * Days since 1970-01-01 for a YYYY-MM-DD date; throws on anything else. The engine asks it several times
 * for every task of a plan, so both ways are plain arithmetic, with no Date made on the way.
 */
export function dayNumber(date: string): number {
  if (typeof date === 'string' && DATE.test(date)) {
    const year = numberIn(date, 0, 4);
    const month = numberIn(date, 5, 7);
    const day = numberIn(date, 8, 10);
    // The years before 100 are a year mistyped, never a plan's.
    if (year >= 100 && month >= 1 && month <= 12 && day >= 1 && day <= MONTH_DAYS[month - 1]! + (month === 2 && isLeap(year) ? 1 : 0)) {
      const y = month <= 2 ? year - 1 : year;
      const century = Math.floor(y / 400);
      const inCentury = y - century * 400;
      const inYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
      return century * FOUR_CENTURIES + inCentury * 365 + Math.floor(inCentury / 4) - Math.floor(inCentury / 100) + inYear - TO_1970;
    }
  }
  throw new ScheduleInputError('invalid_date', String(date), `Not a calendar date (YYYY-MM-DD): ${String(date)}`);
}

export function assertDate(date: string): void {
  dayNumber(date);
}

const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);

function dateOf(day: number): string {
  const z = day + TO_1970;
  const century = Math.floor(z / FOUR_CENTURIES);
  const inCentury = z - century * FOUR_CENTURIES;
  const y = Math.floor((inCentury - Math.floor(inCentury / 1460) + Math.floor(inCentury / 36_524) - Math.floor(inCentury / 146_096)) / 365);
  const inYear = inCentury - (365 * y + Math.floor(y / 4) - Math.floor(y / 100));
  const fromMarch = Math.floor((5 * inYear + 2) / 153);
  const month = fromMarch < 10 ? fromMarch + 3 : fromMarch - 9;
  const year = y + century * 400 + (month <= 2 ? 1 : 0);
  // Outside four digits a date is written as Date writes it.
  if (!(year >= 1000 && year <= 9999)) return new Date(day * DAY_MS).toISOString().slice(0, 10);
  return `${year}-${two(month)}-${two(inYear - Math.floor((153 * fromMarch + 2) / 5) + 1)}`;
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

  // One run of a plan asks for the same few hundred days many times over, so each is worked out once.
  const indexes = new Map<string, number>();
  const dates = new Map<number, string>();
  const indexOf = (date: string) => {
    const found = indexes.get(date);
    if (found !== undefined) return found;
    const index = indexOfDay(dayNumber(date));
    indexes.set(date, index);
    return index;
  };
  const dateAt = (index: number) => {
    const found = dates.get(index);
    if (found !== undefined) return found;
    const date = dateOf(dayAt(index));
    dates.set(index, date);
    return date;
  };

  return {
    workingWeekdays: weekdays,
    holidays: holidays.map(dateOf),
    isWorkday: (date) => {
      const day = dayNumber(date);
      return working[weekday(day)]! && !isClosed(day);
    },
    index: indexOf,
    dateAt: (index) => {
      assertWhole(index, 'A working-day index');
      return dateAt(index);
    },
    addWorkdays: (date, n) => {
      assertWhole(n, 'A working-day offset');
      return dateAt(indexOf(date) + n);
    },
    workdaysBetween: (a, b) => indexOf(b) - indexOf(a),
    nextWorkday: (date) => dateAt(indexOfDay(dayNumber(date) + 1)),
    previousWorkday: (date) => dateAt(indexOf(date) - 1),
  };
}
