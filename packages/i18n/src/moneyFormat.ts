/**
 * How a sum is written, on every page, paper, file and drawing: "SAR 960,000" in English and «960,000 ريال» in Arabic, with its
 * minor digits only where they say something ("SAR 24,000.50"). Whatever writes money writes it through here, so that one sum never
 * reads in two ways.
 */
import { formatAmountMinor, isolate, type Locale } from './format';
import { pluralRules } from './intl';

const NBSP = '\u00a0';

/** What Arabic calls the currencies a contract names, alone and as it counts them: «5 ريالات», «24 ريالًا», «960,000 ريال». */
const ARABIC: Readonly<Record<string, { one: string; few: string; many: string }>> = {
  SAR: { one: 'ريال', few: 'ريالات', many: 'ريالًا' },
  AED: { one: 'درهم إماراتي', few: 'دراهم إماراتية', many: 'درهمًا إماراتيًا' },
  USD: { one: 'دولار أمريكي', few: 'دولارات أمريكية', many: 'دولارًا أمريكيًا' },
  EUR: { one: 'يورو', few: 'يورو', many: 'يورو' },
  GBP: { one: 'جنيه إسترليني', few: 'جنيهات إسترلينية', many: 'جنيهًا إسترلينيًا' },
  KWD: { one: 'دينار كويتي', few: 'دنانير كويتية', many: 'دينارًا كويتيًا' },
  QAR: { one: 'ريال قطري', few: 'ريالات قطرية', many: 'ريالًا قطريًا' },
  BHD: { one: 'دينار بحريني', few: 'دنانير بحرينية', many: 'دينارًا بحرينيًا' },
  OMR: { one: 'ريال عُماني', few: 'ريالات عُمانية', many: 'ريالًا عُمانيًا' },
  EGP: { one: 'جنيه مصري', few: 'جنيهات مصرية', many: 'جنيهًا مصريًا' },
  JOD: { one: 'دينار أردني', few: 'دنانير أردنية', many: 'دينارًا أردنيًا' },
};

const counts = pluralRules('ar');

/**
 * A currency's name beside `figure`, or alone: "SAR", «ريال». Arabic counts it by the figure as it is written; one that ends in minor
 * digits takes the name as it stands alone. A currency we have no Arabic name for keeps its code, set apart, so that it stands after its figure.
 */
export function currencyName(locale: Locale, currency: string, figure = ''): string {
  if (locale === 'en') return currency;
  const names = ARABIC[currency];
  if (!names) return isolate(currency);
  const digits = figure.replace(/[^\d.]/g, '');
  const rule = digits === '' || digits.includes('.') ? 'other' : counts.select(Number(digits));
  return rule === 'few' || rule === 'many' ? names[rule] : names.one;
}

/** A figure already written, with its currency, held on one line: "SAR 118,500", «118,500 ريال». */
export function withCurrency(locale: Locale, figure: string, currency: string): string {
  const name = currencyName(locale, currency, figure);
  return locale === 'ar' ? `${figure}${NBSP}${name}` : `${name}${NBSP}${figure}`;
}

/** So many millions in Arabic, with their currency: «3.57 مليون ريال», «5 ملايين ريال». */
export function arabicMillions(figure: string, currency: string): string {
  const million = !figure.includes('.') && counts.select(Number(figure.replace(/\D/g, ''))) === 'few' ? 'ملايين' : 'مليون';
  return [figure, million, currencyName('ar', currency)].join(NBSP);
}

/**
 * An amount held in whole minor units (halalas, fils): 96000000n halalas is "SAR 960,000". It is written from its own digits, never
 * through a floating-point number, so a large amount reads exactly as computed. `column`: the amounts it stands in one column with;
 * where one of them has minor digits, they all show them, so that the column adds up as it is read.
 */
export function formatMoneyMinor(locale: Locale, minor: bigint | string, digits: number, currency: string, column: readonly (bigint | string)[] = []): string {
  const unit = 10n ** BigInt(digits);
  const whole = [minor, ...column].every((one) => BigInt(one) % unit === 0n);
  return withCurrency(locale, whole ? formatAmountMinor(locale, BigInt(minor) / unit, 0) : formatAmountMinor(locale, minor, digits), currency);
}

/** How many minor digits a currency has (SAR 2, KWD 3, JPY 0). */
const digitsOf = (currency: string): number => new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** An amount as a contract or a plan gives it, in whole units: 4800000 is "SAR 4,800,000". A code that is no currency's throws, as Intl does. */
export function formatMoney(locale: Locale, amount: number, currency: string): string {
  const digits = digitsOf(currency);
  return formatMoneyMinor(locale, BigInt(Math.round(amount * 10 ** digits)), digits, currency);
}
