/**
 * How a line of words is set in the new look (docs/ui/house-style.md sections 4 and 14): what never parts at the end of
 * a line, and which parts of it are written in the other language and so stand apart in their own letters.
 */
import { ISOLATE_END, ISOLATE_START, splitIsolates, textDirection, direction, type Locale } from './format';

const NBSP = '\u00A0';
const WORD_JOINER = '\u2060';

const MONTHS =
  'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|' +
  'يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر';
const UNITS =
  'working days?|days?|weeks?|months?|years?|hours?|minutes?|million|' +
  'أيام عمل|يوم عمل|يومًا|يوم|أيام|أسبوعًا|أسبوع|أسابيع|شهرًا|شهر|أشهر|سنة|سنوات|ساعة|ساعات|دقيقة|دقائق|مليون ريال|مليون|ريال';
/** What the word after it must not begin inside: «يوم» is a unit, the «يوم» of «يومي» is not. */
const WORD_END = '(?![A-Za-z\\u0621-\\u064A])';

const DATE = new RegExp(`(\\d) (${MONTHS})${WORD_END}(?: (\\d{4}))?`, 'g');
const MONTH_AND_YEAR = new RegExp(`(${MONTHS})[ ${NBSP}](\\d{4})(?!\\d)`, 'g');
const AMOUNT = new RegExp(`(\\d) (${UNITS})${WORD_END}`, 'g');
const REFERENCE = /(Clause|Annex|البند|الملحق|SAR|USD|AED) (?=[\dA-Z])/g;
const PART_OF_ANNEX = /((?:Annex|الملحق)\u00A0[A-Z][,،]) (?=[\dA-Z]|البند)/g;
const EITHER = /(\d) (or|أو) (?=\d)/g;

/** A word with a hyphen in it, and what it is written among up to the next space. Each is looked for from where a word starts, so a long one is gone through once. */
const HYPHENED = /(?<![\p{L}\p{M}\p{N}])[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)+/gu;
/** An address or a file's name is copied as it stands, so nothing is put into it. */
const ADDRESS = /:\/\/|@|^\/|[\p{L}\p{N}]\.\p{L}{2,}/u;
/** A word with more letters than this may part at its hyphen: on a phone it has no line it could stand on whole. */
const WHOLE_UP_TO = 16;

/** "Go-live", "kick-off" and "CR-1" stay whole: a browser breaks a line after any hyphen. */
export const holdHyphens = (text: string): string =>
  text.replace(/(?<!\S)\S*-\S*/g, (written) => (ADDRESS.test(written) ? written : written.replace(HYPHENED, (word) => (word.length > WHOLE_UP_TO ? word : word.replaceAll('-', `-${WORD_JOINER}`)))));

/**
 * A line with what belongs together held together: a number and its unit, a day, its month and its year, a currency and
 * its amount, a clause and its number, two numbers that are one doubt, and a word with a hyphen in it. Every line a
 * person reads goes through it, so a date never ends one line and starts the next. `yearApart`: with very large letters on
 * a phone "5 September 2027" is wider than the line, so there its year may start the next. The dot between two things ends
 * the first one's line and never starts the next.
 */
export function keepTogether(text: string, yearApart = false): string {
  return holdHyphens(text)
    .replace(DATE, (_, day: string, month: string, year?: string) => `${day}${NBSP}${month}${year ? ` ${year}` : ''}`)
    // Some dates come with their year held already.
    .replace(MONTH_AND_YEAR, `$1${yearApart ? ' ' : NBSP}$2`)
    .replace(EITHER, `$1${NBSP}$2${NBSP}`)
    .replace(AMOUNT, (_, figure: string, unit: string) => `${figure}${NBSP}${unit.replaceAll(' ', NBSP)}`)
    .replace(REFERENCE, `$1${NBSP}`)
    .replace(PART_OF_ANNEX, `$1${NBSP}`)
    .replace(/ (?=· )/g, NBSP);
}

/** An email address or a web address, as far as it goes without a space or a mark around it. */
const ADDRESSES = /(?:https?:\/\/|www\.)[^\s«»()\u2066-\u2069]+|(?<![^\s@«»()\u2066-\u2069])[^\s@«»()\u2066-\u2069]+@[^\s@«»()\u2066-\u2069]+/g;

/**
 * A text in the parts that a line may end between: an address breaks after its dot, its @ or its slash, and nowhere else.
 * A text with no address in it is one part.
 */
export function addressParts(text: string): string[] {
  if (!/@|\/\/|www\./.test(text)) return [text];
  const ends = [...text.matchAll(ADDRESSES)].flatMap(({ 0: address, index }) => [...address.matchAll(/[.@/](?=[^.@/])/g)].map((at) => index + at.index + 1));
  return [0, ...ends].map((from, i) => text.slice(from, ends[i]));
}

const LATIN = 'A-Za-z\\u00C0-\\u024F';
const ARABIC = '\\u0621-\\u065F\\u066E-\\u06D3\\u06FA-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFC';
/** Words of one alphabet: a word holds a letter of it, and numbers or an "&" count only between two such words, so a date after a name stays the sentence's own. */
const wordsIn = (letters: string) => {
  const word = `[\\d${letters}]*[${letters}](?:[\\d${letters}.'’&/+@\\u2060-]*[\\d${letters}])?`;
  return new RegExp(`${word}(?:[ \\u00A0]+(?:[\\d&–-]+[ \\u00A0]+)*${word})*`, 'g');
};
const OTHER: Record<Locale, RegExp> = { ar: wordsIn(LATIN), en: wordsIn(ARABIC) };
/** What shows that a line is the reader's own though its words are not: a letter of their language, or a mark that stands between two things it names or before one. */
const OWN: Record<Locale, RegExp> = { ar: new RegExp(`[${ARABIC}·•→←|،؛]|:\\s*$`), en: new RegExp(`[${LATIN}·•→←|,;]|:\\s*$`) };

export interface ScriptRun {
  text: string;
  /** The letters it is set in. */
  script: Locale;
  /** Whether it stands apart from the line, keeping its own direction. */
  apart: boolean;
}

/**
 * A line in the reader's language, taken apart where it changes to the other one: a client's English name in an Arabic
 * sentence. Each such part keeps its own letters and direction. A part isolated already (`isolate`, `isolateName`)
 * stands apart as it was given, without its marks, since how it is held apart is up to whoever draws it. A line with
 * nothing of the reader's language in it is one name, with the numbers and the stop it begins or ends with: "2027
 * Holidays from 16 to 20 May" would come apart around its words and read "May 20 to 16 Holidays from 2027".
 */
export function scriptRuns(locale: Locale, text: string): ScriptRun[] {
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  if (text.search(OTHER[locale]) >= 0 && !text.includes(ISOLATE_START) && !OWN[locale].test(text)) {
    // The room beside it is the line's.
    const [before, name, after] = [text.match(/^\s*/)![0], text.trim(), text.match(/\s*$/)![0]];
    return [...(before ? [{ text: before, script: locale, apart: false }] : []), { text: name, script: other, apart: true }, ...(after ? [{ text: after, script: locale, apart: false }] : [])];
  }
  return splitIsolates(text).flatMap(({ text: part, isolated }): ScriptRun[] => {
    if (isolated) {
      const plain = part.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '');
      return plain ? [{ text: plain, script: textDirection(plain, direction(locale)) === 'rtl' ? 'ar' : 'en', apart: true }] : [];
    }
    const runs: ScriptRun[] = [];
    let from = 0;
    for (const found of part.matchAll(OTHER[locale])) {
      if (found.index > from) runs.push({ text: part.slice(from, found.index), script: locale, apart: false });
      runs.push({ text: found[0], script: other, apart: true });
      from = found.index + found[0].length;
    }
    if (from < part.length) runs.push({ text: part.slice(from), script: locale, apart: false });
    return runs;
  });
}
