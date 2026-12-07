/** Reading and writing the plan's dates, lengths and links the way people type them. */
import { formatDate, formatPercent, FSI, interpolate, intlTag, PDI, pluralise, type Locale, type Messages, type Plural } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import type { PlanLink } from './data';
import { dayNumber, isoOf } from './scale';

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يوليو: 7, أغسطس: 8, اغسطس: 8, سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
};

/** Arabic-Indic and Persian digits to Western ones, so "٢٠٢٧-٠٢-٢١" reads too. */
function westernDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
}

// Arabic text fields slip in direction marks the person cannot see; they carry no meaning in a number.
const INVISIBLE = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

function valid(y: number, m: number, d: number): string | null {
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/** "2027-02-21", "21 Feb 2027", "21/2/2027" or "21 فبراير 2027" to "2027-02-21"; null when it is not a date. */
export function parseDay(input: string): string | null {
  const text = westernDigits(input.trim().toLowerCase()).replace(/[,،.]/g, ' ').replace(/\s+/g, ' ');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (m) return valid(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (m) return valid(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{1,2}) (\S+) (\d{4})$/.exec(text);
  if (m) {
    const month = MONTHS[m[2]!] ?? MONTHS[m[2]!.slice(0, 3)];
    return month ? valid(Number(m[3]), month, Number(m[1])) : null;
  }
  m = /^(\S+) (\d{1,2}) (\d{4})$/.exec(text);
  if (m) {
    const month = MONTHS[m[1]!] ?? MONTHS[m[1]!.slice(0, 3)];
    return month ? valid(Number(m[3]), month, Number(m[2])) : null;
  }
  return null;
}

/** "12", "12d" or "12 days" to 12; null otherwise. */
export function parseDuration(input: string): number | null {
  const m = /^(\d{1,4})\s*(d|days?|يوم|أيام|ايام)?$/i.exec(westernDigits(input.trim()));
  if (!m) return null;
  const n = Number(m[1]);
  return n <= 3650 ? n : null;
}

/**
 * A link's lag as typed: a whole number, negative for a lead ("-2"), with an optional "+". Arabic
 * digits and the typographic minus read too. Null when it is not such a number.
 */
export function parseLag(input: string): number | null {
  const text = westernDigits(input.replace(INVISIBLE, '').trim())
    .replace(/^[\u2212\u2012\u2013]/, '-')
    .replace(/^\+/, '');
  if (!text) return 0;
  const m = /^(-?)\s*(\d{1,4})$/.exec(text);
  if (!m) return null;
  const n = Number(m[2]);
  return m[1] && n > 0 ? -n : n;
}

/**
 * The length in working days that makes a task starting on `start` finish on `finish`. A finish on
 * a non-working day (a weekend or holiday) means the last working day before it, as in the grid.
 * Null when the finish comes before the start.
 */
export function durationToFinish(calendar: Pick<Calendar, 'workdaysBetween'>, start: string, finish: string): number | null {
  const length = calendar.workdaysBetween(start, isoOf(dayNumber(finish) + 1));
  return length < 1 ? null : length;
}

/** "0".."100" to a whole percent; null otherwise. */
export function parsePercent(input: string): number | null {
  const m = /^(\d{1,3})\s*%?$/.exec(westernDigits(input.trim()));
  if (!m) return null;
  const n = Number(m[1]);
  return n <= 100 ? n : null;
}

export function day(locale: Locale, iso: string, style: 'short' | 'medium' = 'medium'): string {
  return formatDate(locale, `${iso}T00:00:00Z`, style);
}

/** The Sunday that starts the week a date falls in, so something put off "this week" comes back the next. */
export function weekStart(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

/** "10 Jan", or "10 Jan 2028" outside this year: a date that fits a narrow column. */
export function dayCompact(locale: Locale, iso: string, today: string): string {
  // The year is left out when it is this year, and written in full otherwise: "10 يناير 27" reads
  // as a day number in Arabic (UX-70).
  const year = iso.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return new Intl.DateTimeFormat(intlTag(locale), { day: 'numeric', month: 'short', year, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

/** "10 Mar, 14:05": a moment on the person's own clock, such as when a comment was written. */
export function dateTime(locale: Locale, at: Date | string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(at));
}

/** The weekday's name; 0 is Sunday. */
export function weekdayName(locale: Locale, weekday: number): string {
  // 2023-01-01 was a Sunday.
  return new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + weekday)));
}

export function days(locale: Locale, m: Messages, count: number): string {
  return pluralise(locale, m.plan.days, count);
}

/** "Finish to start, wait 2 days" for a link, or "Finish to start, 2 days early" for a lead (a negative lag). */
export function linkLabel(locale: Locale, m: Messages, link: Pick<PlanLink, 'type' | 'lag' | 'lagUnit'>): string {
  const type = m.plan.linkTypes[link.type];
  if (link.lag === 0) return type;
  // The wording carries the direction, so the amount is always positive.
  const size = Math.abs(link.lag);
  const amount = link.lagUnit === '%' ? formatPercent(locale, size / 100) : pluralise(locale, m.plan.days, size);
  return interpolate(link.lag > 0 ? m.plan.linkWait : m.plan.linkLead, { type, amount });
}

/** "3FS+2d" style for one link, as the predecessors column writes it. */
export function linkCode(row: number, link: Pick<PlanLink, 'type' | 'lag' | 'lagUnit'>): string {
  const type = link.type === 'FS' && link.lag === 0 ? '' : link.type;
  const lag = link.lag === 0 ? '' : `${link.lag > 0 ? '+' : ''}${link.lag}${link.lagUnit === '%' ? '%' : 'd'}`;
  return `${row}${type}${lag}`;
}

const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LTR_LETTER = /[A-Za-z\u00C0-\u024F]/;
const NBSP = '\u00A0';

/**
 * Keeps a name's own direction apart from the sentence around it where the two differ: an English
 * name on an Arabic page, or an Arabic name on an English one (UX-49). A name in the page's own
 * direction needs no marks and gets none.
 */
export function isolate(locale: Locale, text: string): string {
  return (locale === 'ar' ? LTR_LETTER : RTL_LETTER).test(text) ? `${FSI}${text}${PDI}` : text;
}

/** A person's name in a sentence. On an Arabic page it also stays on one line, so "Rami Aoun" never splits. */
export function personName(locale: Locale, name: string): string {
  return isolate(locale, locale === 'ar' ? name.replace(/ +/g, NBSP) : name);
}

/**
 * Joins items the language's way: "A, B and C", or "A, B or C" for a choice. Arabic writes
 * "A، B وC": "و" attaches to a quoted name («A» و«B») and takes a space before a bare Latin one,
 * and a choice between items is joined with "أم".
 */
export function joinList(locale: Locale, items: string[], kind: 'and' | 'or' = 'and'): string {
  if (items.length < 2) return items.join('');
  if (locale === 'ar') {
    const head = items.slice(0, -1).join('، ');
    const last = items[items.length - 1]!;
    if (kind === 'or') return `${head} أم ${last}`;
    return `${head} و${new RegExp(`^${FSI}?[A-Za-z0-9]`).test(last) ? ' ' : ''}${last}`;
  }
  if (typeof Intl.ListFormat === 'function') return new Intl.ListFormat(intlTag(locale), { style: 'long', type: kind === 'or' ? 'disjunction' : 'conjunction' }).format(items);
  return `${items.slice(0, -1).join(', ')} ${kind === 'or' ? 'or' : 'and'} ${items[items.length - 1]}`;
}

/** People's names in a sentence: "Layla, Omar and Sara". */
export function names(locale: Locale, list: string[]): string {
  return joinList(locale, list.map((name) => personName(locale, name)));
}

/** A task or commitment named inside a sentence: quoted «…» and isolated on an Arabic page, as it is in English. */
export function taskName(locale: Locale, name: string): string {
  return locale === 'ar' ? `«${FSI}${name}${PDI}»` : name;
}

/** Task names in a sentence: «A» و«B» in Arabic, "A and B" in English; `or` for a choice between them. */
export function taskNames(locale: Locale, list: string[], kind: 'and' | 'or' = 'and'): string {
  return joinList(locale, list.map((name) => taskName(locale, name)), kind);
}

/**
 * "1 of them at risk", counted out of a total. Out of exactly two, Arabic says "of the two" (منهما),
 * not "of them" (منها), so the wording for two is chosen then (UX-70).
 */
export function countOf(locale: Locale, words: { of: Plural; ofTwo: Plural }, count: number, total: number): string {
  return pluralise(locale, total === 2 ? words.ofTwo : words.of, count);
}

export { interpolate };

