/** Where today falls against a project's planned dates. Dates are calendar dates (YYYY-MM-DD). */
export type Timeline =
  | { state: 'unset' }
  | { state: 'before'; days: number; months: string[] }
  | { state: 'during'; days: number; fraction: number; months: string[] }
  | { state: 'after'; days: number; months: string[] };

const DAY = 86_400_000;

function utc(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

/** The first day of every month the project spans, at most `max` of them, evenly spread. */
function monthsBetween(start: string, finish: string, max: number): string[] {
  const [sy, sm] = start.split('-').map(Number);
  const [fy, fm] = finish.split('-').map(Number);
  const all: string[] = [];
  for (let y = sy!, m = sm!; y < fy! || (y === fy! && m <= fm!); m === 12 ? ((m = 1), y++) : m++) {
    all.push(`${y}-${String(m).padStart(2, '0')}-01`);
  }
  if (all.length <= max) return all;
  const step = (all.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => all[Math.round(i * step)]!);
}

/**
 * Days until the start, days left before the planned finish (counting today), or days past it,
 * and how much of the planned time has gone.
 */
export function timeline(startsOn: string | null, finishesOn: string | null, today: string, maxMonths = 8): Timeline {
  if (!startsOn || !finishesOn) return { state: 'unset' };
  const s = utc(startsOn);
  const f = utc(finishesOn);
  const t = utc(today);
  const months = monthsBetween(startsOn, finishesOn, maxMonths);
  if (t < s) return { state: 'before', days: Math.round((s - t) / DAY), months };
  if (t > f) return { state: 'after', days: Math.round((t - f) / DAY), months };
  const span = Math.max(1, f - s);
  return { state: 'during', days: Math.round((f - t) / DAY) + 1, fraction: (t - s) / span, months };
}

/** Where a calendar date sits along the project's span, from 0 (start) to 1 (finish). */
export function positionIn(startsOn: string, finishesOn: string, date: string): number {
  const s = utc(startsOn);
  const f = utc(finishesOn);
  return Math.min(1, Math.max(0, (utc(date) - s) / Math.max(1, f - s)));
}

/** A month's name needs this much of the track to itself, as a share of its length. */
const MONTH_ROOM = 0.07;

/**
 * Where each month's name stands under the track: where its first day falls, as every other mark on it
 * does. The month the project starts in begins at the start of the track; it is left out when the next
 * one would run into it, and so is one that begins too close to the end to be written.
 */
export function monthMarks(startsOn: string, finishesOn: string, months: readonly string[]): { month: string; at: number }[] {
  const marks = months.map((month) => ({ month, at: positionIn(startsOn, finishesOn, month) }));
  return marks.filter((m, i) => m.at <= 1 - MONTH_ROOM && !(i === 0 && marks[1] !== undefined && marks[1].at - m.at < MONTH_ROOM));
}
