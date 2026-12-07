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

/**
 * Fills a message's placeholders. A name quoted «…» in an Arabic sentence is also isolated, so an
 * English task name keeps its own direction and never pulls the sentence's punctuation to the wrong
 * end of the line (UX-49).
 */
export function interpolate(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/(«)?\{(\w+)\}(»)?/g, (match, open: string | undefined, key: string, close: string | undefined) => {
    if (!(key in params)) return match;
    const value = String(params[key]);
    return open && close ? `«${FSI}${value}${PDI}»` : `${open ?? ''}${value}${close ?? ''}`;
  });
}

export function pluralise(locale: Locale, message: Plural, count: number, params: Record<string, string | number> = {}): string {
  const rule = new Intl.PluralRules(intlTag(locale)).select(count);
  const template = message[rule] ?? message.other;
  return interpolate(template, { count: formatNumber(locale, count), ...params });
}

export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(intlTag(locale)).format(value);
}

const DATE_STYLES: Record<'full' | 'long' | 'medium' | 'short' | 'month', Intl.DateTimeFormatOptions> = {
  full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  short: { day: 'numeric', month: 'short' },
  month: { month: 'short' },
};

/**
 * Dates are calendar dates, shown as stored, so they are formatted in UTC. `local` uses the
 * person's own clock instead, for "now" moments such as Today's date line.
 */
export function formatDate(locale: Locale, value: Date | string, style: keyof typeof DATE_STYLES = 'medium', zone: 'stored' | 'local' = 'stored'): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(intlTag(locale), { ...DATE_STYLES[style], ...(zone === 'stored' ? { timeZone: 'UTC' } : {}) }).format(date);
}

export function formatMoney(locale: Locale, amount: number, currency: string): string {
  return new Intl.NumberFormat(intlTag(locale), { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatPercent(locale: Locale, fraction: number): string {
  return new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 0 }).format(fraction);
}
