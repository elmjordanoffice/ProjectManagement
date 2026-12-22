/**
 * The private milestone review's words (docs/foresight.md section 9), composed from the facts
 * packages/domain keeps; nothing here computes a figure. Each fact reads as a record's sign and its
 * dates, never whose. The same words show on the review and are what Deputy reads for "Suggest a
 * habit" (section 13.2), so every date it repeats can be checked against them.
 */
import { formatDate, interpolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).privateReview;
const long = (locale: Locale, on: string) => formatDate(locale, on, 'long');

/** A fact as its words read it (packages/domain `ReviewFact`): its kind, its sign and its date, with no person. */
export interface ReviewFactForWords {
  kind: 'risk_before' | 'low_checkin' | 'asked_before' | 'issue_no_risk' | 'overdue_no_sign' | 'contract_date_missed' | 'late_slip';
  record: { kind: 'task' | 'risk' | 'issue' | 'decision' };
  signOn: string | null;
  confidence?: 'at_risk' | 'will_miss';
  eventOn: string;
  /** The decision that followed; its name is null where its question would have named someone (docs/foresight.md section 9.2). */
  followedBy?: { name: string | null; on: string } | null;
}

/** A decision as its words read it (packages/domain `ReviewDecision`). */
export interface ReviewDecisionForWords {
  decidedOn: string;
  lookBackOn: string | null;
  outcome: string | null;
  outcomeOn: string | null;
}

/** A fact as one sentence: a record's sign and its date, never whose. */
export function reviewFactSentence(locale: Locale, f: ReviewFactForWords, late: boolean): string {
  const w = words(locale).facts;
  const sign = f.signOn ? long(locale, f.signOn) : '';
  const event = long(locale, f.eventOn);
  switch (f.kind) {
    case 'risk_before':
      return interpolate(f.record.kind === 'issue' ? w.risk_before_issue : w.risk_before, { sign, event });
    case 'low_checkin': {
      const level = f.confidence === 'will_miss' ? (late ? w.will_miss_late : w.will_miss) : late ? w.at_risk_late : w.at_risk;
      const first = interpolate(level, { sign, event });
      if (!f.followedBy) return first;
      const on = long(locale, f.followedBy.on);
      return `${first} ${interpolate(w.followed, { on, decision: reviewDecisionName(locale, f.followedBy) })}`;
    }
    case 'asked_before':
      return interpolate(w.asked_before, { sign, event });
    case 'issue_no_risk':
      return interpolate(f.signOn ? w.issue_late_risk : w.issue_no_risk, { sign, event });
    case 'overdue_no_sign':
      return interpolate(w.overdue_no_sign, { event });
    case 'contract_date_missed':
      return interpolate(w.contract_date_missed, { event });
    case 'late_slip':
      return interpolate(w.late_slip, { sign, event });
  }
}

/** How a decision turned out: as recorded, recorded in words the review cannot hold, or not yet. */
export function reviewOutcomeLine(locale: Locale, d: Pick<ReviewDecisionForWords, 'outcome' | 'outcomeOn'>): string {
  const w = words(locale);
  if (!d.outcomeOn) return w.noOutcome;
  return d.outcome ? interpolate(w.outcome, { date: long(locale, d.outcomeOn), outcome: d.outcome }) : interpolate(w.outcomeUnnamed, { date: long(locale, d.outcomeOn) });
}

/**
 * A decision of the period, as Deputy reads it: when it was taken, how it turned out or that nothing is
 * recorded yet, and its look-back date. The words stay as the recorded evaluation read them; the page reads
 * `reviewDecisionShown`, which knows what day it is.
 */
export function reviewDecisionLine(locale: Locale, d: ReviewDecisionForWords): string {
  const w = words(locale);
  return [
    interpolate(w.decision, { date: long(locale, d.decidedOn) }),
    reviewOutcomeLine(locale, d),
    d.lookBackOn && !d.outcomeOn ? interpolate(w.lookBack, { date: long(locale, d.lookBackOn) }) : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/** A decision of the period on the review's page: once its look-back date has come, it says so and that nothing is recorded, never to look ahead to it. */
export function reviewDecisionShown(locale: Locale, d: ReviewDecisionForWords, today: string): string {
  if (d.outcomeOn || !d.lookBackOn || d.lookBackOn > today) return reviewDecisionLine(locale, d);
  const w = words(locale);
  return `${interpolate(w.decision, { date: long(locale, d.decidedOn) })} ${interpolate(w.lookBackPassed, { date: long(locale, d.lookBackOn) })}`;
}

/** The answer-first sentence of a review prepared because a milestone's date passed with it not done. `stillOpen`: it is not done today either. */
export function reviewPassedSentence(locale: Locale, r: { last: string; milestone: string; on: string; stillOpen: boolean }): string {
  const w = words(locale);
  return interpolate(r.stillOpen ? w.sentencePassed : w.sentencePassedThen, { last: r.last, milestone: r.milestone, date: long(locale, r.on) });
}

/**
 * A record of the review by its name, or, where its own name would have named someone and the review
 * keeps none (section 9.2), by its kind and date: a risk by the day it was raised, a decision by the
 * day it was taken, a commitment by its due date, an issue by the day it was raised.
 */
export function reviewRecordName(locale: Locale, f: Pick<ReviewFactForWords, 'signOn' | 'eventOn'> & { record: { kind: ReviewFactForWords['record']['kind']; name: string | null } }): string {
  if (f.record.name !== null) return f.record.name;
  const on = f.record.kind === 'risk' || f.record.kind === 'decision' ? (f.signOn ?? f.eventOn) : f.eventOn;
  return interpolate(words(locale).unnamed[f.record.kind], { date: long(locale, on) });
}

/** A decision: its question, or the day it was taken. */
export function reviewDecisionName(locale: Locale, d: { name: string | null; on: string }): string {
  return d.name ?? interpolate(words(locale).unnamed.decision, { date: long(locale, d.on) });
}

/** The milestone a review is about: its name, or its date. */
export function reviewMilestoneName(locale: Locale, milestone: { name: string | null; on: string }): string {
  return milestone.name ?? interpolate(words(locale).unnamed.milestone, { date: long(locale, milestone.on) });
}

/** A habit of the fixed list, in our own words. */
export function habitWords(locale: Locale, key: string): string {
  return (words(locale).habits as Record<string, string>)[key] ?? '';
}
