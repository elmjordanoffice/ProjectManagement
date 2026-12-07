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

/** A time of day in minutes from midnight, from "09:30". */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
