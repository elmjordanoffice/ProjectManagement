import { interpolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { daysLate, slipBasis, slipDay, slipLateness } from './slipWords';

export const signInWords = (locale: Locale): typeof en.signIn => (locale === 'ar' ? ar : en).signIn;

/** The example's days. They belong to no project. */
export const EXAMPLE = { start: '2027-03-26', today: '2027-04-19', due: '2027-05-12', lands: '2027-06-03' };

/** The example in words, as the app says such days everywhere: the two dates, what each rests on, and how late it is. */
export function exampleSaid(locale: Locale) {
  const { example: w } = signInWords(locale);
  const at = { locale, today: EXAMPLE.today };
  const due = slipDay(at, EXAMPLE.due);
  const lands = slipDay(at, EXAMPLE.lands);
  const how = interpolate(w.how, { basis: slipBasis(locale, ['plan']), late: slipLateness(locale, daysLate(EXAMPLE.due, EXAMPLE.lands)) });
  return { due, inContract: slipBasis(locale, ['due']), lands, how, said: interpolate(w.said, { due, lands, how }) };
}
