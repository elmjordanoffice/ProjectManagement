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
const NUMERIC_DMY = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/g;
const ISO = /(\d{4})-(\d{2})-(\d{2})/g;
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
 * Gregorian dates written in the text, as ISO dates. Numeric dates are read day first, as in
 * Saudi and most Gulf contracts. Hijri dates are not converted, so an item dated from a Hijri
 * date is marked for confirmation rather than trusted.
 */
export function datesIn(text: string): Set<string> {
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
  for (const m of plain.matchAll(ISO)) add(m, iso(Number(m[1]), Number(m[2]), Number(m[3])));
  for (const m of plain.matchAll(NUMERIC_DMY)) add(m, iso(Number(m[3]), Number(m[2]), Number(m[1])));
  return found;
}

/**
 * Whether an ISO date appears in any of the texts. A date before 1900 never does: it is a Hijri date
 * put where a Gregorian one belongs, whether or not the text marks it as Hijri.
 */
export function dateAppears(value: string, texts: string[]): boolean {
  if (Number(value.slice(0, 4)) < EARLIEST_GREGORIAN_YEAR) return false;
  return texts.some((t) => datesIn(t).has(value));
}
