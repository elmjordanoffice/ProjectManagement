/**
 * The sentence of Today across a person's projects (docs/one-today.md section 4.5): how many things need
 * the person today and on how many of their projects. A project's name keeps its own direction, so an
 * English name in an Arabic sentence stays whole.
 */
import { formatNumber, isolate, interpolate, pluralise, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).todayAll;

/**
 * "3 things need you today, on 2 of your 3 projects." `holding` names the projects that hold something,
 * in their order; `total` counts every project the person holds. With nothing on any project, "Nothing
 * needs you today on any of your projects."; Today's own Set up sentence is the caller's, as Today's is.
 */
export function allTodaySentence(locale: Locale, count: number, holding: readonly string[], total: number): string {
  const w = words(locale).sentence;
  if (count === 0 || holding.length === 0) return w.none;
  // On an Arabic page a project's name keeps its own direction.
  if (holding.length === 1) return pluralise(locale, w.onOne, count, { project: locale === 'ar' ? isolate(holding[0]!) : holding[0]! });
  if (holding.length >= total) return pluralise(locale, w.onAll, count);
  return pluralise(locale, w.onSome, count, { some: formatNumber(locale, holding.length), total: pluralise(locale, w.total, total) });
}

/**
 * A line's accessible name: "Qamar patient portal: 33 facts to review" (docs/one-today.md section 5.2). On an
 * Arabic page the project's name keeps its own direction.
 */
export function lineName(locale: Locale, project: string, line: string): string {
  return interpolate(words(locale).lineName, { project: locale === 'ar' ? isolate(project) : project, line });
}
