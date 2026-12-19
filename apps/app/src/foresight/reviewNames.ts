/**
 * A private review's records by name, or, where the record's own name would have named someone and the
 * review keeps none (docs/foresight.md section 9.2), by its kind and date: "Risk raised on 4 March 2027".
 */
import type { ReviewDecision, ReviewFact, ReviewFacts } from '@almodeer/domain';
import { formatDate, interpolate, type Locale, type Messages } from '@almodeer/i18n';

const long = (locale: Locale, on: string) => formatDate(locale, on, 'long');

/** A fact's record: its name, or its kind and the date it is known by. */
export function recordName(m: Messages, locale: Locale, f: ReviewFact): string {
  if (f.record.name !== null) return f.record.name;
  const w = m.privateReview.unnamed;
  // A risk by the day it was raised, a decision by the day it was taken, a commitment by its due date, an issue by the day it was raised.
  const on = f.record.kind === 'risk' || f.record.kind === 'decision' ? (f.signOn ?? f.eventOn) : f.eventOn;
  return interpolate(w[f.record.kind], { date: long(locale, on) });
}

/** The milestone a review is about. */
export function milestoneName(m: Messages, locale: Locale, milestone: Pick<ReviewFacts['milestone'], 'name' | 'on'>): string {
  return milestone.name ?? interpolate(m.privateReview.unnamed.milestone, { date: long(locale, milestone.on) });
}

/** A decision: its question, or the day it was taken. */
export function decisionName(m: Messages, locale: Locale, d: { name: string | null; on: string }): string {
  return d.name ?? interpolate(m.privateReview.unnamed.decision, { date: long(locale, d.on) });
}

/** How a decision turned out: as recorded, recorded with words the review cannot hold, or not yet. */
export function outcomeLine(m: Messages, locale: Locale, d: Pick<ReviewDecision, 'outcome' | 'outcomeOn'>): string {
  const w = m.privateReview;
  if (!d.outcomeOn) return w.noOutcome;
  return d.outcome ? interpolate(w.outcome, { date: long(locale, d.outcomeOn), outcome: d.outcome }) : interpolate(w.outcomeUnnamed, { date: long(locale, d.outcomeOn) });
}
