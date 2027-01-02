/** What a report is called on every page that lists it, for whom it is, and the days it covers. */
import { ar, en, formatDate, interpolate, isolateName, pluralise, reportKindName, reportsPageWords, slipDay, type Locale, type SlipReader } from '@almodeer/i18n';
import type { DayCardsProps } from '../../kit';
import type { ReportListRow, ReportsList } from '../data';
import { lateOnes, type Lead, type ReportDay, type Reports } from './compose';
import { reportPage } from './hrefs';

type Named = Pick<ReportListRow, 'title' | 'kind' | 'occursOn'> & { period: { to: string } };

/**
 * A report's name in the reader's language. The name it got by itself holds its kind and its date, which a list says beside it,
 * so its kind is enough; a milestone's report names its milestone. A title that somebody wrote stays as they wrote it.
 */
export function reportNamed(locale: Locale, of: Named): { name: string; typed: boolean } {
  const kind = reportKindName(locale, of.kind);
  // One made by hand holds the day it was made on, which isn't the day it answers.
  const days = [of.period.to, ...(of.occursOn ? [of.occursOn] : [])];
  for (const l of ['en', 'ar'] as const) {
    const { titles } = (l === 'ar' ? ar : en).reports;
    const own = reportKindName(l, of.kind);
    if (days.some((date) => of.title === interpolate(titles.dated, { kind: own, date: formatDate(l, date, 'long') })) || of.title === interpolate(titles.closure, { kind: own })) return { name: kind, typed: false };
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

/** The one thing there is to say of the project's reports: how many wait for the person who reads it, or the next day. */
export function reportsTitle(locale: Locale, of: Reports, lead: Lead, approves: boolean): string {
  const { title } = reportsPageWords(locale);
  switch (lead.is) {
    case 'late':
      return pluralise(locale, title.late, lateOnes(of).length);
    case 'approve':
      return pluralise(locale, approves ? title.approve : title.approveOther, of.waiting.filter((r) => r.status === 'draft').length);
    case 'give':
      return pluralise(locale, title.give, of.waiting.length);
    case 'next':
      return lead.days === 0 ? title.today : interpolate(title.next, { date: slipDay({ locale, today: of.today }, lead.on) });
    case 'first':
      return title.none;
  }
}

/** Another paper that went out: a payment request, a change request, a closure pack. */
export type Paper = ReportsList['others'][number];

/** The packs that whoever reads this still answers, the one asked for soonest first. */
export const toAnswer = (others: readonly Paper[]): Paper[] => others.filter((o) => o.answerBy !== null).sort((a, b) => a.answerBy!.localeCompare(b.answerBy!));

/** "Answer by 24 March"; once that day has gone by, that it was asked for by then. */
export function answerDay(at: SlipReader & { today: string }, { answerBy }: Pick<Paper, 'answerBy'>): string | null {
  const { answer } = reportsPageWords(at.locale);
  return answerBy && interpolate(answerBy < at.today ? answer.was : answer.by, { date: slipDay(at, answerBy) });
}

/** The same for whoever reports are sent to: the pack that they answer, or "2 reports for you". Nothing is said of what is late, waits or comes. */
export function sentToYou(locale: Locale, { sent }: Pick<Reports, 'sent'>, asked: readonly Paper[] = []): string {
  const { title } = reportsPageWords(locale);
  if (asked.length) return pluralise(locale, title.answer, asked.length);
  return sent.length ? pluralise(locale, title.readers, sent.length) : title.noneForYou;
}

/** A report's day as a card: which report, how it stands and for whom. */
export function dayCard(locale: Locale, day: ReportDay): DayCardsProps['cards'][number] {
  const { days } = reportsPageWords(locale);
  const tone = ({ sent: 'agreed', late: 'late', waits: 'risk', ready: 'risk', next: 'time' } as const)[day.is];
  return { id: day.id, on: day.on, tone, name: reportKindName(locale, day.kind), note: [days[day.is], forWhom(locale, day)].filter(Boolean).join(locale === 'ar' ? '، ' : '. '), ...(day.report ? { open: { href: reportPage(day.report) } } : {}) };
}
