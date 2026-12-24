/**
 * A private review's records by name, or, where the record's own name would have named someone and the
 * review keeps none (docs/foresight.md section 9.2), by its kind and date: "Risk raised on 4 March 2027".
 * The words are packages/i18n's, the same Deputy reads for "Suggest a habit".
 */
import type { NumberedFact, ReviewFact, ReviewFacts } from '@almodeer/domain';
import { reviewDecisionName, reviewMilestoneName, reviewRecordName, type Locale } from '@almodeer/i18n';

/** A fact's record: its name, or its kind and the date it is known by. */
export const recordName = (locale: Locale, f: ReviewFact): string => reviewRecordName(locale, f);

/** The milestone a review is about. */
export const milestoneName = (locale: Locale, milestone: Pick<ReviewFacts['milestone'], 'name' | 'on'>): string => reviewMilestoneName(locale, milestone);

/** A decision: its question, or the day it was taken. */
export const decisionName = (locale: Locale, d: { name: string | null; on: string }): string => reviewDecisionName(locale, d);

/** A fact as "Suggest a habit" numbers it: a record caught early or late, or a decision of the period. */
export const numberedName = (locale: Locale, f: NumberedFact): string =>
  f.section === 'decision' ? reviewDecisionName(locale, { name: f.decision.question, on: f.decision.decidedOn }) : reviewRecordName(locale, f.fact);
