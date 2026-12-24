/**
 * Two small rules of written Arabic that a filled-in template can break (docs/design-system.md
 * section 11), kept apart from the templates so a sentence's words stay whole sentences.
 */
import { ISOLATE_END, ISOLATE_START } from './format';

/** A bare name in Latin letters, whatever figures it begins with: "SAR", "3PL". */
const LATIN = /^\u2068?\d*[A-Za-z\u00C0-\u024F]/;
export const startsLatin = (text: string): boolean => LATIN.test(text);
/** What may come before the word "and" when it stands as a word of its own. */
const BEFORE_AND = /[\s(«،؛:\u2068\u2069]/;

/**
 * "And" «و» joins the next word and the next figure, «و24 التزامًا», and stands apart before a bare name in Latin letters,
 * as `joinList` writes it: «و Annex B», «و SAR». A filled-in Arabic template writes «و{value}» whatever the value starts
 * with, so the space is put in here. Only the sentence's own words change: text set apart in it (a quoted name, isolated)
 * is left as written.
 */
export function detachWaw(text: string): string {
  let out = '';
  let depth = 0;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    out += ch;
    if (ch === ISOLATE_START) depth++;
    else if (ch === ISOLATE_END) depth = Math.max(0, depth - 1);
    if (depth > 0 || ch !== 'و') continue;
    const before = i === 0 ? ' ' : chars[i - 1]!;
    if (BEFORE_AND.test(before) && startsLatin(chars.slice(i + 1).join(''))) out += ' ';
  }
  return out;
}

const WORD_JOINER = '\u2060';
const NO_BREAK_SPACE = '\u00A0';
/** Longer than this, a name could not fit a phone's line whole, so it may wrap at its spaces. */
const WHOLE_UP_TO = 32;

/**
 * A short name kept on one line inside a sentence: «Go-live» never breaks at its hyphen into «-Go» and
 * «live», and a name of a few words never leaves one of them on the next line, where in Arabic it
 * would be read apart from the marks «…» around it. A name too long for a phone's line is left to wrap.
 */
export function wholeName(name: string): string {
  if ([...name].length > WHOLE_UP_TO) return name;
  return name.replace(/-/g, `-${WORD_JOINER}`).replace(/ /g, NO_BREAK_SPACE);
}

/**
 * A name, a party's or an agreement's, or a benefit's measure words, written in another direction inside an
 * Arabic line: a short one isolated and kept whole on one line (`wholeName`); a long one, which must wrap,
 * isolated with «…» at its own two ends, so each of its lines reads as part of it and its own full stop
 * stays with it (docs/design-system.md section 11). Used where Arabic text is shown, never in the lines
 * Deputy reads.
 */
export function setApart(text: string): string {
  return [...text].length > WHOLE_UP_TO ? `${ISOLATE_START}«${text}»${ISOLATE_END}` : `${ISOLATE_START}${wholeName(text)}${ISOLATE_END}`;
}

/**
 * A long name quoted in an Arabic sentence, «⁨name⁩», with its marks moved inside its own direction,
 * ⁨«name»⁩, as `quotedName` writes a name that may wrap: an English name that runs onto a second line
 * then keeps «…» at its own two ends, rather than leaving one stranded in the middle of the Arabic
 * around it. A short name, kept on one line (`wholeName`), is left as it is.
 */
export function quoteMarksInside(text: string): string {
  return text.replace(/«\u2068([^\u2068\u2069]+)\u2069»/g, (match, name: string) => ([...name].length > WHOLE_UP_TO ? `\u2068«${name}»\u2069` : match));
}
