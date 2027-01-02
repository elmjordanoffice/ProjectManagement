/** Calendar dates as whole day numbers, so a time axis is plain arithmetic. Dates are ISO (2027-08-31). */

const DAY_MS = 86_400_000;

export function dayNumber(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / DAY_MS);
}

export function isoOfDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** The first day of each month that starts after `from` and on or before `to`. */
export function monthStarts(from: number, to: number): number[] {
  const out: number[] = [];
  const first = new Date(from * DAY_MS);
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth() + 1;
  for (;;) {
    if (month > 11) {
      year += 1;
      month = 0;
    }
    const day = Math.round(Date.UTC(year, month, 1) / DAY_MS);
    if (day > to) return out;
    out.push(day);
    month += 1;
  }
}

const monthsTo = (day: number) => {
  const on = new Date(day * DAY_MS);
  return on.getUTCFullYear() * 12 + on.getUTCMonth();
};

/** Whether each of these days, in order, is the first of them in its year. The first of all is. */
export function opensYear(days: readonly number[]): boolean[] {
  const years = days.map((day) => new Date(day * DAY_MS).getUTCFullYear());
  return years.map((year, i) => year !== years[i - 1]);
}

/**
 * Which of an axis's months say their year, given those it names, in order. On a line so long that a month's name comes
 * again, the first of each new year does, so that no name reads twice.
 */
export function yearsSaid(named: readonly number[]): boolean[] {
  const again = named.length > 1 && monthsTo(named.at(-1)!) - monthsTo(named[0]!) >= 12;
  return opensYear(named).map((opens, i) => again && i > 0 && opens);
}
