/**
 * A date the contract sets on a day off. The work for it is due by the last working day before it, so the Schedule carries
 * that day, and whoever reads the date is told both: "15 May (a Saturday, so by 13 May)".
 */
import { addCalendarDays, type WorkCalendar } from './workCalendar';

export interface DayOff {
  /** The day the contract gives. */
  on: string;
  /** The last working day before it. */
  by: string;
  /** A day of the project's holidays, and not of its weekend. */
  holiday: boolean;
}

/** The day off of a date, for whatever is made of it: nothing where it has none. */
export const withOff = ({ off }: { off?: DayOff | null }): { off?: DayOff } => (off ? { off } : {});

/** Null for a working day. */
export function dayOffOf(on: string, cal: WorkCalendar): DayOff | null {
  if (cal.isWorkday(on)) return null;
  return { on, by: cal.previousWorkday(on), holiday: [-7, 7].some((n) => cal.isWorkday(addCalendarDays(on, n))) };
}

/** The day off that a due date of the Schedule stands for, among the dates its clause writes; null where the clause writes the due date itself, or none that it stands for. */
export function dayOffBehind(due: string, written: Iterable<string>, cal: WorkCalendar): DayOff | null {
  const days = [...written].sort();
  if (days.includes(due)) return dayOffOf(due, cal);
  return days.map((on) => dayOffOf(on, cal)).find((off) => off?.by === due) ?? null;
}
