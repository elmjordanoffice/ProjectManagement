/** A change of What if… in two or three words, for its name where its own sentence is too long for one, from the facts packages/domain gives of it (`changeFacts`). */
import { interpolate, intlTag, pluralise, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';

export type ChangeFactsForWords =
  | { kind: 'longer' | 'shorter' | 'start' | 'arrivesLate' | 'arrivesEarly' | 'assumption' | 'duty' | 'overlap' | 'defer' | 'cost' }
  | { kind: 'daysOff'; from: string }
  | { kind: 'weekdays'; days: number };

export function changeShortName(locale: Locale, facts: ChangeFactsForWords): string {
  const w = (locale === 'ar' ? ar : en).whatIf.short;
  if (facts.kind === 'daysOff') return interpolate(w.daysOff, { month: new Intl.DateTimeFormat(intlTag(locale), { month: 'long', timeZone: 'UTC' }).format(new Date(facts.from)) });
  return facts.kind === 'weekdays' ? pluralise(locale, w.weekdays, facts.days) : w[facts.kind];
}
