/**
 * Calendar arithmetic for contract dates (Phase 3, docs/living-plans.md 4.4). Dates are calendar
 * dates (YYYY-MM-DD) with no time of day. Working days come from the project's own calendar, which
 * the server passes in: the domain never imports the scheduling package, so it stays free of
 * everything but zod.
 */

/** Working-day arithmetic the domain needs; @almodeer/schedule's Calendar satisfies it structurally. */
export interface WorkCalendar {
  isWorkday(date: string): boolean;
  /** The working day n working days after (or, for negative n, before) a working day. The day itself is not counted. */
  addWorkdays(date: string, n: number): string;
  /** The last working day before the date. */
  previousWorkday(date: string): string;
  /** The first working day after the date. */
  nextWorkday(date: string): string;
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const DAY_MS = 86_400_000;

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y!, m!, d!];
}

function iso(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function addCalendarDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return iso(Date.UTC(y, m - 1, d) + n * DAY_MS);
}

/** Calendar days from a to b, negative when b is before a: how late something is, and how far a finish falls from its contract date. */
export const calendarDaysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

/**
 * The same day number `months` months later (or earlier), clamped to the last day of the target
 * month: 31 January plus one month is 28 February, or 29 in a leap year. A repeating rule always
 * counts from its first date, so the clamping never drifts.
 */
export function addMonthsClamped(date: string, months: number): string {
  const [y, m, d] = parts(date);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return iso(Date.UTC(year, month, Math.min(d, lastDay)));
}

/**
 * The n-th working day after (or, for negative n, before) a date, not counting the date itself,
 * as "within five working days of 10 January" counts. From a non-working date, the first working
 * day after it is day one, and the last working day before it is day minus one.
 */
export function addWorkingDays(date: string, n: number, cal: WorkCalendar): string {
  if (n === 0) return date;
  if (cal.isWorkday(date)) return cal.addWorkdays(date, n);
  return cal.addWorkdays(n > 0 ? cal.previousWorkday(date) : cal.nextWorkday(date), n);
}

/** 0 = Sunday … 6 = Saturday, as the scheduling package counts them. */
export function weekdayOf(date: string): Weekday {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
}

/** The month a date falls in, as YYYY-MM. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}
