/**
 * The portfolio as the organisation's leaders read it (docs/closure-and-portfolio.md sections 6.2 to
 * 6.5; decisions E125 to E129): every active project worst first, with its status word, its likely
 * finish (or the day its key date's milestone was done) against its contract date, and its counts.
 *
 * Each project's status runs first, as for every reader (src/status/pipeline.ts), then its figures
 * are worked out as its manager (figures.ts); both a few projects at a time, and both kept under a
 * digest of what was recorded about the project and the day, so a read with nothing recorded since
 * works nothing out again. What the leaders get is
 * then read in their own transaction: the project's own row, `app.project_status`, which gives them
 * the word, since, updated and the likely finish and nothing more (E127), and `portfolio_figures`
 * through row-level security, and each project's benefits counted by state through
 * `app.portfolio_benefits` (E130). Nothing is keyed, ordered, grouped or counted by person (E129): the
 * project manager is named once, on a project's own page, as who to ask.
 */
import {
  APPROACH_CHOICES,
  approachOf,
  BENEFIT_STATES,
  currencyDigits,
  PORTFOLIO_BUDGET_KEYS,
  portfolioStatus,
  SHOWN_STATUSES,
  STAGES,
  worstFirst,
  type ApproachChoice,
  type BenefitStateKey,
  type DayOff,
  type DeliveredTo,
  type DeliveryApproach,
  type PortfolioFigures,
  type ProjectStatus,
  type ShownStatus,
  type Stage,
} from '@almodeer/domain';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { inBatches } from '../batches';
import { goLiveDayOff } from '../commitments/party';
import { log } from '../logger';
import { todayIn } from '../plan/snapshot';
import { actingManager, refreshStatus, type StatusRun } from '../status/pipeline';
import { keyDateDelivered } from '../status/doneDays';
import { composeStatus } from '../status/view';
import { workOutFigures } from './figures';

/** How many projects' statuses and figures are worked out at once. */
const BATCH = 4;

/**
 * Each project's last run, kept as the replay is (docs/foresight.md section 15.1): under a digest of what was
 * recorded about the project (`app.project_changes`: its audit trail, which every write the status and the
 * figures read leaves, and its own row) and the project's day. A read finding the same key reuses the run and
 * works nothing out again, the status's rule and replay and the figures' reads alike. Kept in this process only,
 * the most recent first, at most `KEPT` projects, each for at most `KEPT_FOR` milliseconds, so a write that left
 * no trace is caught up with soon after.
 */
const KEPT = 500;
const KEPT_FOR = 10 * 60_000;
const runs = new Map<string, { key: string; run: StatusRun; at: number }>();

/** Who asks: a leader of the organisation, signed in, with the pinned day where tests pin it. */
export interface Reader {
  db: Db;
  orgId: string;
  userId: string;
  pinned: string | undefined;
}

/** The counts a row of the list and the export carry: every figure but the budget's, which stays on a project's own page. */
export type PortfolioCounts = Omit<PortfolioFigures, (typeof PORTFOLIO_BUDGET_KEYS)[number]>;

/** A project's confirmed benefits by state, in the Benefits page's order, each state only when it has one; none confirmed is an empty list. */
export type PortfolioBenefits = { key: BenefitStateKey; count: number }[];

/**
 * Each project's confirmed benefits counted by state, archived projects included, as the organisation's
 * leaders read them through `app.portfolio_benefits` (E130): counts, never a title, value or owner. Each
 * project's state is read on its own today, the pinned day where tests pin it.
 */
export async function benefitCounts(tx: Tx, pinned: string | undefined): Promise<Map<string, PortfolioBenefits>> {
  if (pinned) await tx.execute(sql`select set_config('app.today', ${pinned}, true)`);
  const rows = (await tx.execute<{ project_id: string; state: BenefitStateKey; benefits: number }>(sql`select project_id, state, benefits from app.portfolio_benefits()`)).rows;
  const out = new Map<string, PortfolioBenefits>();
  for (const r of rows) {
    if (!(BENEFIT_STATES as readonly string[]).includes(r.state)) continue;
    out.set(r.project_id, [...(out.get(r.project_id) ?? []), { key: r.state, count: r.benefits }]);
  }
  for (const [id, list] of out) out.set(id, list.sort((a, b) => BENEFIT_STATES.indexOf(a.key) - BENEFIT_STATES.indexOf(b.key)));
  return out;
}

export interface PortfolioRow {
  id: string;
  name: string;
  code: string;
  /** Its identity colour's place in the six, the same wherever it shows. */
  identity: number;
  /** The client party's name, a company, never a person. */
  client: string | null;
  approach: ApproachChoice;
  stage: Stage;
  /** Null while there is nothing to tell it by: nobody manages the project, or it has no plan and nothing counts against it. */
  status: ProjectStatus | null;
  since: string | null;
  /** Whether its Schedule has any work: without it, no date can be given for its finish. */
  planned: boolean;
  /** Its Schedule has a go-live that no work leads to (domain `isUnlinked`), which says as little of its finish. */
  unlinked: boolean;
  /** "Last changed": the project's day the status was worked out for, and the moment it was recorded. */
  updated: { on: string; at: string } | null;
  /** The project's own first day, where someone has set it. */
  startsOn: string | null;
  contract: string | null;
  /** The contract's own day, where that is a day off. */
  off?: DayOff;
  likely: string | null;
  /** The day the milestone carrying the contract date was done; null while it is not. */
  doneOn: string | null;
  /** Only while that milestone is delivered and waits for its party (E168): the day, in place of the likely finish, and whom it waits for. */
  deliveredOn?: string;
  deliveredTo?: DeliveredTo;
  /** No project manager: neither status nor figures are worked out. */
  needsManager: boolean;
  /** Its figures could not be worked out this time: the row says so, and the rest of the portfolio stands. */
  figuresFailed: boolean;
  counts: PortfolioCounts | null;
  /** Its confirmed benefits by state (E130), whatever its project manager: they are counted from the benefits, not worked out as a manager. */
  benefits: PortfolioBenefits;
  /** When the figures were worked out: the project's day and the moment. */
  workedOut: { on: string; at: string } | null;
  timeZone: string;
}

export interface PortfolioFilters {
  stage?: Stage;
  /** The status a row shows: a finished project is filtered as finished, never as on track (E144). */
  status?: ShownStatus | 'none';
  client?: string;
  approach?: ApproachChoice;
}

type ProjectRow = {
  id: string;
  name: string;
  code: string;
  identity: number;
  phase: Stage;
  approach: DeliveryApproach;
  chosen_at: Date | null;
  cadence: 'sprints' | 'flow' | null;
  starts_on: string | null;
  finishes_on: string | null;
  time_zone: string;
  client: string | null;
  managed: boolean;
};

/** The organisation's active projects, as the leader reads them, with what the filters other than status read. */
async function activeProjects(tx: Tx): Promise<ProjectRow[]> {
  return (
    await tx.execute<ProjectRow>(
      sql`select p.id, p.name, p.code, p.identity, p.phase, p.approach, p.approach_chosen_at as chosen_at, app.work_cadence(p.id) as cadence, p.starts_on::text, p.finishes_on::text, p.time_zone,
                 (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client,
                 exists (select 1 from project_member pm where pm.project_id = p.id and pm.role = 'manager') as managed
          from project p where p.org_id = app.org_id() and p.archived_at is null order by p.name, p.id`,
    )
  ).rows;
}

const choiceOf = (p: ProjectRow) => approachOf({ approach: p.approach, chosenAt: p.chosen_at ? new Date(p.chosen_at).toISOString() : null, cadence: p.cadence }).choice;

type FiguresRow = { figures: PortfolioFigures; key_done_on: string | null; computed_on: string; worked_out_at: Date };

async function figuresOf(tx: Tx, projectId: string): Promise<FiguresRow | null> {
  return (
    (await tx.execute<FiguresRow>(sql`select figures, key_done_on::text, computed_on::text, worked_out_at from portfolio_figures where project_id = ${projectId}`)).rows[0] ?? null
  );
}

const countsOf = (f: PortfolioFigures): PortfolioCounts => {
  const out = { ...f } as Record<string, number>;
  for (const k of PORTFOLIO_BUDGET_KEYS) delete out[k];
  return out as PortfolioCounts;
};

/**
 * One project's status and figures, worked out and then read as the leader, with its benefits as counted for every
 * project. Each project is worked out on its own: one that fails shows its row as "Figures could not be worked out",
 * logged by ids alone, and every other row, the page and the export still stand.
 */
async function rowOf(reader: Reader, p: ProjectRow, benefits: ReadonlyMap<string, PortfolioBenefits>): Promise<{ row: PortfolioRow; figures: FiguresRow | null }> {
  let run: StatusRun | null = null;
  let failed = false;
  if (p.managed) {
    try {
      const manager = await withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, (tx) => actingManager(tx, p.id));
      // What was recorded about the project, read before anything is worked out, so a write made meanwhile is caught next time.
      const key = manager
        ? `${(await withContext(reader.db, { userId: manager, orgId: reader.orgId }, async (tx) => (await tx.execute<{ d: string | null }>(sql`select app.project_changes(${p.id}) as d`)).rows[0]?.d)) ?? ''}:${todayIn(p.time_zone, reader.pinned)}`
        : null;
      const kept = runs.get(p.id);
      if (key && kept && kept.key === key && Date.now() - kept.at < KEPT_FOR) {
        run = kept.run;
      } else {
        run = await refreshStatus(reader.db, reader.orgId, reader.userId, p.id, reader.pinned);
        if (run && manager) {
          await workOutFigures(reader.db, reader.orgId, manager, p.id, run, reader.pinned);
          log('info', 'portfolio.worked_out', { project: p.id });
          runs.delete(p.id);
          if (key) runs.set(p.id, { key, run, at: Date.now() });
          if (runs.size > KEPT) runs.delete(runs.keys().next().value!);
        }
      }
    } catch (error) {
      failed = true;
      log('warn', 'portfolio.figures_failed', { project: p.id, error: error instanceof Error ? error.name : 'unknown' });
    }
  }
  const asLeader = <T>(fn: (tx: Tx) => Promise<T>) => withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, fn);
  const off = p.finishes_on && (await goLiveDayOff({ ...reader, run: asLeader }, p.id, p.finishes_on, true));
  return asLeader(async (tx) => {
    const status = p.managed ? await composeStatus(tx, p.id, run, reader.pinned) : null;
    const stands = status?.shown ? status : null;
    const likely = p.managed ? ((await tx.execute<{ likely_on: string | null }>(sql`select likely_on::text from app.project_status(${p.id})`)).rows[0]?.likely_on ?? null) : null;
    const unlinked = run?.result.forecast.case === 'unlinked';
    const delivered = p.managed && !failed ? await keyDateDelivered(tx, p.id) : null;
    // Figures that could not be worked out this time are not shown as if current.
    const figures = p.managed && !failed ? await figuresOf(tx, p.id) : null;
    return {
      figures,
      row: {
        id: p.id,
        name: p.name,
        code: p.code,
        identity: p.identity,
        client: p.client,
        approach: choiceOf(p),
        stage: p.phase,
        status: stands?.status ?? null,
        since: stands?.since ?? null,
        planned: run?.result.forecast.case !== 'no_schedule',
        unlinked,
        updated: status?.updated ?? null,
        startsOn: p.starts_on,
        contract: p.finishes_on,
        ...(off ? { off } : {}),
        likely: unlinked ? null : likely,
        doneOn: figures?.key_done_on ?? null,
        ...(delivered ?? {}),
        needsManager: !p.managed,
        figuresFailed: failed,
        counts: figures ? countsOf(figures.figures) : null,
        benefits: benefits.get(p.id) ?? [],
        workedOut: figures ? { on: figures.computed_on, at: new Date(figures.worked_out_at).toISOString() } : null,
        timeZone: p.time_zone,
      },
    };
  });
}

export interface PortfolioList {
  rows: PortfolioRow[];
  /**
   * What each filter can be set to, from every active project, so a filter never offers a choice that shows
   * nothing: the statuses from the projects the other filters keep, since a status is worked out per project.
   */
  options: { stages: Stage[]; clients: string[]; approaches: ApproachChoice[]; statuses: (ShownStatus | 'none')[] };
  /** Projects before the filters. */
  total: number;
}

/** Every active project worst first, with the filters applied. */
export async function readPortfolio(reader: Reader, filters: PortfolioFilters = {}): Promise<PortfolioList> {
  const all = await withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, activeProjects);
  // In the stages' and the approaches' own order, the clients by name.
  const options = {
    stages: STAGES.filter((s) => all.some((p) => p.phase === s)),
    clients: [...new Set(all.map((p) => p.client).filter((c): c is string => c !== null))].sort((a, b) => a.localeCompare(b)),
    approaches: APPROACH_CHOICES.filter((a) => all.some((p) => choiceOf(p) === a)),
  };
  const chosen = all.filter((p) => (!filters.stage || p.phase === filters.stage) && (!filters.client || p.client === filters.client) && (!filters.approach || choiceOf(p) === filters.approach));
  const benefits = await withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, (tx) => benefitCounts(tx, reader.pinned));
  const rows = (await inBatches(chosen, BATCH, (p) => rowOf(reader, p, benefits))).map((r) => r.row);
  const kept = rows.filter((r) => !filters.status || (filters.status === 'none' ? r.status === null : portfolioStatus(r) === filters.status));
  const statuses = [...SHOWN_STATUSES.filter((s) => rows.some((r) => portfolioStatus(r) === s)), ...(rows.some((r) => r.status === null) ? (['none'] as const) : [])];
  return { rows: kept.sort((a, b) => worstFirst(a, b)), options: { ...options, statuses }, total: all.length };
}

export interface PortfolioProject {
  row: PortfolioRow;
  /** The budget's three totals as the sponsor reads them (owner question 1), in the currency's smallest unit; the forecast null while too early. */
  budget: { currency: string; digits: number; spentMinor: bigint; workDoneMinor: bigint; forecastMinor: bigint | null } | null;
  /** Who to ask: the project manager, by name, as the team list shows them. */
  manager: string | null;
}

/** One active project as the leaders read it on its page, or null when it is not an active project of the organisation. */
export async function readPortfolioProject(reader: Reader, projectId: string): Promise<PortfolioProject | null> {
  const p = (await withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, activeProjects)).find((x) => x.id === projectId);
  if (!p) return null;
  const benefits = await withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, (tx) => benefitCounts(tx, reader.pinned));
  const { row, figures } = await rowOf(reader, p, benefits);
  return withContext(reader.db, { userId: reader.userId, orgId: reader.orgId }, async (tx) => {
    const currency = (await tx.execute<{ currency: string }>(sql`select currency from project where id = ${projectId}`)).rows[0]!.currency.trim();
    const f = figures?.figures;
    const manager = (
      await tx.execute<{ name: string }>(
        sql`select coalesce(pe.name, u.name) as name from project_member m join app_user u on u.id = m.user_id left join person pe on pe.id = m.person_id
            where m.project_id = ${projectId} and m.role = 'manager' order by m.created_at limit 1`,
      )
    ).rows[0]?.name;
    return {
      row,
      budget:
        f && f.budgetSpentMinor !== undefined && f.budgetWorkDoneMinor !== undefined
          ? {
              currency,
              digits: currencyDigits(currency),
              spentMinor: BigInt(f.budgetSpentMinor),
              workDoneMinor: BigInt(f.budgetWorkDoneMinor),
              forecastMinor: f.budgetForecastMinor !== undefined ? BigInt(f.budgetForecastMinor) : null,
            }
          : null,
      manager: manager ?? null,
    };
  });
}
