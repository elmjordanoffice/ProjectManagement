/**
 * Names and lists inside a sentence, the same on a page and in a file: whoever writes "A, B and C" writes
 * it here, so the two languages join their lists one way everywhere.
 */
import { startsLatin } from './arabicJoin';
import { FSI, intlTag, PDI, type Locale } from './format';
import { listFormat } from './intl';

const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LTR_LETTER = /[A-Za-z\u00C0-\u024F]/;
const NBSP = '\u00A0';

/**
 * What a person is called before their name: «د. سارة», "Eng. Sami". «شيخة» and "Sheikha" are names of their own.
 * A letter or an abbreviation may stand against the name after its stop.
 */
const TITLE = /^(?:(?:ال)?(?:دكتور|مهندس|[أا]ستاذ)[ةه]?|الشيخ|[دأام]|dr|eng|mr|mrs|ms|miss|prof|sheikh)(?:\.\s*|\s+)(?=\S)/iu;
/** The first half of a name, and nobody's name alone: «عبد الله», «أبو بكر», "Abdul Rahman". «السيد» may be a title or a name. */
const BEGINS = /^(?:عبد|[أا]ب[ويا]|[أا]م|[إا]?بن|بنت|[آا]ل|رب|السيد[ةه]?|abd|abd[aeu]l|abd[ue]r|abu|abou|abi|umm?|ibn|bin|bint|al|el)$/iu;
/** What ends the name before it: «صلاح الدين», «نصر الله», "Nour El-Din". */
const ENDS = /^(?:ال(?:دين|له|رحمن|[إا]سلام)|(?:[aeu][ld])?d(?:i|ee)n|[aou]llah)$/iu;

/** The words of a name, without the titles before it. A name that is only a title is given whole. */
export function nameWords(name: string): string[] {
  let own = name.trim();
  while (TITLE.test(own)) own = own.replace(TITLE, '');
  return own.split(/\s+/);
}

/**
 * What a person is called: "Salma" of "Salma Rahman", «عبد الله» of «عبد الله الحربي», «سارة» of «د. سارة النعيمي». It is never
 * half a name: where it can't be sure, it says more.
 */
export function firstName(name: string): string {
  const words = nameWords(name);
  let n = 1;
  while (n < words.length && BEGINS.test(words[n - 1]!.split('-').at(-1)!)) n += 1;
  const [next = '', then = ''] = words.slice(n).map((word) => word.replaceAll('-', ''));
  return words.slice(0, ENDS.test(next) ? n + 1 : ENDS.test(next + then) && /^[aeu]/i.test(next) ? n + 2 : n).join(' ');
}

/** A name where there is little room: "Layla H.", «عبد الله ح.». */
export function shortName(name: string): string {
  const words = nameWords(name);
  const called = firstName(name);
  return called === words.join(' ') ? called : `${called} ${words.at(-1)!.replace(/^ال(?=\S{2})/u, '').charAt(0)}.`;
}

/**
 * Keeps a name's own direction apart from the sentence around it where the two differ: an English
 * name on an Arabic page, or an Arabic name on an English one (UX-49). A name in the page's own
 * direction needs no marks and gets none.
 */
export function isolateName(locale: Locale, text: string): string {
  return (locale === 'ar' ? LTR_LETTER : RTL_LETTER).test(text) ? `${FSI}${text}${PDI}` : text;
}

/** The most letters of a name that no line breaks inside. A longer one is wider than a card of the board, and takes two lines there. */
const WHOLE_NAME = 24;

/** A person's name in a sentence. On an Arabic page it also stays on one line, so "Rami Aoun" never splits. */
export function personName(locale: Locale, name: string): string {
  return isolateName(locale, locale === 'ar' && name.length <= WHOLE_NAME ? name.replace(/ +/g, NBSP) : name);
}

/**
 * Joins items the language's way: "A, B and C", or "A, B or C" for a choice. Arabic writes
 * "A، B وC": "و" attaches to a quoted name («A» و«B») and to a figure («4 مسائل و3 أسئلة»), and takes a space before a bare Latin name
 * that no line breaks at, and a choice between items is joined with "أم".
 */
export function joinList(locale: Locale, items: readonly string[], kind: 'and' | 'or' = 'and'): string {
  if (items.length < 2) return items.join('');
  if (locale === 'ar') {
    const head = items.slice(0, -1).join('، ');
    const last = items[items.length - 1]!;
    if (kind === 'or') return `${head} أم ${last}`;
    return `${head} و${startsLatin(last) ? NBSP : ''}${last}`;
  }
  return listFormat(intlTag(locale), kind === 'or' ? 'disjunction' : 'conjunction').format(items);
}

/** People's names in a sentence: "Layla, Omar and Sara". */
export function names(locale: Locale, list: readonly string[]): string {
  return joinList(locale, list.map((name) => personName(locale, name)));
}
