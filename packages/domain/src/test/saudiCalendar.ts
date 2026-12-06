/**
 * A working calendar for the domain's tests: Sunday to Thursday, as @almodeer/schedule's
 * SAUDI_WEEK, with optional holidays. The domain may not import the scheduling package, so its
 * tests build this one. It refuses to count working days from a non-working date, which proves the
 * domain never relies on how a calendar treats one.
 */
import { addCalendarDays, weekdayOf, type WorkCalendar } from '../workCalendar';

const SAUDI_WEEK: readonly number[] = [0, 1, 2, 3, 4];

export function saudiCalendar(holidays: readonly string[] = []): WorkCalendar {
  const off = new Set(holidays);
  const isWorkday = (date: string) => SAUDI_WEEK.includes(weekdayOf(date)) && !off.has(date);
  const step = (date: string, direction: 1 | -1) => {
    let d = date;
    do d = addCalendarDays(d, direction);
    while (!isWorkday(d));
    return d;
  };
  return {
    isWorkday,
    nextWorkday: (date) => step(date, 1),
    previousWorkday: (date) => step(date, -1),
    addWorkdays(date, n) {
      if (!isWorkday(date)) throw new Error(`Counting working days from a non-working date: ${date}`);
      let d = date;
      for (let i = 0; i < Math.abs(n); i++) d = step(d, n > 0 ? 1 : -1);
      return d;
    },
  };
}
