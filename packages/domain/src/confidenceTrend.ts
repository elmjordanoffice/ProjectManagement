/**
 * The project's confidence trend (docs/reports-and-sponsor.md section 5.5; decision E39): each week,
 * how many commitments' latest check-in is at risk or will miss. It is a steering measure for the
 * project manager and the co-manager only, drawn from the check-in history on Run → Commitments.
 * Its output holds counts and weeks only: no person, no task and no check-in. The route that returns
 * it refuses everyone else, the sponsor included (decision E32).
 *
 * It counts what owners say, whether or not the work is late, so its words name them. The page's own "at
 * risk" (`isAtRisk`) is what is not late yet and has a reason to be, an owner's word among them.
 *
 * The same count per day, over the commitments owed to a party or carrying a date the contract sets,
 * is what the status rule's confidence reason reads (`StatusEvidence.confidence`).
 */
import { lowerConfidence, type Confidence } from './commitments';
import { addCalendarDays, weekdayOf, type Weekday } from './workCalendar';

/** Fewer weeks with a check-in than this, and no line is drawn. */
export const TREND_MIN_WEEKS = 3;

/** A commitment's check-in history, with each owner by an opaque key. */
export interface TrendCommitment {
  /** The day its task was done, if it is: a commitment kept is no longer at risk. */
  doneOn: string | null;
  checkins: readonly {
    /** Any key that tells one owner from another; it never leaves this module. */
    owner: string;
    /** The project's date it was made. */
    on: string;
    /** When it was made, as an ISO timestamp: the order within a day. */
    at?: string;
    confidence: Confidence;
  }[];
}

const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];

/** Whether a commitment's owners' latest answers, at the end of a day, put it at risk. */
function atRiskAt(c: TrendCommitment, day: string): boolean {
  if (c.doneOn !== null && c.doneOn <= day) return false;
  const latest = new Map<string, TrendCommitment['checkins'][number]>();
  for (const k of c.checkins) {
    if (k.on > day) continue;
    const seen = latest.get(k.owner);
    if (!seen || k.on > seen.on || (k.on === seen.on && (k.at ?? '') >= (seen.at ?? ''))) latest.set(k.owner, k);
  }
  const lowest = [...latest.values()].reduce<Confidence | null>((low, k) => lowerConfidence(low, k.confidence), null);
  return lowest !== null && LOW.includes(lowest);
}

/** How many commitments have their owners' latest answer at risk or will miss at the end of a day. */
export function atRiskOn(commitments: readonly TrendCommitment[], day: string): number {
  return commitments.filter((c) => atRiskAt(c, day)).length;
}

/**
 * The count of `atRiskOn` from the first check-in up to a day, as the days on which it changes:
 * each entry holds from its day until the next. The status evidence's per-day counts have this form.
 */
export function atRiskSeries(commitments: readonly TrendCommitment[], to: string): { from: string; count: number }[] {
  const days = [...new Set(commitments.flatMap((c) => [...c.checkins.map((k) => k.on), ...(c.doneOn ? [c.doneOn] : [])]))].filter((d) => d <= to).sort();
  const out: { from: string; count: number }[] = [];
  for (const day of days) {
    const count = atRiskOn(commitments, day);
    if (out.at(-1)?.count !== count) out.push({ from: day, count });
  }
  return out;
}

/** The weekday a working week starts on: the first working day after a day off (Sunday for Sunday to Thursday, Monday for Monday to Friday). */
export function weekStartOf(workingWeekdays: readonly number[]): Weekday {
  const working = new Set(workingWeekdays);
  const first = [...working].sort((a, b) => a - b).find((w) => !working.has((w + 6) % 7));
  return (first ?? 0) as Weekday;
}

/** The first day of the week a date falls in. */
export function weekOf(date: string, startsOn: Weekday): string {
  return addCalendarDays(date, -((weekdayOf(date) - startsOn + 7) % 7));
}

export interface ConfidenceTrend {
  /** How many check-ins the project has. */
  checkins: number;
  /** How many weeks hold at least one. */
  weeks: number;
  /** Check-ins fall in at least three weeks, so the line is drawn. */
  enough: boolean;
  /** One point a week, from the first week with a check-in to this week: the count at the week's end, or today for this week. Empty when not enough. */
  points: { weekOf: string; count: number }[];
}

export function confidenceTrend(input: { today: string; weekStartsOn: Weekday; commitments: readonly TrendCommitment[] }): ConfidenceTrend {
  const { today, weekStartsOn } = input;
  const days = input.commitments.flatMap((c) => c.checkins.map((k) => k.on)).filter((d) => d <= today);
  const weeks = [...new Set(days.map((d) => weekOf(d, weekStartsOn)))].sort();
  const enough = weeks.length >= TREND_MIN_WEEKS;
  const points: ConfidenceTrend['points'] = [];
  if (enough) {
    const last = weekOf(today, weekStartsOn);
    for (let week = weeks[0]!; week <= last; week = addCalendarDays(week, 7)) {
      const end = addCalendarDays(week, 6);
      points.push({ weekOf: week, count: atRiskOn(input.commitments, end < today ? end : today) });
    }
  }
  return { checkins: days.length, weeks: weeks.length, enough, points };
}
