/** What a report is called on every page that lists it, for whom it is, and the days it covers. */
import { ar, en, formatDate, interpolate, isolateName, pluralise, reportKindName, reportsPageWords, slipDay, type Locale, type SlipReader } from '@almodeer/i18n';
import type { ReportListRow } from '../data';

type Named = Pick<ReportListRow, 'title' | 'kind' | 'occursOn'> & { period: { to: string } };

/**
 * A report's name in the reader's language. The name it got by itself holds its kind and its date, which a list says beside it,
 * so its kind is enough; a milestone's report names its milestone. A title that somebody wrote stays as they wrote it.
 */
export function reportNamed(locale: Locale, of: Named): { name: string; typed: boolean } {
  const kind = reportKindName(locale, of.kind);
  const date = of.occursOn ?? of.period.to;
  for (const l of ['en', 'ar'] as const) {
    const { titles } = (l === 'ar' ? ar : en).reports;
    const own = reportKindName(l, of.kind);
    if (of.title === interpolate(titles.dated, { kind: own, date: formatDate(l, date, 'long') }) || of.title === interpolate(titles.closure, { kind: own })) return { name: kind, typed: false };
    const about = interpolate(titles.milestone, { kind: own, name: '' });
    if (of.kind === 'milestone_closure' && of.title.startsWith(about)) return { name: interpolate((locale === 'ar' ? ar : en).reports.titles.milestone, { kind, name: isolateName(locale, of.title.slice(about.length)) }), typed: false };
  }
  return { name: of.title, typed: true };
}

/** "For Qamar Health Cluster", "For the sponsor". */
export function forWhom(locale: Locale, of: { party: string | null; audience: ReportListRow['audience'] | null }): string | null {
  const { to } = reportsPageWords(locale);
  return of.party ? interpolate(to.party, { party: isolateName(locale, of.party) }) : of.audience ? to[of.audience] : null;
}

/** "10 January to 10 March", or its one day. */
export function reportSpan(at: SlipReader, { from, to }: ReportListRow['period']): string {
  return from === to ? slipDay(at, to) : interpolate(reportsPageWords(at.locale).period, { from: slipDay(at, from), to: slipDay(at, to) });
}

export interface Every {
  n: number;
  unit: 'weeks' | 'months';
}

/** "Every two weeks", "Every month". */
export function everyWords(locale: Locale, { n, unit }: Every): string {
  const { twoWeeks, everyWeeks, everyMonths } = reportsPageWords(locale).schedule;
  if (unit === 'months') return pluralise(locale, everyMonths, n);
  return n === 2 ? twoWeeks : pluralise(locale, everyWeeks, n);
}
