/**
 * The words of readiness that hold more than one count, shared by Stages and the reading's review.
 */
import { interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).openCounts;

/** "4 issues and 3 questions", «4 مسائل و3 أسئلة»: each counted apart, and a count of none left out. */
export function openCountsText(locale: Locale, open: { issues: number; questions: number }): string {
  const w = words(locale);
  const issues = open.issues > 0 ? pluralise(locale, w.issues, open.issues) : null;
  const questions = open.questions > 0 ? pluralise(locale, w.questions, open.questions) : null;
  return issues && questions ? interpolate(w.both, { issues, questions }) : (issues ?? questions ?? '');
}

/** "4 issues and 3 questions are still open." */
export function openIssuesText(locale: Locale, open: { issues: number; questions: number }): string {
  return pluralise(locale, words(locale).stillOpen, open.issues + open.questions, { what: openCountsText(locale, open) });
}

/**
 * Beside "Every fact is reviewed": what is still open before planning, or, once both lists are read and hold
 * nothing open, that the facts are ready for it. A list that did not load (null) is never read as empty.
 */
export function reviewDoneText(locale: Locale, open: { issues: number | null; questions: number | null }): string {
  const known = { issues: open.issues ?? 0, questions: open.questions ?? 0 };
  const review = (locale === 'ar' ? ar : en).review;
  if (known.issues + known.questions > 0) return pluralise(locale, review.doneOpen, known.issues + known.questions, { what: openCountsText(locale, known) });
  return open.issues === null || open.questions === null ? review.doneReopen : `${review.doneReady} ${review.doneReopen}`;
}
