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
  followedBy?: { name: string; on: string } | null;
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
      return f.followedBy ? `${first} ${interpolate(w.followed, { on: long(locale, f.followedBy.on), decision: f.followedBy.name })}` : first;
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

/** A decision of the period: when it was taken, how it turned out or that nothing is recorded yet, and its look-back date. */
export function reviewDecisionLine(locale: Locale, d: ReviewDecisionForWords): string {
  const w = words(locale);
  return [
    interpolate(w.decision, { date: long(locale, d.decidedOn) }),
    d.outcome && d.outcomeOn ? interpolate(w.outcome, { date: long(locale, d.outcomeOn), outcome: d.outcome }) : w.noOutcome,
    d.lookBackOn && !d.outcome ? interpolate(w.lookBack, { date: long(locale, d.lookBackOn) }) : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/** A habit of the fixed list, in our own words. */
export function habitWords(locale: Locale, key: string): string {
  return (words(locale).habits as Record<string, string>)[key] ?? '';
}
