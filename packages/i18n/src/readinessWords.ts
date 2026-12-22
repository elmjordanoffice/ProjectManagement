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
