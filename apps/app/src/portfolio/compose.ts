/**
 * What the portfolio's pages say, worked out of the counts and dates the server gives the organisation's leaders
 * (docs/ui/pages/roles.md sections 5 and 6). Nothing here is a person's: the counts are of projects and their work.
 */
import { calendarDaysBetween, datedCommitments, deliveredOf, portfolioStatus, withOff } from '@almodeer/domain';
import { headlines, interpolate, landsWords, portfolioPageWords, projectStatusWord, slipDay, slipDue, type BenefitStateForWords, type HeadlineAt, type HeadlineSaid, type Locale } from '@almodeer/i18n';
import type { ProjectEnd } from '../drawings/chain/contract';
import type { Press } from '../kit/hand';
import type { PartState } from '../kit/tiles/contract';
import type { GoLive } from '../today/standing';
import { stateStone } from '../shell/frameFacts';
import type { PortfolioRow } from './data';

export type Row = Pick<PortfolioRow, 'id' | 'name' | 'client' | 'stage' | 'status' | 'since' | 'planned' | 'unlinked' | 'startsOn' | 'contract' | 'off' | 'likely' | 'doneOn' | 'deliveredOn' | 'deliveredTo' | 'needsManager' | 'figuresFailed' | 'counts' | 'benefits'>;

/** What a project's plan has to say of its finish: nothing while it has no plan, or a go-live that no work leads to. */
type Plans = Pick<Row, 'planned' | 'unlinked'>;
const saysFinish = ({ planned, unlinked }: Plans): boolean => planned && !unlinked;

/**
 * How many days ago its contract date passed, for a project whose plan says nothing of its finish: the date itself is what there
 * is to say. Null for every other project.
 */
export function daysPast({ contract, doneOn, deliveredOn, ...plans }: Plans & Pick<Row, 'contract' | 'doneOn' | 'deliveredOn'>, today: string): number | null {
  if (saysFinish(plans) || !contract || doneOn || deliveredOn) return null;
  const days = calendarDaysBetween(contract, today);
  return days > 0 ? days : null;
}

/** Off track, at risk, past its date with nothing planned for it, or with nobody to manage it: what the page puts first. The rows come worst first already. */
export const needsAttention = (row: Plans & Pick<Row, 'status' | 'needsManager' | 'contract' | 'doneOn' | 'deliveredOn'>, today: string): boolean =>
  row.status === 'off_track' || row.status === 'at_risk' || row.needsManager || daysPast(row, today) !== null;

/** How many days after its contract date a project is likely to finish; null once it is finished or delivered, and by its date. */
export function daysLate({ contract, likely, doneOn, deliveredOn }: Pick<Row, 'contract' | 'likely' | 'doneOn' | 'deliveredOn'>): number | null {
  if (doneOn || deliveredOn || !contract || !likely) return null;
  const days = calendarDaysBetween(contract, likely);
  return days > 0 ? days : null;
}

/**
 * When it goes live, for the project's own pages as the organisation's leaders read them: the same day the portfolio gave, so
 * nobody is told one finish there and another here. Null where the portfolio says none.
 */
export function goLiveHere(row: Plans & Pick<Row, 'contract' | 'off' | 'likely' | 'doneOn' | 'deliveredOn'>): GoLive | null {
  const { contract, likely, doneOn, deliveredOn } = row;
  if (doneOn || deliveredOn || !likely || !saysFinish(row)) return null;
  return { is: 'lands', on: likely, days: contract ? calendarDaysBetween(contract, likely) : null, basis: 'pace', contract, ...withOff(row), plan: null, pace: likely };
}

/** "8 December instead of 31 August": the day it is likely to finish and the one in its contract. Null while it isn't late. */
export function insteadOf(at: HeadlineAt, row: Pick<Row, 'contract' | 'off' | 'likely' | 'doneOn' | 'deliveredOn'>): string | null {
  if (!daysLate(row)) return null;
  return interpolate(portfolioPageWords(at.locale).needs.instead, { likely: slipDay(at, row.likely!), contract: slipDue(at, { on: row.contract!, off: row.off }) });
}

/** The states the benefits' stones are drawn in, in the order the sentence under them names them. */
export function benefitStones(of: Row['benefits']): { is: PartState; count: number }[] {
  const parts = new Map<PartState, number>();
  for (const { key, count } of of) if (count) parts.set(BENEFITS[key], (parts.get(BENEFITS[key]) ?? 0) + count);
  return [...parts].map(([is, count]) => ({ is, count }));
}
const BENEFITS: Record<BenefitStateForWords, PartState> = { realised: 'done', met: 'done', short: 'risk', missed: 'late', awaited: 'risk', not_realised: 'late', too_early: 'due', no_value: 'due', not_started: 'due', stopped: 'due' };

/** The page's one line, of the projects that are shown. Where a filter hides some of all `total`, it says nothing of those. */
export function portfolioHeadline(at: HeadlineAt, rows: readonly Row[], total: number): HeadlineSaid {
  const { portfolio } = headlines;
  const needs = rows.filter((row) => needsAttention(row, at.today)).length;
  if (needs) return portfolio.risk(at, { n: needs });
  const n = rows.length;
  const every = n === total && n > 1;
  const shown = rows.map(portfolioStatus);
  if (shown.every((status) => status === 'finished')) return every ? portfolio.done(at) : portfolio.shownDone(at, { n });
  if (shown.every((status) => status === 'on_track' || status === 'finished')) {
    const late = rows.filter((row) => daysLate(row) !== null).length;
    if (late) return portfolio.late(at, { n: late });
    return every ? portfolio.all(at) : portfolio.shownOn(at, { n });
  }
  return portfolio.unsaid(at, { n: shown.filter((status) => status === null).length });
}

/** One project's one line: how it stands, and since when. */
export function projectHeadline(at: HeadlineAt, row: Row): HeadlineSaid {
  const { project } = headlines;
  if (row.status && row.since && row.status !== 'on_track') return project.status(at, { status: row.status === 'off_track' ? 'off' : 'risk', on: row.since });
  if (row.doneOn) return project.live(at, { on: row.doneOn });
  if (row.deliveredOn) return project.delivered(at, { on: row.deliveredOn });
  return row.status && row.since ? project.track(at, { on: row.since }) : project.none(at);
}

/** What the drawing of when the projects shown finish is called: of one that has finished, when it did. */
export function endsTitle(locale: Locale, rows: readonly Row[]): string {
  const { ends } = portfolioPageWords(locale);
  if (rows.length !== 1) return ends.title;
  return rows[0]!.doneOn ? ends.finished : ends.one;
}

export interface Late {
  late: number;
  /** Of them, those that only wait for earlier work; null where that wasn't counted. */
  waiting: number | null;
  risk: number;
  onTime: number;
  /** Not due yet, and no work leads to them, so nothing says that they will be on time. */
  unlinked: number;
  done: number;
  open: number;
}

/** The commitments by their dates, over the projects whose figures are there. */
export function lateWork(rows: readonly Pick<Row, 'counts'>[]): Late {
  const all = rows.flatMap(({ counts }) => (counts ? [datedCommitments(counts)] : []));
  const sum = (of: (one: (typeof all)[number]) => number) => all.reduce((total, one) => total + of(one), 0);
  return {
    late: sum((one) => one.late),
    waiting: all.some((one) => one.late > 0 && one.lateWaiting === null) ? null : sum((one) => one.lateWaiting ?? 0),
    risk: sum((one) => one.atRisk),
    onTime: sum((one) => one.onTime),
    unlinked: sum((one) => one.unlinked ?? 0),
    done: sum((one) => one.done),
    open: sum((one) => one.open),
  };
}

/** A stone for each commitment, the worst first. */
export const stonesOf = ({ late, risk, done, onTime, unlinked }: Late): { is: 'late' | 'risk' | 'done' | 'due'; count: number }[] => [
  { is: 'late', count: late },
  { is: 'risk', count: risk },
  { is: 'done', count: done },
  { is: 'due', count: onTime + unlinked },
];

/** The decisions and risks that are open over the projects shown, and in which of them. */
export function openThings(rows: readonly Row[]): { decisions: { open: number; past: number; in: Row[] }; risks: { attention: number; known: boolean; in: Row[] } } {
  const having = (of: (row: Row) => number | undefined) => rows.filter((row) => (of(row) ?? 0) > 0);
  const sum = (of: (row: Row) => number | undefined) => rows.reduce((total, row) => total + (of(row) ?? 0), 0);
  return {
    decisions: { open: sum((r) => r.counts?.decisionsOpen), past: sum((r) => r.counts?.decisionsPastDecideBy), in: having((r) => r.counts?.decisionsOpen) },
    risks: { attention: sum((r) => r.counts?.risksNeedAttention), known: rows.some((r) => r.counts?.risksOpen !== undefined), in: having((r) => r.counts?.risksNeedAttention) },
  };
}

/** Why nothing is said of its finish: it has no plan, or no work leads to its go-live. Null where something is, and once it is over. */
export function noFinish(locale: Locale, row: Plans & Pick<Row, 'doneOn' | 'deliveredOn'>): { words: string; why: string } | null {
  if (saysFinish(row) || row.doneOn) return null;
  const { needs } = portfolioPageWords(locale);
  if (!row.planned) return { words: needs.noPlan, why: needs.noPlanWhy };
  return row.deliveredOn ? null : { words: needs.unlinked, why: needs.unlinkedWhy };
}

/** A project on the calendar they share. Its finish stands with its days, and one nobody manages, whose plan says nothing of its finish, or that has no status yet, says that. */
export function endOf(locale: Locale, today: string, row: Row, more: { open: Press; onAgain: () => void; note?: string | null }): ProjectEnd {
  const { needs } = portfolioPageWords(locale);
  const shown = portfolioStatus(row);
  const met = row.doneOn !== null;
  const delivered = met || !row.deliveredOn ? null : deliveredOf({ status: 'not_started', deliveredOn: row.deliveredOn, deliveredTo: row.deliveredTo, dates: row.contract ? [row.contract] : [] });
  return {
    id: row.id,
    name: row.name,
    status: shown && row.status ? { stone: stateStone(shown), words: shown === 'finished' ? landsWords(locale, today).wentLive : projectStatusWord(locale, shown) } : null,
    note: row.needsManager ? needs.noManager : (noFinish(locale, row)?.words ?? (shown || delivered ? more.note : projectHeadline({ locale, today }, row).lines.join(' ')) ?? null),
    start: row.startsOn,
    due: row.contract ? { on: row.contract, ...withOff(row) } : null,
    delivered,
    lands: met || delivered || row.needsManager || !saysFinish(row) ? null : { plan: null, pace: row.likely },
    met,
    metOn: row.doneOn,
    open: more.open,
    ...(row.figuresFailed ? { lost: { onAgain: more.onAgain } } : {}),
  };
}

/** How much of an archived project's keeping period has gone by, from the day it was archived; null where it is kept until someone deletes it. */
export function keptShare({ archivedOn, keepUntil }: { archivedOn: string; keepUntil: string | null }, today: string): number | null {
  return keepUntil ? Math.min(1, Math.max(0, calendarDaysBetween(archivedOn, today)) / Math.max(1, calendarDaysBetween(archivedOn, keepUntil))) : null;
}
