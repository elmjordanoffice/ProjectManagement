/** What is said of a fact that a person added themselves, and of adding one (docs/living-plans.md 4.5). */
import { formatDate, interpolate, type Locale } from './format';
import { byHandAr } from './messages/byHandAr';
import { byHandEn } from './messages/byHandEn';
import { isolateName, personName } from './names';

export const byHandWords = (locale: Locale): typeof byHandEn => (locale === 'ar' ? byHandAr : byHandEn);

/** The kinds of fact there are words for: every kind a contract has. */
export type AddedKind = keyof (typeof byHandEn)['added'];

/** What the page says once it is there. A deliverable, a milestone and a party go by their names; the rest are sentences, and are said by what they are. */
export const handAdded = (locale: Locale, kind: AddedKind, name: string): string => interpolate(byHandWords(locale).added[kind], { name: isolateName(locale, name) });

/** Who added it, and the day: "Added by hand: Layla Haddad, 12 March 2027". The day alone where the name isn't known. */
export function handSaid(locale: Locale, { by, on }: { by: string | null; on: string }): string {
  const w = byHandWords(locale);
  const date = formatDate(locale, on, 'medium');
  return by ? interpolate(w.by, { name: personName(locale, by), date }) : interpolate(w.byNobody, { date });
}
