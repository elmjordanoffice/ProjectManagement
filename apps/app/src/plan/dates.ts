/**
 * Calendar dates (YYYY-MM-DD) for the date picker (UX-54): the weeks of a month as the picker lays
 * them out, and the quick choices beside it. Dates are calendar days, so the arithmetic is in UTC.
 */

const DAY_MS = 86_400_000;

function toMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The date n days after (or, for negative n, before) the given one. */
export function addDays(iso: string, n: number): string {
  return fromMs(toMs(iso) + n * DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(iso: string): number {
  return new Date(toMs(iso)).getUTCDay();
}

/** The first day of the month the date is in. */
export function monthOf(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

/** The first day of the month n months after (or before) the given month. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const at = new Date(Date.UTC(y, m - 1 + n, 1));
  return fromMs(at.getTime());
}

/**
 * The month as rows of seven days, each row starting on `weekStart` (0 = Sunday, 1 = Monday). Days
 * outside the month are null, so the grid keeps its columns.
 */
export function monthWeeks(month: string, weekStart: number): (string | null)[][] {
  const first = monthOf(month);
  const next = addMonths(first, 1);
  const lead = (weekdayOf(first) - weekStart + 7) % 7;
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; d < next; d = addDays(d, 1)) days.push(d);
  while (days.length % 7 !== 0) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}

/** The weekdays in the order the picker's columns show them, starting on `weekStart`. */
export function weekdayOrder(weekStart: number): number[] {
  return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
}

export interface QuickDays {
  today: string;
  tomorrow: string;
  /** The first day of next week: a Sunday where the week starts on Sunday. */
  nextWeek: string;
  /** A week after the date chosen, or after today when none is. */
  weekLater: string;
}

/** The quick choices beside the calendar: Today, Tomorrow, the start of next week, and a week later. */
export function quickDays(today: string, weekStart: number, chosen: string | null): QuickDays {
  const ahead = (weekStart - weekdayOf(today) + 7) % 7 || 7;
  return { today, tomorrow: addDays(today, 1), nextWeek: addDays(today, ahead), weekLater: addDays(chosen ?? today, 7) };
}

/** Where the arrow keys move in the calendar: a day back or on, or a week up or down. */
export function moveDay(iso: string, key: string, rtl: boolean): string | null {
  const back = rtl ? 'ArrowRight' : 'ArrowLeft';
  const on = rtl ? 'ArrowLeft' : 'ArrowRight';
  if (key === back) return addDays(iso, -1);
  if (key === on) return addDays(iso, 1);
  if (key === 'ArrowUp') return addDays(iso, -7);
  if (key === 'ArrowDown') return addDays(iso, 7);
  return null;
}
