/**
 * The portfolio (Phase 5c; docs/closure-and-portfolio.md section 6; decisions E125 to E131): each
 * project of the organisation in counts and health, for its owners, admins and portfolio leads.
 *
 * The server works a project's figures out as its manager, from records the leaders do not read, and
 * records them through `app.record_portfolio_figures`, whose check admits only the keys below, each a
 * whole number of 0 or more. So the figures are counts, and the budget's three totals as the sponsor
 * reads them in the currency's smallest unit (owner question 1), and nothing else: no name, no title,
 * no date and nothing by person (E129).
 *
 * Commitments are counted by their dates only (E128): the server builds them with no check-in given,
 * so no reason from an owner's word (will miss, at risk, stuck today) can be among them, and one held
 * up is held up only behind a dated reason.
 */
import type { Commitment } from './commitments';
import type { RegisterKind } from './registers';
import { shownStatus, type ProjectStatus, type ShownStatus } from './status';
import type { DeliveredTo } from './trouble';

/** The keys of a project's figures, as `app.portfolio_figure_keys()` admits them (migration 0110, the closure keys of the join's 0111, the late ones that wait of 0160 and the ones no work leads to of 0230). */
export const PORTFOLIO_FIGURE_KEYS = [
  'commitmentsOpen',
  'commitmentsDone',
  'commitmentsOverdue',
  'commitmentsOverdueWaiting',
  'commitmentsLandLate',
  'commitmentsBehind',
  'commitmentsUnlinked',
  'risksOpen',
  'risksNeedAttention',
  'risksPastReview',
  'issuesOpen',
  'issuesPastReview',
  'assumptionsOpen',
  'assumptionsPastVerify',
  'dependenciesOpen',
  'dependenciesPastNeeded',
  'lessonsConfirmed',
  'entriesConfirmed',
  'decisionsOpen',
  'decisionsPastDecideBy',
  'readyNow',
  'readyTotal',
  'budgetSpentMinor',
  'budgetWorkDoneMinor',
  'budgetForecastMinor',
  'closureDone',
  'closureTotal',
  'packsSent',
  'packsAnswered',
  'packsAccepted',
] as const;
export type PortfolioFigureKey = (typeof PORTFOLIO_FIGURE_KEYS)[number];

/** The budget's keys: present only where the project has a budget, the forecast only once `app.budget_summary` gives one. */
export const PORTFOLIO_BUDGET_KEYS = ['budgetSpentMinor', 'budgetWorkDoneMinor', 'budgetForecastMinor'] as const satisfies readonly PortfolioFigureKey[];

/**
 * The registers' counts, each kind's present only once an entry of that kind is confirmed. A register
 * nobody has filled in has nothing open and nothing to look at, so a nought there would read as checked.
 */
export const PORTFOLIO_REGISTER_KEYS = [
  'risksOpen',
  'risksNeedAttention',
  'risksPastReview',
  'issuesOpen',
  'issuesPastReview',
  'assumptionsOpen',
  'assumptionsPastVerify',
  'dependenciesOpen',
  'dependenciesPastNeeded',
] as const satisfies readonly PortfolioFigureKey[];

/** These two are absent from figures recorded before they were counted (migrations 0160 and 0230). */
type OptionalKey = (typeof PORTFOLIO_BUDGET_KEYS)[number] | (typeof PORTFOLIO_REGISTER_KEYS)[number] | 'commitmentsOverdueWaiting' | 'commitmentsUnlinked';

/** A project's figures: every count, a register's once it holds an entry, and the budget's totals where it has them. */
export type PortfolioFigures = Record<Exclude<PortfolioFigureKey, OptionalKey>, number> & Partial<Record<OptionalKey, number>>;

/**
 * Where a commitment sits when counted by its dates: done; overdue; landing late by the plan; behind
 * the plan (or held up by earlier work that is late by its dates); with no work leading to it, so that the plan
 * can't say whether it will be on time; or on time.
 */
export type DatedPlace = 'done' | 'overdue' | 'landsLate' | 'behind' | 'unlinked' | 'onTime';

/** What a commitment is placed by. `unlinked`: a milestone of the contract that no work leads to yet (`unlinkedAmong` in forecast.ts). */
type Dated = Pick<Commitment, 'kept' | 'reasons'> & { unlinked?: boolean };

/** The place of a commitment built with no check-in, by its most serious dated reason. */
export function datedPlace(c: Dated): DatedPlace {
  if (c.kept) return 'done';
  if (c.reasons.includes('overdue')) return 'overdue';
  if (c.reasons.includes('lands_late')) return 'landsLate';
  if (c.reasons.includes('behind') || c.reasons.includes('held_up')) return 'behind';
  return c.unlinked ? 'unlinked' : 'onTime';
}

/** Late, and only waiting: it can't start or finish until earlier late work is done, so moving that is what helps. Run tells the same ones apart. */
export const lateAndWaits = (c: Pick<Commitment, 'kept' | 'reasons'>): boolean => datedPlace(c) === 'overdue' && c.reasons.includes('held_up');

/** A confirmed register entry as the figures count it: its kind and what its own rules say of it on the day. */
export interface CountedEntry {
  kind: RegisterKind;
  open: boolean;
  /** Its date that matters (review on, verify by, needed by) has passed while it is open. */
  pastItsDate: boolean;
  /** For a risk, step 3b's one fixed rule; null for other kinds. */
  needsAttention: boolean | null;
}

export interface PortfolioInput {
  /** The project's day the figures are for. */
  today: string;
  /** The commitments as built with no check-in given. */
  commitments: readonly Dated[];
  /** Confirmed register entries only. */
  entries: readonly CountedEntry[];
  /** The decision log's own decisions (kind `general`), not a client request's or a slip's. */
  decisions: readonly { open: boolean; decideBy: string | null }[];
  /** The current stage's readiness: items ready, of those that apply. */
  readiness: { ready: number; total: number };
  /** The budget's totals as the sponsor reads them, in the currency's smallest unit; null with no budget line. */
  budget: { spentMinor: bigint; workDoneMinor: bigint; forecastMinor: bigint | null } | null;
  /** Closure work: Closing's readiness, items done of those that apply, whatever the current stage (its Handover is met from the packs, E115). */
  closure: { done: number; total: number };
  /** The closure packs sent, each with whether it was answered and whether accepted (in the app) or signed (on paper). */
  packs: readonly { answered: boolean; accepted: boolean }[];
}

/** An amount in the currency's smallest unit, signed: credits may take a total below nought. */
const minor = (amount: bigint): number => {
  const n = Number(amount);
  if (!Number.isSafeInteger(n)) throw new RangeError('amount');
  return n;
};

/** A project's figures, from its records as its manager reads them. */
export function portfolioFigures(input: PortfolioInput): PortfolioFigures {
  const places = input.commitments.map(datedPlace);
  const count = (p: DatedPlace) => places.filter((x) => x === p).length;
  const of = (kind: RegisterKind) => input.entries.filter((e) => e.kind === kind);
  const open = (kind: RegisterKind) => of(kind).filter((e) => e.open);
  const past = (kind: RegisterKind) => open(kind).filter((e) => e.pastItsDate).length;
  const decisions = input.decisions.filter((d) => d.open);
  const figures: PortfolioFigures = {
    commitmentsOpen: places.length - count('done'),
    commitmentsDone: count('done'),
    commitmentsOverdue: count('overdue'),
    commitmentsOverdueWaiting: input.commitments.filter(lateAndWaits).length,
    commitmentsLandLate: count('landsLate'),
    commitmentsBehind: count('behind'),
    commitmentsUnlinked: count('unlinked'),
    ...(of('risk').length > 0 && {
      risksOpen: open('risk').length,
      risksNeedAttention: open('risk').filter((e) => e.needsAttention === true).length,
      risksPastReview: past('risk'),
    }),
    ...(of('issue').length > 0 && { issuesOpen: open('issue').length, issuesPastReview: past('issue') }),
    ...(of('assumption').length > 0 && { assumptionsOpen: open('assumption').length, assumptionsPastVerify: past('assumption') }),
    ...(of('dependency').length > 0 && { dependenciesOpen: open('dependency').length, dependenciesPastNeeded: past('dependency') }),
    lessonsConfirmed: of('lesson').length,
    entriesConfirmed: input.entries.length,
    decisionsOpen: decisions.length,
    decisionsPastDecideBy: decisions.filter((d) => d.decideBy !== null && d.decideBy < input.today).length,
    readyNow: input.readiness.ready,
    readyTotal: input.readiness.total,
    closureDone: input.closure.done,
    closureTotal: input.closure.total,
    packsSent: input.packs.length,
    packsAnswered: input.packs.filter((p) => p.answered).length,
    packsAccepted: input.packs.filter((p) => p.answered && p.accepted).length,
  };
  if (input.budget) {
    figures.budgetSpentMinor = minor(input.budget.spentMinor);
    figures.budgetWorkDoneMinor = minor(input.budget.workDoneMinor);
    if (input.budget.forecastMinor !== null) figures.budgetForecastMinor = minor(input.budget.forecastMinor);
  }
  return figures;
}

/**
 * Commitments by their dates, as the portfolio's bar, columns and export count them, in the words of
 * trouble.ts: late is past its due date, as on Commitments; at risk is not late yet, but by its dates
 * planned to finish after its due date, held up, or behind the plan; a date of the contract that no work leads to is
 * counted apart, since nothing says whether it will be met; on time is the rest of the open ones.
 */
export interface DatedCommitments {
  done: number;
  onTime: number;
  atRisk: number;
  late: number;
  /** Not late yet, and no work leads to them; null where the figures were recorded before that was counted. */
  unlinked: number | null;
  /** Of the late ones, how many only wait for earlier work; null where the figures were recorded before that was counted. */
  lateWaiting: number | null;
  open: number;
}

type DatedKey = 'commitmentsOpen' | 'commitmentsDone' | 'commitmentsOverdue' | 'commitmentsOverdueWaiting' | 'commitmentsLandLate' | 'commitmentsBehind' | 'commitmentsUnlinked';

export function datedCommitments(f: Pick<PortfolioFigures, DatedKey>): DatedCommitments {
  const late = f.commitmentsOverdue;
  const atRisk = f.commitmentsLandLate + f.commitmentsBehind;
  const unlinked = f.commitmentsUnlinked ?? null;
  return { done: f.commitmentsDone, onTime: Math.max(0, f.commitmentsOpen - late - atRisk - (unlinked ?? 0)), atRisk, late, unlinked, lateWaiting: f.commitmentsOverdueWaiting ?? null, open: f.commitmentsOpen };
}

/** Worst first, as the sponsor's list orders projects (docs/reports-and-sponsor.md section 11.4): off track, at risk, on track, no status yet. */
export const WORST_FIRST: Record<ProjectStatus, number> = { off_track: 0, at_risk: 1, on_track: 2 };

/** The order of the portfolio's rows: worst first, then the nearest contract date, then the name. */
export function worstFirst(a: { status: ProjectStatus | null; contract: string | null; name: string }, b: { status: ProjectStatus | null; contract: string | null; name: string }): number {
  return (
    (a.status ? WORST_FIRST[a.status] : 3) - (b.status ? WORST_FIRST[b.status] : 3) ||
    (a.contract ?? '9999-12-31').localeCompare(b.contract ?? '9999-12-31') ||
    a.name.localeCompare(b.name)
  );
}

/**
 * A project's finish as the portfolio draws it: its contract date, and its likely finish or, once its key date's
 * milestone is done, the day it was done. `doneOn` is the status rule's own finish for a finished project (E144 and
 * E164, `finishedOf` in forecast.ts): the day it was delivered, else its actual finish, never a planned date.
 */
export interface PortfolioFinish {
  contract: string | null;
  likely: string | null;
  doneOn: string | null;
  /** While it is not done: the day the key date's milestone was delivered, waiting for its party (E168). It takes the likely finish's place, which would be when it is accepted. */
  deliveredOn?: string | null;
  deliveredTo?: DeliveredTo;
}

/** The status a row shows: "Finished" once its key date's milestone is done with nothing counting, as every screen (shownStatus). */
export function portfolioStatus(row: PortfolioFinish & { status: ProjectStatus | null }): ShownStatus | null {
  return row.status ? shownStatus(row.status, row.doneOn !== null) : null;
}
