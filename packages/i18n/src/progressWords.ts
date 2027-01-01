import { formatPercent, interpolate, isolate, type Locale } from './format';

/**
 * What a piece of work holds once it was moved to "In progress", until somebody says how far it is. It is the least that
 * keeps it apart from work that has not begun, and nobody's figure: it is never said as one.
 */
const BEGUN = 1;

const STARTED = { en: { own: 'Started', after: 'started' }, ar: { own: 'بدأ العمل', after: 'بدأ العمل' } } as const;

/** That a piece of work has started, where nobody has said how far it is; null where somebody has. `after`: other words stand before it on its line. */
export function startedText(locale: Locale, percent: number, after = false): string | null {
  return percent === BEGUN ? STARTED[locale][after ? 'after' : 'own'] : null;
}

/** How much of a piece of work is done, in the page's own `sentence`, or that it has started. */
export function howFarText(locale: Locale, sentence: string, percent: number, after = false): string {
  return startedText(locale, percent, after) ?? interpolate(sentence, { percent: isolate(formatPercent(locale, percent / 100)) });
}
