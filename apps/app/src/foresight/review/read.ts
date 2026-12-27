import type { SignKind } from '@almodeer/i18n';
import { calendarDaysBetween, type ReviewFact } from '@almodeer/domain';
import type { PrivateReview, ReviewSummary } from '../data';

/** What a private review's page is drawn from (docs/ui/pages/sheets-states.md section 6), worked out from what the review keeps. */

/** A piece of work, a risk, an issue or a slip, with the first sign of it. */
export interface SignRow {
  fact: ReviewFact;
  /** It is set against the day it came, as a risk or an issue is, and not against a due date. */
  came: boolean;
  sign: { on: string; kind: SignKind; /** After its day, or before it where less than nothing. */ days: number } | null;
  /** Due, and without a sign: how late it was on the day the review was prepared, the last day the review knows of. */
  late: { on: string; days: number } | null;
  milestone: boolean;
  open: boolean;
}

const KINDS: Record<ReviewFact['kind'], SignKind> = { risk_before: 'risk', low_checkin: 'first', asked_before: 'asked', issue_no_risk: 'risk', overdue_no_sign: 'first', contract_date_missed: 'first', late_slip: 'slip' };

/** How many rows the picture opens with, how far before a date it begins, and how long after the last thing on it today still stands there. */
const MOST = { rows: 8, days: 14, away: 31 } as const;

/** Everything the review caught, early and late, in the order of its dates. */
export function signRows({ facts, milestoneOpen, preparedOn }: Pick<PrivateReview, 'facts' | 'milestoneOpen' | 'preparedOn'>): SignRow[] {
  return [...facts.early, ...facts.late]
    .sort((a, b) => a.eventOn.localeCompare(b.eventOn))
    .map((fact) => {
      const milestone = fact.record.kind === 'task' && fact.record.id === facts.milestone.taskId;
      const came = fact.record.kind === 'risk' || fact.record.kind === 'issue';
      const days = calendarDaysBetween(fact.eventOn, preparedOn);
      return {
        fact,
        came,
        late: came || fact.signOn || days <= 0 ? null : { on: preparedOn, days },
        sign: fact.signOn ? { on: fact.signOn, kind: fact.confidence ?? KINDS[fact.kind], days: calendarDaysBetween(fact.eventOn, fact.signOn) } : null,
        milestone,
        open: milestone && milestoneOpen,
      };
    });
}

/** The rows the picture opens with: all of them, or the milestone and those that had a sign before those that had none, in the order of their dates. */
export function firstRows(rows: readonly SignRow[]): readonly SignRow[] {
  if (rows.length <= MOST.rows + 1) return rows;
  const kept = new Set([...rows].sort((a, b) => Number(b.milestone) - Number(a.milestone) || Number(!!b.sign) - Number(!!a.sign)).slice(0, MOST.rows));
  return rows.filter((row) => kept.has(row));
}

const dayBefore = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** The days the picture runs over: from the first date's two weeks to the last thing on it, and to today where that is no further than a month on. */
export function spanOf(rows: readonly SignRow[], today: string): { from: string; to: string; now: boolean } {
  const days = rows.flatMap(({ fact, sign, late }) => [dayBefore(fact.eventOn, MOST.days), fact.eventOn, ...(sign ? [sign.on] : []), ...(late ? [late.on] : [])]).sort();
  const last = days.at(-1)!;
  const now = calendarDaysBetween(last, today) <= MOST.away;
  return { from: days[0]!, to: now && today > last ? today : last, now };
}

export type Became = { is: 'missed' } | { is: 'met' } | { is: 'reached' } | { is: 'passed' | 'late' | 'early'; n: number };

/**
 * What became of a milestone. How long ago it passed its date is counted while it is still to be reached. A review prepared
 * before its date was kept says only that it was reached.
 */
export function becameOf({ facts, today, milestoneOpen }: Pick<PrivateReview, 'facts' | 'today' | 'milestoneOpen'>): Became {
  const { occasion, on, due } = facts.milestone;
  if (occasion === 'passed') return milestoneOpen && today > on ? { is: 'passed', n: calendarDaysBetween(on, today) } : { is: 'missed' };
  if (!due) return { is: 'reached' };
  const n = calendarDaysBetween(due, on);
  return n === 0 ? { is: 'met' } : { is: n > 0 ? 'late' : 'early', n: Math.abs(n) };
}

/** How long after its date another review's milestone was reached. */
export const daysOff = ({ occasion, milestoneDue, milestoneOn }: Pick<ReviewSummary, 'occasion' | 'milestoneDue' | 'milestoneOn'>): number | null => (occasion === 'passed' || !milestoneDue ? null : calendarDaysBetween(milestoneDue, milestoneOn));

/** The review the way to them opens: the newest one that hasn't been read, or else the newest. */
export const firstToOpen = (reviews: readonly ReviewSummary[]): ReviewSummary | null => reviews.find((r) => !r.read) ?? reviews[0] ?? null;

/** What a person keeps on their review. */
export type Kept = Pick<PrivateReview, 'habitKey' | 'habitOwn' | 'ownWords'>;

/** Which of the choices is the habit kept. */
export function chosenOf({ habitKey, habitOwn, suggestion }: Pick<PrivateReview, 'habitKey' | 'habitOwn' | 'suggestion'>): string | null {
  if (habitKey) return habitKey;
  if (!habitOwn) return null;
  return suggestion?.state === 'done' && suggestion.habit === habitOwn ? 'suggested' : 'own';
}
