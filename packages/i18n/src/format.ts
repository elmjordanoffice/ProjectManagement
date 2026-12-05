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

export function interpolate(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}

export function pluralise(locale: Locale, message: Plural, count: number, params: Record<string, string | number> = {}): string {
  const rule = new Intl.PluralRules(intlTag(locale)).select(count);
  const template = message[rule] ?? message.other;
  return interpolate(template, { count: formatNumber(locale, count), ...params });
}

export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(intlTag(locale)).format(value);
}

export function formatDate(locale: Locale, value: Date | string, style: 'long' | 'medium' | 'short' = 'medium'): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const options: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { day: 'numeric', month: 'long', year: 'numeric' }
      : style === 'medium'
        ? { day: 'numeric', month: 'short', year: 'numeric' }
        : { day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(intlTag(locale), { ...options, timeZone: 'UTC' }).format(date);
}

export function formatMoney(locale: Locale, amount: number, currency: string): string {
  return new Intl.NumberFormat(intlTag(locale), { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}
