import { pluralRules } from './intl';

export type Locale = 'en' | 'ar';

export const LOCALES: readonly Locale[] = ['en', 'ar'];

export function direction(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Intl locale tags. Arabic uses Western digits by default (the norm in Gulf business documents)
 * and the Gregorian calendar (owner decision 5).
 */
export function intlTag(locale: Locale): string {
  return locale === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB';
}

/** A plural message. Arabic distinguishes zero, one, two, few, many and other. */
export type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** First Strong Isolate and Pop Directional Isolate: invisible marks that keep a run's own direction. */
export const FSI = '\u2068';
export const PDI = '\u2069';

/** A noun whose first «ال» is its own and no article: «لالتزام واحد», not «للتزام». */
const OWN_AL = /^ال(?:تزام|تماس|تقاء|تحاق|تفاف|تباس|تفات|ياس)/;

/**
 * «ب» or «ل» before what follows it. Before a figure, a quotation mark or a name in Latin letters it keeps its stroke,
 * «بـ3 أيام»; an Arabic word takes it joined, «بيوم واحد», «لثلاثة منها», and «ل» takes the place of the article's «ا», «للوزارة».
 */
function joinTo(letter: string, value: string): string {
  const inner = value.startsWith(FSI) && value.endsWith(PDI) && !STRONG_LTR.test(value) ? value.slice(1, -1) : value;
  if (!/^[\u0621-\u064A]/.test(inner)) return `${letter}\u0640${value}`;
  if (!letter.endsWith('ل') || !inner.startsWith('ال') || OWN_AL.test(inner)) return `${letter}${inner}`;
  // «اللجنة» is «للجنة»: three of them are never written.
  return `${letter}${inner.slice(inner.startsWith('الل') ? 2 : 1)}`;
}

/**
 * Whether a name comes apart in a sentence of the other language: words of its own language alone, with a number or a stop at either
 * end, which would read as the sentence's. "Release 2" before «3 أيام» reads "3 Release 2 أيام".
 */
const comesApart = (sentence: string, value: string): boolean => {
  const [own, other] = STRONG_RTL.test(sentence) ? [STRONG_RTL, STRONG_LTR] : [STRONG_LTR, STRONG_RTL];
  return own.test(sentence) && value.includes(' ') && other.test(value) && !own.test(value) && !value.includes(FSI) && !(other.test(value[0]!) && other.test(value.at(-1)!));
};

/**
 * Fills a message's placeholders. A name quoted «…» in an Arabic sentence is also isolated, so an
 * English task name keeps its own direction and never pulls the sentence's punctuation to the wrong
 * end of the line (UX-49), and so is one that would come apart there (`comesApart`). «بـ{…}» and
 * «لـ{…}» are joined to an Arabic word that comes in (`joinTo`).
 */
export function interpolate(template: string, params: Record<string, string | number> = {}): string {
  const sentence = template.replace(/\{\w+\}/g, '');
  const whole = (value: string) => (comesApart(sentence, value) ? `${FSI}${value}${PDI}` : value);
  return template.replace(/(^|[^\p{L}\p{M}])(و?[بل])\u0640\{(\w+)\}|(«)?\{(\w+)\}(»)?/gu, (match, before: string | undefined, letter: string | undefined, joined: string, open: string | undefined, key: string, close: string | undefined) => {
    if (letter) return joined in params ? `${before}${joinTo(letter, whole(String(params[joined])))}` : match;
    if (!(key in params)) return match;
    const value = String(params[key]);
    if (!(open && close)) return `${open ?? ''}${whole(value)}${close ?? ''}`;
    // A value already isolated (isolate below) is not marked twice.
    return value.startsWith(FSI) && value.endsWith(PDI) ? `«${value}»` : `«${FSI}${value}${PDI}»`;
  });
}

/** First strong isolate and pop directional isolate (the Unicode bidirectional algorithm, UAX #9). */
export const ISOLATE_START = '\u2068';
export const ISOLATE_END = '\u2069';

/**
 * Text set inside a sentence in the other language, such as an English contract quote in an Arabic
 * line, keeps its own direction. Without the marks the sentence's direction reorders its numbers and
 * stops: "10% on signature" in an Arabic line reads "on signature %10", and a quote's last full stop
 * jumps to its other end. The marks are invisible, and screen readers pass over them.
 */
export function isolate(text: string): string {
  return `${ISOLATE_START}${text}${ISOLATE_END}`;
}

/**
 * A sentence a person wrote, where it heads a page: without the full stop that ends it. A question mark or an ellipsis says
 * something and stays, and wherever the words are quoted they stay as they were written.
 */
export const asHeading = (words: string): string => words.trim().replace(/(?<!\.)[.。۔]$/u, '');

/** The marks that stand for a letter of either direction count as one: a sum in Arabic begins with it. */
const STRONG_RTL = /[\u0590-\u08FF\u200F\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const STRONG_LTR = /[A-Za-z\u00C0-\u024F\u200E]/;

/**
 * The direction of a piece of text: that of its first letter, or the fallback when it has none.
 * Letters inside an isolated part, such as a quote in the other language, do not count, as in the
 * Unicode bidirectional algorithm: an Arabic line that quotes an English clause stays an Arabic line.
 * The exports set each paragraph's direction by it, and the app each piece of people's own words, so
 * an English quote on an Arabic page wraps, and ends in its ellipsis, as English.
 */
export function textDirection(text: string, fallback: 'ltr' | 'rtl'): 'ltr' | 'rtl' {
  let depth = 0;
  for (const ch of text) {
    if (ch === ISOLATE_START) depth++;
    else if (ch === ISOLATE_END) depth = Math.max(0, depth - 1);
    else if (depth === 0 && STRONG_RTL.test(ch)) return 'rtl';
    else if (depth === 0 && STRONG_LTR.test(ch)) return 'ltr';
  }
  return fallback;
}

const ISOLATED = new RegExp(`${ISOLATE_START}[^${ISOLATE_START}${ISOLATE_END}]*${ISOLATE_END}`, 'g');
export const ARABIC_LETTER = /[\u0620-\u064a]/;

/**
 * The direction of a line that was written for a reader of `base`: a page's, a sheet's or a file's. A mark that it opens with
 * decides, as Arabic amounts carry one. For an Arabic reader a line with Arabic in it is a line of Arabic, also where it opens
 * with an English name ("Integration complete هو المَعلَم التالي"); its first letter alone would set the name at the wrong end.
 */
export function lineDirection(text: string, base: 'ltr' | 'rtl'): 'ltr' | 'rtl' {
  if (/^[\u200f\u061c]/.test(text)) return 'rtl';
  if (text.startsWith('\u200e')) return 'ltr';
  if (base === 'rtl' && ARABIC_LETTER.test(text.replace(ISOLATED, ''))) return 'rtl';
  return textDirection(text, base);
}

const isIsolated = (text: string) => text.startsWith(ISOLATE_START) && text.endsWith(ISOLATE_END) && splitIsolates(text).length === 1;

/**
 * A line of details joined with a middle dot: "Design · 28 Feb 2027 · Entered by Hana Aziz". When a
 * part runs in the other direction from the interface, such as an English name in an Arabic line,
 * every part is isolated, so the line keeps its parts in their order and each part keeps its own:
 * without the marks, the 28 of «28 فبراير 2027» joins the English word before it and the date is read
 * in two pieces. A line in one direction only is joined as it is.
 */
export function detailLine(locale: Locale, parts: readonly (string | null | undefined | false)[]): string {
  const shown = parts.filter((p): p is string => !!p);
  const base = direction(locale);
  const own = (p: string) => textDirection(p.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, ''), base);
  if (shown.every((p) => own(p) === base)) return shown.join(' · ');
  return shown.map((p) => (isIsolated(p) ? p : isolate(p))).join(' · ');
}

/**
 * A line split into its own words and the parts isolated in it (isolate above), in order, so a line
 * that must fit on one line can cut each isolated part at its own end, in its own direction.
 */
export function splitIsolates(text: string): { text: string; isolated: boolean }[] {
  const out: { text: string; isolated: boolean }[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === ISOLATE_START && depth === 0 && current) {
      out.push({ text: current, isolated: false });
      current = '';
    }
    current += ch;
    if (ch === ISOLATE_START) depth++;
    else if (ch === ISOLATE_END && depth > 0) {
      depth--;
      if (depth === 0) {
        out.push({ text: current, isolated: true });
        current = '';
      }
    }
  }
  if (current) out.push({ text: current, isolated: depth > 0 });
  return out;
}

/** Making a formatter costs many times what using it does, and a plan of several hundred rows writes thousands of dates: each is made once. */
function onceEach<K, T>(make: (key: K) => T): (key: K) => T {
  const made = new Map<K, T>();
  return (key) => {
    const had = made.get(key);
    if (had !== undefined) return had;
    const one = make(key);
    made.set(key, one);
    return one;
  };
}

const counting = onceEach((locale: Locale) => pluralRules(intlTag(locale)));
const numbers = onceEach((locale: Locale) => new Intl.NumberFormat(intlTag(locale)));
const percents = onceEach((locale: Locale) => new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 0 }));

export function pluralise(locale: Locale, message: Plural, count: number, params: Record<string, string | number> = {}): string {
  const rule = counting(locale).select(count);
  const template = message[rule] ?? message.other;
  return interpolate(template, { count: formatNumber(locale, count), ...params });
}

export function formatNumber(locale: Locale, value: number): string {
  return numbers(locale).format(value);
}

const DATE_STYLES: Record<'full' | 'long' | 'medium' | 'short' | 'month' | 'dayMonth', Intl.DateTimeFormatOptions> = {
  full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  short: { day: 'numeric', month: 'short' },
  month: { month: 'short' },
  /** "15 June", where the date beside it says the year. */
  dayMonth: { day: 'numeric', month: 'long' },
};

const storedDates = onceEach((locale: Locale) => onceEach((style: keyof typeof DATE_STYLES) => new Intl.DateTimeFormat(intlTag(locale), { ...DATE_STYLES[style], timeZone: 'UTC' })));

/** "21:40": a time of day, in 24 hours in both languages; the person's own clock, or the zone that is named. */
export const formatTime = (locale: Locale, at: Date | string, timeZone?: string): string => new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(at));

/**
 * Dates are calendar dates, shown as stored, so they are formatted in UTC. `local` uses the
 * person's own clock instead, for "now" moments such as Today's date line.
 */
export function formatDate(locale: Locale, value: Date | string, style: keyof typeof DATE_STYLES = 'medium', zone: 'stored' | 'local' = 'stored'): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  // The person's own clock can change its zone while the app is open, so that one is asked each time.
  const format = zone === 'stored' ? storedDates(locale)(style) : new Intl.DateTimeFormat(intlTag(locale), DATE_STYLES[style]);
  const text = format.format(date);
  return DATE_STYLES[style].month === 'short' ? shortMonths(locale, text) : text;
}

/** A month on an axis, and with `year` its year beside it, for where the year begins or a name would come again. */
export const axisMonth = (locale: Locale, on: string, year = false): string => `${formatDate(locale, on, 'month')}${year ? `\u00A0${on.slice(0, 4)}` : ''}`;

/**
 * A span of calendar dates written short: "14–25 March 2027" «14–25 مارس 2027» within a month,
 * "28 February – 11 March 2027" within a year, else both dates in full. The month and year are written
 * once where the two share them, so a narrow line never leaves "2027" on a line of its own twice.
 */
export function formatDateSpan(locale: Locale, from: string, to: string): string {
  if (from === to) return formatDate(locale, from, 'long');
  const part = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlTag(locale), { ...options, timeZone: 'UTC' }).format(new Date(value));
  if (from.slice(0, 7) === to.slice(0, 7)) return `${part(from, { day: 'numeric' })}–${formatDate(locale, to, 'long')}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${part(from, { day: 'numeric', month: 'long' })} – ${formatDate(locale, to, 'long')}`;
  return `${formatDate(locale, from, 'long')} – ${formatDate(locale, to, 'long')}`;
}

/**
 * A date written with short months, as every place in the product writes them: each English short
 * month has three letters, "Sep" beside "Aug", where British usage would write "Sept". For a date
 * formatted with `month: 'short'` outside formatDate.
 */
export function shortMonths(locale: Locale, text: string): string {
  return locale === 'en' ? text.replace(/\bSept\b/, 'Sep') : text;
}

/**
 * An amount held in whole minor units, with its grouping and every minor digit the currency has but
 * no currency: 40650000n halalas is "406,500.00", for a sentence that names its currency in words.
 */
export function formatAmountMinor(locale: Locale, minor: bigint | string, digits: number): string {
  const whole = BigInt(minor);
  const sign = whole < 0n ? '-' : '';
  const plain = (whole < 0n ? -whole : whole).toString().padStart(digits + 1, '0');
  const decimal = digits === 0 ? plain : `${plain.slice(0, -digits)}.${plain.slice(-digits)}`;
  return new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(`${sign}${decimal}` as Intl.StringNumericLiteral);
}

export function formatPercent(locale: Locale, fraction: number): string {
  return percents(locale).format(fraction);
}
