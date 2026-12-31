/**
 * A date the contract gives twice is said twice, until somebody has settled which one holds (docs/architecture.md section
 * 3.19): "15 or 22 June", "30 April or 4 May". This is the one place that words the two together. A page takes `slipDue`, which
 * writes each day as its reader needs it, and a file or a sentence for one takes `dueDayText` or `contractDateText`.
 */
import { formatNumber, type Locale } from './format';

/** How a day is written, and the first of the two where the second says the rest: without the year they share. */
export interface DayStyle {
  day: (on: string) => string;
  /** Left out where `day` never says a year that both share. */
  first?: (on: string) => string;
}

const OR = { en: 'or', ar: 'أو' } as const;

/** The two as they are written already, each with its clause beside it. */
export const eitherOf = (locale: Locale, first: string, second: string): string => `${first} ${OR[locale]} ${second}`;

/** One day, or the two in their order. Two days of one month name it once. */
export function bothDays(locale: Locale, on: string, or: string | null | undefined, { day, first = day }: DayStyle): string {
  if (!or || or === on) return day(on);
  const [a, b] = on < or ? [on, or] : [or, on];
  const alike = a.slice(0, 7) === b.slice(0, 7);
  const one = alike ? formatNumber(locale, Number(a.slice(8))) : a.slice(0, 4) === b.slice(0, 4) ? first(a) : day(a);
  return eitherOf(locale, one, day(b));
}
