/**
 * Checks that the numbers and dates in an extracted item appear in the text it quotes. A value that
 * cannot be found there is not trusted: the item is marked as needing the PM's confirmation.
 */
import { asciiDigits } from './text';

/** Every number written with digits in the text, as a plain decimal string: "4,800,000" → "4800000", "٠٫٥" → "0.5". */
export function numbersIn(text: string): Set<string> {
  const plain = asciiDigits(text).replace(/٫/g, '.').replace(/٬/g, ',');
  const found = new Set<string>();
  for (const m of plain.matchAll(/\d+(?:[,  ]\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?/g)) {
    const value = m[0].replace(/[,  ]/g, '');
    found.add(canonicalNumber(value));
  }
  return found;
}

function canonicalNumber(value: string): string {
  if (!value.includes('.')) return String(Number(value));
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : value;
}

/** Whether a number appears, written with digits, in any of the texts. */
export function numberAppears(value: number, texts: string[]): boolean {
  const wanted = canonicalNumber(String(value));
  return texts.some((t) => numbersIn(t).has(wanted));
}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, إبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يونيه: 6, يوليو: 7, يوليه: 7, أغسطس: 8, اغسطس: 8,
  سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
  'كانون الثاني': 1, شباط: 2, آذار: 3, نيسان: 4, أيار: 5, حزيران: 6, تموز: 7, آب: 8, أيلول: 9, 'تشرين الأول': 10, 'تشرين الثاني': 11, 'كانون الأول': 12,
};

const MONTH_NAMES = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const DAY_MONTH_YEAR = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_NAMES})\\.?,?\\s+(\\d{4})`, 'giu');
const MONTH_DAY_YEAR = new RegExp(`(${MONTH_NAMES})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, 'giu');
/** "3-Mar-2027" and "03-MAR-27": as drawing sheets and tables of particulars write it. */
const JOINED_BY_DASHES = new RegExp(`(?<!\\d)(\\d{1,2})[-‐‑–](${MONTH_NAMES})[-‐‑–](\\d{4}|\\d{2})(?!\\d)`, 'giu');
const joined = (m: RegExpMatchArray) => iso(Number(m[3]!.length === 2 ? `20${m[3]}` : m[3]), MONTHS[m[2]!.toLowerCase()]!, Number(m[1]));
// A tender's number ("4417/12/2027") holds no day.
const IN_FIGURES = /(?<!\d)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?!\d)/g;
const ISO = /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g;

/** Which stands first in a day written in figures alone: "05/06/2027" is 5 June or 6 May. */
export const DAY_ORDERS = ['day_first', 'month_first'] as const;
export type DayOrder = (typeof DAY_ORDERS)[number];

/** A day in figures as each order reads it, null where there is no such day. */
const readings = (m: RegExpMatchArray): Record<DayOrder, string | null> => ({
  day_first: iso(Number(m[3]), Number(m[2]), Number(m[1])),
  month_first: iso(Number(m[3]), Number(m[1]), Number(m[2])),
});

/** The day it is whichever order the text writes: "31/03/2027", "03/31/2027" and "05/05/2027". Null where the order decides. */
function onlyReading(m: RegExpMatchArray): string | null {
  const { day_first: day, month_first: month } = readings(m);
  return day && month && day !== month ? null : (day ?? month);
}

/**
 * The Hijri mark that can follow a date, with or without a space: "هـ", "هجري" or "هجرية",
 * "للهجرة", or a lone "ه". Unicode-aware, because `\b` does not see where an Arabic word ends.
 */
const HIJRI_MARK = /^\s?(?:هـ|هجري|للهجرة|ه(?![\p{L}\p{M}]))/u;
/**
 * Hijri years now in use are in the 1400s, and the contracts this app reads are not dated before
 * 1900 in the Gregorian calendar. A date with an earlier year is a Hijri date, however it is written.
 */
const EARLIEST_GREGORIAN_YEAR = 1900;

function iso(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Gregorian dates written in the text, as ISO dates. Where nothing says how the text writes a day in figures, one that can
 * be read two ways is read day first, as in Saudi and most Gulf contracts. Hijri dates are not converted, so an item dated from a Hijri
 * date is marked for confirmation rather than trusted.
 */
export function datesIn(text: string, order: DayOrder = 'day_first'): Set<string> {
  // NFKC turns Arabic presentation forms, which some PDFs and fonts produce ("ﻫـ"), into the
  // ordinary letters the month names and the Hijri mark are written with.
  const plain = asciiDigits(text.normalize('NFKC')).replace(/\s+/g, ' ');
  const found = new Set<string>();
  // A date followed by a Hijri mark is a Hijri date in any of the forms below, so it is never read
  // as Gregorian, whichever way round it is written.
  const hijri = (m: RegExpMatchArray) => HIJRI_MARK.test(plain.slice(m.index! + m[0].length));
  const add = (m: RegExpMatchArray, v: string | null) => v && !hijri(m) && found.add(v);
  for (const m of plain.matchAll(DAY_MONTH_YEAR)) add(m, iso(Number(m[3]), MONTHS[m[2]!.toLowerCase()]!, Number(m[1])));
  for (const m of plain.matchAll(MONTH_DAY_YEAR)) add(m, iso(Number(m[3]), MONTHS[m[1]!.toLowerCase()]!, Number(m[2])));
  for (const m of plain.matchAll(JOINED_BY_DASHES)) add(m, joined(m));
  for (const m of plain.matchAll(ISO)) add(m, iso(Number(m[1]), Number(m[2]), Number(m[3])));
  for (const m of plain.matchAll(IN_FIGURES)) add(m, onlyReading(m) ?? readings(m)[order]);
  return found;
}

/**
 * A month's name in a day and month written without a year. English names count only with a capital,
 * as dates are written, so the word "may" is never read as May.
 */
const PARTIAL_MONTH_NAMES = Object.keys(MONTHS)
  .map((name) => (/^[a-z]/.test(name) ? name.charAt(0).toUpperCase() + name.slice(1) : name))
  .sort((a, b) => b.length - a.length)
  .join('|');
const DAY_MONTH = new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${PARTIAL_MONTH_NAMES})(?![\\p{L}\\p{M}])`, 'gu');
const MONTH_DAY = new RegExp(`(?<![\\p{L}\\p{M}])(${PARTIAL_MONTH_NAMES})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)`, 'gu');

/** A text as the date patterns read it: Arabic presentation forms as plain letters, Eastern Arabic digits as ASCII, one space between words. */
const datePlain = (text: string) => asciiDigits(text.normalize('NFKC')).replace(/\s+/g, ' ');

/** Where something stands in a text, from its first letter to just after its last. */
type Span = [number, number];

/**
 * Where the dates of a plain text stand: the Gregorian ones with their value, those in figures that can be read two ways
 * with both, the ones marked Hijri, and the dates written without a year outside the Gregorian ones, as "MM-DD".
 */
function dateSpans(
  plain: string,
  order: DayOrder | null,
): { spans: Span[]; whole: { at: Span; value: string }[]; figures: { at: Span; either: [string, string] }[]; marked: Span[]; never: Span[]; dayMonths: { at: Span; value: string }[] } {
  const whole: { at: Span; value: string }[] = [];
  const marked: Span[] = [];
  /** Clear, and no day of any month: "31/04/2027". */
  const never: Span[] = [];
  const hijri = (m: RegExpMatchArray) => HIJRI_MARK.test(plain.slice(m.index! + m[0].length));
  const full = (m: RegExpMatchArray, v: string | null) => {
    const at: Span = [m.index!, m.index! + m[0].length];
    if (v && hijri(m)) marked.push(at);
    else if (v) whole.push({ at, value: v });
    else never.push(at);
  };
  for (const m of plain.matchAll(DAY_MONTH_YEAR)) full(m, iso(Number(m[3]), MONTHS[m[2]!.toLowerCase()]!, Number(m[1])));
  for (const m of plain.matchAll(MONTH_DAY_YEAR)) full(m, iso(Number(m[3]), MONTHS[m[1]!.toLowerCase()]!, Number(m[2])));
  for (const m of plain.matchAll(JOINED_BY_DASHES)) full(m, joined(m));
  for (const m of plain.matchAll(ISO)) full(m, iso(Number(m[1]), Number(m[2]), Number(m[3])));
  const figures: { at: Span; either: [string, string] }[] = [];
  for (const m of plain.matchAll(IN_FIGURES)) {
    const { day_first: day, month_first: month } = readings(m);
    const on = onlyReading(m) ?? (order && readings(m)[order]);
    if (on || !day || !month || hijri(m) || Number(m[3]) < EARLIEST_GREGORIAN_YEAR) full(m, on ?? day);
    else figures.push({ at: [m.index, m.index + m[0].length], either: [day, month] });
  }
  const spans = [...whole, ...figures].map((d) => d.at);
  const inFull = (from: number, to: number) => spans.some(([a, b]) => from < b && to > a);
  const dayMonths: { at: Span; value: string }[] = [];
  const partial = (m: RegExpMatchArray, month: string, day: string) => {
    const at: Span = [m.index!, m.index! + m[0].length];
    // A leap year, so 29 February is a day and month like any other.
    const valid = iso(2000, MONTHS[month.toLowerCase()]!, Number(day));
    if (valid && !inFull(at[0], at[1]) && !hijri(m)) dayMonths.push({ at, value: valid.slice(5) });
  };
  for (const m of plain.matchAll(DAY_MONTH)) partial(m, m[2]!, m[1]!);
  for (const m of plain.matchAll(MONTH_DAY)) partial(m, m[1]!, m[2]!);
  return { spans, whole, figures, marked, never, dayMonths };
}

/** The order that a text's own days in figures show: "31/03/2027" can be read one way only. None where they show none, or both. */
function orderShown(text: string): DayOrder | null {
  const shown = new Set<DayOrder>();
  const plain = asciiDigits(text);
  for (const m of plain.matchAll(IN_FIGURES)) {
    const { day_first: day, month_first: month } = readings(m);
    if (!day === !month || Number(m[3]) < EARLIEST_GREGORIAN_YEAR || HIJRI_MARK.test(plain.slice(m.index + m[0].length))) continue;
    shown.add(day ? 'day_first' : 'month_first');
  }
  return shown.size === 1 ? [...shown][0]! : null;
}

/**
 * The order in which each document of one contract writes a day in figures: as its own days show it, or else as those of the other
 * documents do. Where none does, it is what somebody answered, and null until then: nothing takes one of the two for certain.
 */
export function dayOrders(texts: readonly string[], answered: DayOrder | null = null): (DayOrder | null)[] {
  const own = texts.map(orderShown);
  const all = new Set(own.filter((o) => o !== null));
  const shared = all.size === 1 ? [...all][0]! : null;
  return own.map((o) => o ?? shared ?? answered);
}

/**
 * The days and months written without a year ("26 December", "December 26", «26 ديسمبر»), as
 * "MM-DD". A day and month that is part of a whole date is read with that date, not here.
 */
export function dayMonthsIn(text: string): Set<string> {
  return new Set(dateSpans(datePlain(text), 'day_first').dayMonths.map((d) => d.value));
}

/**
 * The numbers written in a text outside its dates, whole or without a year: a date's day, month and
 * year are not figures of their own. A date marked Hijri is not read as one, so its figures stay
 * numbers and are checked as numbers.
 */
export function numbersOutsideDates(text: string): Set<string> {
  const plain = datePlain(text);
  const { spans, dayMonths } = dateSpans(plain, 'day_first');
  const blank = [...spans, ...dayMonths.map((d) => d.at)];
  let out = '';
  for (let i = 0; i < plain.length; i++) out += blank.some(([a, b]) => i >= a && i < b) ? ' ' : plain[i];
  return numbersIn(out);
}

/** The numbers a text gives on their own, without those in its dates and those in a clause's or a milestone's name ("M4", "clause 8.2"). */
export const numbersGiven = (text: string): Set<string> => numbersOutsideDates(text.replace(/(?<![\p{L}\p{N}])(?:\p{Lu}-?\d+(?:\.\d+)*|(?:clauses?|sections?|annex|البند|بند|المادة|الفقرة)\s+[\d٠-٩]+(?:[.-][\d٠-٩]+)*)/giu, ' '));

/**
 * Whether an ISO date appears in any of the texts. A date before 1900 never does: it is a Hijri date
 * put where a Gregorian one belongs, whether or not the text marks it as Hijri.
 */
export function dateAppears(value: string, texts: string[], order: DayOrder = 'day_first'): boolean {
  if (Number(value.slice(0, 4)) < EARLIEST_GREGORIAN_YEAR) return false;
  return texts.some((t) => datesIn(t, order).has(value));
}

/** The Hijri months, as contracts write them in either language. */
const HIJRI_MONTHS = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الاول', 'ربيع الآخر', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الآخرة', 'جمادى الثانية', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذي القعدة', 'ذو الحجة', 'ذي الحجة',
  'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaaban', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah',
]
  .sort((a, b) => b.length - a.length)
  .join('|');
const HIJRI_DATE = new RegExp(`\\d{1,2}\\s+(?:من\\s+)?(?:${HIJRI_MONTHS}),?\\s+\\d{4}`, 'giu');

/** Between the parts of a date: a stroke, a point, a comma, and the few words that stand there. */
const BETWEEN = "(?:[\\s.,،/()'’‐‑–-]|(?<!\\p{L})(?:of|in|the|day|year|month|من|شهر|عام|سنة|لعام|لسنة)(?!\\p{L}))";
const ANY_MONTH = `(?<!\\p{L})(?:${MONTH_NAMES}|${HIJRI_MONTHS})(?!\\p{L})`;
const DAY = '(?<!\\d)(?:0?[1-9]|[12]\\d|3[01])(?!\\d)(?:st|nd|rd|th)?';
const YEAR = '(?<!\\d)(?:13|14|19|20)\\d\\d(?!\\d)';
/**
 * What looks like a date: a day, a month's name and a year in any order, or three groups of figures with a year among them. A year of
 * two figures counts where nothing else is written so: "3/Mar/27", "5/6/27", "05.06.27". A clause ("12.4.21") has no nought before it.
 */
const LOOKS_LIKE_A_DATE = [
  // Some name the month twice: "3 مارس (آذار) 2027".
  new RegExp(`${DAY}${BETWEEN}{1,12}?${ANY_MONTH}(?:${BETWEEN}{1,3}?${ANY_MONTH})?${BETWEEN}{1,12}?${YEAR}`, 'giu'),
  new RegExp(`${ANY_MONTH}${BETWEEN}{1,4}?${DAY}${BETWEEN}{1,12}?${YEAR}`, 'giu'),
  new RegExp(`${YEAR}${BETWEEN}{1,6}?(?:${ANY_MONTH}${BETWEEN}{1,4}?${DAY}|${DAY}${BETWEEN}{1,4}?${ANY_MONTH})`, 'giu'),
  new RegExp(`${DAY}[\\s./‐‑–-]?${ANY_MONTH}(?:[./‐‑–-]|\\s?['’])\\d{2}(?!\\d)`, 'giu'),
  /(?<![\d/.,A-Za-z-]|\d\s)\d{1,2}\s?([/.-])\s?\d{1,2}\s?\1\s?(?:13|14|19|20)\d\d(?!\d|[/.,-]\d)/gu,
  /(?<![\d/.,A-Za-z-]|\d\s)(?:13|14|19|20)\d\d\s?([/.-])\s?\d{1,2}\s?\1\s?\d{1,2}(?!\d|[/.,-]\d)/gu,
  /(?<![\d/.,A-Za-z-]|\d\s)(?:\d{1,2}([/-])\d{1,2}\1|0\d\.\d{1,2}\.|\d{1,2}\.0\d\.)[2-4]\d(?!\d|[/.,-]\d)/gu,
];
/**
 * A month of a year that something is due in, with no day: "by the end of June 2027", «قبل نهاية شهر يونيو من عام 2027». Only after the
 * words that make it a limit, because a month alone is mostly the name of a report or of a price list. Only so many words may stand between:
 * without an end to them, a paragraph that says nothing but "end" is read through again from each of its words.
 */
const MONTH_WITH_NO_DAY = [
  new RegExp(`(?<!\\p{L})(?:by|before|during|no later than|not later than|end)(?:\\s+(?:the|end|of|month)){0,8}\\s+${ANY_MONTH}\\.?,?\\s+(?:of\\s+)?${YEAR}`, 'giu'),
  new RegExp(`(?<!\\p{L})[وف]?(?:ب?نهاية|قبل|خلال|أقصاه|أقصاها)(?:\\s+(?:نهاية|شهر)){0,8}\\s+${ANY_MONTH}(?:\\s+(?:من|عام|سنة)){0,4}\\s+${YEAR}`, 'gu'),
];
/** Where in those words the time itself begins: "end of June 2027", or "June 2027". */
const ITS_TIME = new RegExp(`(?<!\\p{L})(?:end\\s|[وف]?ب?نهاية\\s)|${ANY_MONTH}`, 'iu');
/** Whether figures alone can be a day at all: "45/60/2027" is none. */
const canBeADay = (date: string) => !/^[\d\s./-]+$/u.test(date) || (date.match(/\d+/g) ?? []).filter((n) => n.length < 3 && Number(n) >= 1 && Number(n) <= 31).length >= 2;
const IN_HIJRI = new RegExp(`(?<!\\d)1[34]\\d\\d(?!\\d)|${HIJRI_MONTHS}`, 'iu');

export type OpenBecause = 'two_ways' | 'no_such_day' | 'no_day' | 'unread';

/** A date as a document writes it, with the words around it that say what it is for. */
export interface WrittenDate {
  /** The day, or null for a Hijri date, which is never converted, and for one that is left open. */
  on: string | null;
  /** The two days that one in figures can be read as, the day first and the month first. Null for every other date. */
  either: [string, string] | null;
  /**
   * Why it is left open: it can be read two ways; it is clear and there is no such day ("31/04/2027"); it is a month without a day ("by the
   * end of June 2027"); or it looks like a date and none of the forms that are read is its own ("the 3rd day of March 2027").
   */
  open: OpenBecause | null;
  /** Its sentence in the text, from its first letter to just after its last. */
  start: number;
  end: number;
  /** The date itself in the text. */
  at: Span;
  /** Whether words of its sentence were left out before it, and after it. */
  cut: [boolean, boolean];
}

/** Longer than this, a sentence is cut to the words around its date. */
const LONGEST_SENTENCE = 140;
/** Where one sentence ends and the next begins. A point after a shortened word ("No. 5", "Art. 3", "Co. Ltd") or a letter ends none. */
const SENTENCE_END = /\n+|[؛;؟?!]\s+|(?<!(?<![\p{L}\p{M}\d])(?:\p{L}|Nos?|Art|Co|Ltd|Inc|Mrs?|Ms|Dr|St|cl|art|no|approx))\.\s+/gu;

/** The sentence that holds a span, without the space around it, cut between words where it is long. */
function sentenceAt(text: string, [from, to]: Span): Pick<WrittenDate, 'start' | 'end' | 'cut'> {
  let start = 0;
  let end = text.length;
  for (const m of text.matchAll(SENTENCE_END)) {
    // A stop belongs to the sentence it ends, a line's end to none.
    const stop = m[0].startsWith('\n') ? m.index : m.index + 1;
    if (stop <= from) start = m.index + m[0].length;
    else if (m.index >= to) {
      end = stop;
      break;
    }
  }
  const cut: [boolean, boolean] = [false, false];
  if (end - start > LONGEST_SENTENCE) {
    const spare = Math.max(0, LONGEST_SENTENCE - (to - from));
    // What a date is for mostly stands before it, so most of the room goes there; room left over goes to the other side.
    const after = Math.min(end - to, Math.max(Math.floor(spare / 3), spare - (from - start)));
    const before = Math.min(from - start, spare - after);
    const space = (at: number, back: boolean) => (back ? text.lastIndexOf(' ', at) : text.indexOf(' ', at));
    if (from - before > start) [start, cut[0]] = [Math.min(from, space(from - before, false) + 1), true];
    if (to + after < end) [end, cut[1]] = [Math.max(to, space(to + after, true)), true];
  }
  while (start < from && /\s/.test(text[start]!)) start++;
  while (end > to && /\s/.test(text[end - 1]!)) end--;
  return { start, end, cut };
}

/**
 * Every date written whole in a text as the parsers store it (`cleanText`), in the order they stand, each with its
 * sentence: what a contract says of its own days before anybody has read it. `order` is how its document writes a day in
 * figures (`dayOrders`); without one, a day that can be read two ways is given both ways and as neither. What only looks like a date
 * is given too, as left open, so a form that nobody thought of is seen and not passed over.
 */
export function writtenDates(text: string, order: DayOrder | null = null): WrittenDate[] {
  const plain = asciiDigits(text);
  const { whole, figures, marked, never } = dateSpans(plain, order);
  const old = whole.filter((d) => Number(d.value.slice(0, 4)) < EARLIEST_GREGORIAN_YEAR);
  const named = [...plain.matchAll(HIJRI_DATE)].map((m): Span => [m.index, m.index + m[0].length]);
  const taken: Span[] = [...whole, ...figures].map((d) => d.at);
  const apart = (at: Span, from: readonly Span[]) => !from.some(([a, b]) => at[0] < b && at[1] > a);
  const found = (forms: readonly RegExp[], from: (words: string) => number, because: (at: Span) => OpenBecause) =>
    forms.flatMap((form) => [...plain.matchAll(form)].map((m) => {
      const at: Span = [m.index + from(m[0]), m.index + m[0].length];
      return { at, open: because(at), old: IN_HIJRI.test(m[0]) || HIJRI_MARK.test(plain.slice(at[1])), can: canBeADay(m[0]) };
    }));
  const looks = [
    ...found(LOOKS_LIKE_A_DATE, () => 0, (at) => (apart(at, never) ? 'unread' : 'no_such_day')),
    ...found(MONTH_WITH_NO_DAY, (words) => ITS_TIME.exec(words)!.index, () => 'no_day'),
  ]
    .filter((d) => d.can && apart(d.at, [...taken, ...marked, ...named]))
    .sort((a, b) => a.at[0] - b.at[0])
    .filter((d, i, all) => apart(d.at, all.slice(0, i).map((other) => other.at)));
  const hijri = [...marked, ...old.map((d) => d.at), ...named, ...looks.filter((d) => d.old).map((d) => d.at)].sort((a, b) => a[0] - b[0]).filter((at, i, all) => apart(at, all.slice(0, i)));
  return [
    ...whole.filter((d) => !old.includes(d)).map((d): Pick<WrittenDate, 'on' | 'either' | 'open' | 'at'> => ({ on: d.value, either: null, open: null, at: d.at })),
    ...figures.map(({ at, either }) => ({ on: null, either, open: 'two_ways' as const, at })),
    ...looks.filter((d) => !d.old).map(({ at, open }) => ({ on: null, either: null, open, at })),
    ...hijri.map((at) => ({ on: null, either: null, open: null, at })),
  ]
    .sort((a, b) => a.at[0] - b.at[0])
    .map((d) => ({ ...d, ...sentenceAt(text, d.at) }));
}
