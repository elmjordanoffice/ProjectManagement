import { addCalendarDays, calendarDaysBetween } from '@almodeer/domain';

/** The place of a day in its week, Sunday being the first. */
export const weekdayOf = (on: string): number => new Date(`${on}T00:00:00Z`).getUTCDay();

/** The days a choice of one holds: whole weeks from Sunday with those before today left out (null), or the next seven alone. */
export function daysToChoose(today: string, { weeks, row }: { weeks: number; row: boolean }): (string | null)[] {
  if (row) return Array.from({ length: 7 }, (_, i) => addCalendarDays(today, i));
  const start = addCalendarDays(today, -weekdayOf(today));
  return Array.from({ length: weeks * 7 }, (_, i) => addCalendarDays(start, i)).map((day) => (day < today ? null : day));
}

/** Where an arrow, Home or End takes the keyboard among the days: a day along the page, a week up or down, the first or the last. Null for any other key. */
export function moveDay(key: string, at: string, days: readonly (string | null)[], rtl: boolean): string | null {
  const open = days.filter((day) => day !== null);
  const [first, last] = [open[0]!, open.at(-1)!];
  const by = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 7, ArrowUp: -7 }[key];
  if (key === 'Home') return first;
  if (key === 'End') return last;
  if (by === undefined) return null;
  const to = addCalendarDays(at, by);
  return to < first ? (Math.abs(by) === 7 ? at : first) : to > last ? (Math.abs(by) === 7 ? at : last) : to;
}

/** How many weeks have to stand for a day to be among them. */
export const weeksTo = (today: string, day: string | null, least: number): number => (day === null ? least : Math.max(least, Math.ceil((calendarDaysBetween(today, day) + weekdayOf(today) + 1) / 7)));
