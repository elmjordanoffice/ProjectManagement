/**
 * Names and lists inside a sentence, the same on a page and in a file: whoever writes "A, B and C" writes
 * it here, so the two languages join their lists one way everywhere.
 */
import { startsLatin } from './arabicJoin';
import { FSI, intlTag, PDI, type Locale } from './format';

const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LTR_LETTER = /[A-Za-z\u00C0-\u024F]/;
const NBSP = '\u00A0';

/** "Salma" of "Salma Rahman". */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * Keeps a name's own direction apart from the sentence around it where the two differ: an English
 * name on an Arabic page, or an Arabic name on an English one (UX-49). A name in the page's own
 * direction needs no marks and gets none.
 */
export function isolateName(locale: Locale, text: string): string {
  return (locale === 'ar' ? LTR_LETTER : RTL_LETTER).test(text) ? `${FSI}${text}${PDI}` : text;
}

/** A person's name in a sentence. On an Arabic page it also stays on one line, so "Rami Aoun" never splits. */
export function personName(locale: Locale, name: string): string {
  return isolateName(locale, locale === 'ar' ? name.replace(/ +/g, NBSP) : name);
}

/**
 * Joins items the language's way: "A, B and C", or "A, B or C" for a choice. Arabic writes
 * "A، B وC": "و" attaches to a quoted name («A» و«B») and to a figure («4 مسائل و3 أسئلة»), and takes a space before a bare Latin name,
 * and a choice between items is joined with "أم".
 */
export function joinList(locale: Locale, items: readonly string[], kind: 'and' | 'or' = 'and'): string {
  if (items.length < 2) return items.join('');
  if (locale === 'ar') {
    const head = items.slice(0, -1).join('، ');
    const last = items[items.length - 1]!;
    if (kind === 'or') return `${head} أم ${last}`;
    return `${head} و${startsLatin(last) ? ' ' : ''}${last}`;
  }
  if (typeof Intl.ListFormat === 'function') return new Intl.ListFormat(intlTag(locale), { style: 'long', type: kind === 'or' ? 'disjunction' : 'conjunction' }).format(items);
  return `${items.slice(0, -1).join(', ')} ${kind === 'or' ? 'or' : 'and'} ${items[items.length - 1]}`;
}

/** People's names in a sentence: "Layla, Omar and Sara". */
export function names(locale: Locale, list: readonly string[]): string {
  return joinList(locale, list.map((name) => personName(locale, name)));
}
