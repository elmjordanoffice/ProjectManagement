/**
 * A change of What if… in two or three words, for the head of a comparison, from the facts
 * packages/domain gives of it (`changeFacts`). The name a person gave it stands in full beside it.
 */
import { interpolate, intlTag, pluralise, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';

export type ChangeFactsForWords =
  | { kind: 'longer' | 'shorter' | 'start' | 'arrivesLate' | 'arrivesEarly' | 'assumption' | 'duty' | 'overlap' | 'defer' | 'cost' }
  | { kind: 'daysOff'; from: string }
  | { kind: 'weekdays'; days: number };

export function changeShortName(locale: Locale, facts: ChangeFactsForWords, more = 0): string {
  const w = (locale === 'ar' ? ar : en).whatIf.short;
  const name =
    facts.kind === 'daysOff'
      ? interpolate(w.daysOff, { month: new Intl.DateTimeFormat(intlTag(locale), { month: 'long', timeZone: 'UTC' }).format(new Date(facts.from)) })
      : facts.kind === 'weekdays'
        ? pluralise(locale, w.weekdays, facts.days)
        : w[facts.kind];
  return more > 0 ? interpolate(w.more, { name }) : name;
}
