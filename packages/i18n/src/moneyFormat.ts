/**
 * How a sum is written, on every page, paper, file and drawing: "SAR 960,000" in English and «960,000 ريال» in Arabic, with its
 * minor digits only where they say something ("SAR 24,000.50"). Whatever writes money writes it through here, so that one sum never
 * reads in two ways.
 */
import { formatAmountMinor, intlTag, isolate, type Locale } from './format';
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

const TO = { en: { from: '', to: 'to' }, ar: { from: 'من', to: 'إلى' } } as const;

/**
 * A forecast between two amounts, rounded as far as `roundingApart` allows: "SAR 3.63 to 3.91 million", «من 3.63 إلى 3.91 مليون ريال»,
 * "SAR 363,000 to 391,000". The two come rounded already, in whole minor units; amounts that are one are said once. Only a forecast is
 * rounded: what was spent, asked for or paid is written by `formatMoneyMinor`.
 */
export function formatForecastRange(locale: Locale, [low, high]: readonly [bigint, bigint], { millions, digits, currency }: { millions: number | null; digits: number; currency: string }): string {
  const { from, to } = TO[locale];
  const across = (first: string, last: string, whole: (figure: string) => string) => (first === last ? whole(last) : [from, first, to, last].filter(Boolean).join(' '));
  if (millions === null) {
    const full = (minor: bigint) => formatMoneyMinor(locale, minor, digits, currency, [low, high]);
    if (low === high) return full(high);
    return locale === 'ar' ? `${from} ${figureOf(locale, low, [low, high], digits)} ${to} ${full(high)}` : `${full(low)} ${to} ${figureOf(locale, high, [low, high], digits)}`;
  }
  const unit = 10n ** BigInt(digits) * 1_000_000n;
  const whole = low % unit === 0n && high % unit === 0n;
  const write = new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: whole ? 0 : millions, maximumFractionDigits: whole ? 0 : millions });
  // A million's decimals are few and exact: the amounts are rounded to them.
  const figure = (minor: bigint) => write.format(Number(minor / (unit / 1000n)) / 1000);
  if (locale === 'ar') return across(figure(low), figure(high), (f) => f).replace(/\S+$/, (last) => arabicMillions(last, currency));
  return `${withCurrency(locale, across(figure(low), figure(high), (f) => f), currency)}${NBSP}million`;
}

/**
 * An amount that is held to a forecast in millions, in the forecast's own unit and exact in it: "SAR 3.6 million" beside "SAR 3.598 to
 * 3.604 million". Null where three decimals don't hold it, and the two are then both written in full.
 */
export function formatExactMillions(locale: Locale, minor: bigint, { digits, currency }: { digits: number; currency: string }): string | null {
  const thousand = 10n ** BigInt(digits) * 1000n;
  if (minor % thousand !== 0n) return null;
  const figure = new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 3 }).format(Number(minor / thousand) / 1000);
  return locale === 'ar' ? arabicMillions(figure, currency) : `${withCurrency(locale, figure, currency)}${NBSP}million`;
}

const figureOf = (locale: Locale, minor: bigint, column: readonly bigint[], digits: number): string => {
  const unit = 10n ** BigInt(digits);
  return column.every((one) => one % unit === 0n) ? formatAmountMinor(locale, minor / unit, 0) : formatAmountMinor(locale, minor, digits);
};
