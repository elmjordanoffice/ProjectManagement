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
import { calendarDaysBetween } from './workCalendar';
import { shownStatus, type ProjectStatus, type ShownStatus } from './status';
import type { DeliveredTo } from './trouble';

/** The keys of a project's figures, as `app.portfolio_figure_keys()` admits them (migration 0110, the closure keys of the join's 0111 and the late ones that wait of 0160). */
export const PORTFOLIO_FIGURE_KEYS = [
  'commitmentsOpen',
  'commitmentsDone',
  'commitmentsOverdue',
  'commitmentsOverdueWaiting',
  'commitmentsLandLate',
  'commitmentsBehind',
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

/** `commitmentsOverdueWaiting` is absent from figures recorded before it was counted (migration 0160). */
type OptionalKey = (typeof PORTFOLIO_BUDGET_KEYS)[number] | (typeof PORTFOLIO_REGISTER_KEYS)[number] | 'commitmentsOverdueWaiting';

/** A project's figures: every count, a register's once it holds an entry, and the budget's totals where it has them. */
export type PortfolioFigures = Record<Exclude<PortfolioFigureKey, OptionalKey>, number> & Partial<Record<OptionalKey, number>>;

/** Whether a value is a figures object the database admits: only the fixed keys, each count a whole number of 0 or more, each budget amount a whole number. */
export function validPortfolioFigures(value: unknown): value is Partial<Record<PortfolioFigureKey, number>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  // The budget's three totals are amounts, signed, since credits may exceed costs; every other key is a count.
  const signed = PORTFOLIO_BUDGET_KEYS as readonly string[];
  return Object.entries(value).every(([k, v]) => (PORTFOLIO_FIGURE_KEYS as readonly string[]).includes(k) && typeof v === 'number' && Number.isSafeInteger(v) && (v >= 0 || signed.includes(k)));
}

/**
 * Where a commitment sits when counted by its dates: done; overdue; landing late by the plan; behind
 * the plan (or held up by earlier work that is late by its dates); or on time.
 */
export type DatedPlace = 'done' | 'overdue' | 'landsLate' | 'behind' | 'onTime';

/** The place of a commitment built with no check-in, by its most serious dated reason. */
export function datedPlace(c: Pick<Commitment, 'kept' | 'reasons'>): DatedPlace {
  if (c.kept) return 'done';
  if (c.reasons.includes('overdue')) return 'overdue';
  if (c.reasons.includes('lands_late')) return 'landsLate';
  if (c.reasons.includes('behind') || c.reasons.includes('held_up')) return 'behind';
  return 'onTime';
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
  commitments: readonly Pick<Commitment, 'kept' | 'reasons'>[];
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
 * planned to finish after its due date, held up, or behind the plan; on time is the rest of the open ones.
 */
export interface DatedCommitments {
  done: number;
  onTime: number;
  atRisk: number;
  late: number;
  /** Of the late ones, how many only wait for earlier work; null where the figures were recorded before that was counted. */
  lateWaiting: number | null;
  open: number;
}

export function datedCommitments(f: Pick<PortfolioFigures, 'commitmentsOpen' | 'commitmentsDone' | 'commitmentsOverdue' | 'commitmentsOverdueWaiting' | 'commitmentsLandLate' | 'commitmentsBehind'>): DatedCommitments {
  const late = f.commitmentsOverdue;
  const atRisk = f.commitmentsLandLate + f.commitmentsBehind;
  return { done: f.commitmentsDone, onTime: Math.max(0, f.commitmentsOpen - late - atRisk), atRisk, late, lateWaiting: f.commitmentsOverdueWaiting ?? null, open: f.commitmentsOpen };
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

/**
 * The finish the portfolio reads, by the status rule (E144): the done day once the key date's milestone is done,
 * whatever the likely date says; the delivered day while it waits for its party, which is not finished; else the
 * likely finish; where it falls against the contract date; and, once done, the calendar days from the contract
 * date, as every screen words it ("28 days after its contract date"); once delivered, how many after it, 0 by it.
 */
export function portfolioFinish(f: PortfolioFinish): { at: string | null; done: boolean; delivered: boolean; side: 'before' | 'on' | 'after' | null; doneDays: number | null; deliveredDays: number | null } {
  const done = f.doneOn !== null;
  const delivered = !done && !!f.deliveredOn;
  const at = done ? f.doneOn : delivered ? f.deliveredOn! : f.likely;
  const side = !f.contract || !at ? null : at === f.contract ? 'on' : at < f.contract ? 'before' : 'after';
  return {
    at,
    done,
    delivered,
    side,
    doneDays: done && f.contract ? calendarDaysBetween(f.contract, f.doneOn!) : null,
    deliveredDays: delivered && f.contract ? Math.max(0, calendarDaysBetween(f.contract, f.deliveredOn!)) : null,
  };
}

/** Where the finish falls against the contract date; null with no contract date, or no likely finish while not done. */
export function finishSide(f: PortfolioFinish): 'before' | 'on' | 'after' | null {
  return portfolioFinish(f).side;
}

/** The status a row shows: "Finished" once its key date's milestone is done with nothing counting, as every screen (shownStatus). */
export function portfolioStatus(row: PortfolioFinish & { status: ProjectStatus | null }): ShownStatus | null {
  return row.status ? shownStatus(row.status, row.doneOn !== null) : null;
}

/** The counts the page's sentence and the visual's title both read, so the two never give a number the other does not. */
export interface PortfolioSummary {
  n: number;
  off: number;
  risk: number;
  /** With no status worked out yet: nothing is said of them but that. */
  noStatus: number;
  /** Neither finished nor delivered: likely to finish after the contract date, and likely to finish by it. */
  likelyAfter: number;
  likelyBy: number;
  /** Delivered and waiting for its party: after the contract date, and by it. A fact, so never among the likely ones, and not finished either. */
  deliveredAfter: number;
  deliveredBy: number;
  /** Finished: after the contract date, and by it. Never added to the likely ones, which may still change. */
  finishedAfter: number;
  finishedBy: number;
  /** No finish to compare with a contract date: `tooEarly`, `noContract` and `noManager` together. */
  unknown: number;
  tooEarly: number;
  noContract: number;
  noManager: number;
}

export function portfolioCounts(rows: readonly (PortfolioFinish & { status: ProjectStatus | null; needsManager?: boolean })[]): PortfolioSummary {
  const count = (of: (r: (typeof rows)[number]) => boolean) => rows.filter(of).length;
  const sided = (after: boolean, at: 'likely' | 'delivered' | 'done') =>
    count((r) => {
      const f = portfolioFinish(r);
      return f.side !== null && (f.side === 'after') === after && (f.done ? 'done' : f.delivered ? 'delivered' : 'likely') === at;
    });
  const unknown = rows.filter((r) => finishSide(r) === null);
  const noManager = unknown.filter((r) => r.needsManager === true).length;
  const noContract = unknown.filter((r) => r.needsManager !== true && r.contract === null).length;
  return {
    n: rows.length,
    off: count((r) => r.status === 'off_track'),
    risk: count((r) => r.status === 'at_risk'),
    noStatus: count((r) => r.status === null),
    likelyAfter: sided(true, 'likely'),
    likelyBy: sided(false, 'likely'),
    deliveredAfter: sided(true, 'delivered'),
    deliveredBy: sided(false, 'delivered'),
    finishedAfter: sided(true, 'done'),
    finishedBy: sided(false, 'done'),
    unknown: unknown.length,
    tooEarly: unknown.length - noManager - noContract,
    noContract,
    noManager,
  };
}
