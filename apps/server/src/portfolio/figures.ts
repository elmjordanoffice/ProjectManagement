/**
 * A project's figures for the portfolio (docs/closure-and-portfolio.md section 6.4; decision E128).
 *
 * The organisation's leaders read no task, check-in or register entry of a project they hold no role
 * on, so the server counts for them as the status pipeline does: in a transaction of the project's
 * manager (the project manager, else a co-manager), whoever's request it serves, it reads the plan, the
 * confirmed register entries, the decision log, readiness with closure work, the closure packs sent and
 * the budget's totals, builds the commitments with no check-in given, makes the figures with
 * packages/domain/src/portfolio.ts and records them through `app.record_portfolio_figures`. The leaders then read the row through row-level
 * security. Nothing here reads a check-in, a people prompt, a private review, a stakeholder assessment,
 * a reading mark, Ask, a stand-up answer or a retrospective note.
 *
 * What is read is kept under its SHA-256, as the forecast's replay is (docs/foresight.md section 15.1):
 * a read with nothing changed since the row was recorded schedules nothing and writes nothing.
 */
import { createHash } from 'node:crypto';
import { assessAgileReadiness, assessReadiness, buildCommitments, portfolioFigures, PORTFOLIO_FIGURE_KEYS, type ReadinessEvidence, type ReadinessMarkStatus, type Stage } from '@almodeer/domain';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { commitmentTasks, flowCommitmentTasks } from '../commitments/load';
import { computePlan, readPlan, todayIn } from '../plan/snapshot';
import { entryView, peopleOf, readEntries } from '../registers/load';
import { reportReadiness } from '../reports/readiness';
import { agileReadiness, type RawAgileReadiness } from '../routers/readiness';
import { readBudgetSummary } from '../routers/status';
import type { StatusRun } from '../status/pipeline';

/** The register kinds the figures count; benefits are counted by the join's `app.portfolio_benefits`, stakeholders never (E37). */
const COUNTED_KINDS = ['risk', 'issue', 'assumption', 'dependency', 'lesson'] as const;

type Counted = { ready: number; total: number };

/**
 * The current stage's readiness, items ready of those that apply, as Report → Stages counts them; and
 * closure work, Closing's own items counted the same way whatever the stage, whose Handover is met from
 * the closure packs (E115).
 */
async function currentReadiness(tx: Tx, projectId: string, today: string): Promise<Counted & { closure: Counted; read: unknown }> {
  const row = (
    await tx.execute<{ evidence: (ReadinessEvidence & { agile?: RawAgileReadiness }) | null; conflicts: number | null; phase: Stage }>(
      sql`select app.readiness_evidence(p.id, ${today}::date) as evidence, app.open_date_conflicts(p.id) as conflicts, p.phase from project p where p.id = ${projectId}`,
    )
  ).rows[0];
  if (!row?.evidence) return { ready: 0, total: 0, closure: { ready: 0, total: 0 }, read: null };
  const evidence: ReadinessEvidence = { ...row.evidence, dateConflicts: row.conflicts ?? 0, reports: await reportReadiness(tx, projectId, today) };
  const marks = (await tx.execute<{ key: string; status: ReadinessMarkStatus; note: string }>(sql`select key, status, note from readiness_mark where project_id = ${projectId} order by key`)).rows;
  const agile = await agileReadiness(tx, projectId, row.evidence.agile);
  const items = (stage: Stage) => [...assessReadiness(stage, evidence, marks), ...(agile ? assessAgileReadiness(stage, agile, marks) : [])];
  const count = (stage: Stage): Counted => {
    const counted = items(stage).filter((i) => i.status !== 'not_applicable');
    return { ready: counted.filter((i) => i.status === 'ready').length, total: counted.length };
  };
  return { ...count(row.phase), closure: count('closing'), read: { phase: row.phase, evidence, marks, agile } };
}

/** What the figures are worked out from, read as the manager, and its fingerprint. */
async function readSources(tx: Tx, projectId: string, managerId: string, day: string) {
  const plan = await readPlan(tx, projectId, managerId);
  const rows = await readEntries(tx, projectId, { kinds: COUNTED_KINDS, state: 'confirmed' });
  const people = await peopleOf(tx, projectId);
  const decisions = (
    await tx.execute<{ status: 'open' | 'decided'; decide_by: string | null }>(
      sql`select status, decide_by::text from decision where project_id = ${projectId} and kind = 'general' order by id`,
    )
  ).rows;
  const readiness = await currentReadiness(tx, projectId, day);
  const budget = await readBudgetSummary(tx, projectId);
  // The closure packs sent, with how each was answered (the join's keys).
  const packs = (
    await tx.execute<{ id: string; outcome: 'signed' | 'declined' | null }>(
      sql`select o.id, o.outcome::text as outcome from outgoing o join closure_pack c on c.outgoing_id = o.id where o.project_id = ${projectId} and o.status = 'sent' order by o.id`,
    )
  ).rows;
  // The milestones' acceptances, so a key milestone's done day read from them is worked out again when one is recorded.
  const acceptances = (
    await tx.execute<{ task_id: string; status: string; accepted_on: string | null; deemed_on: string | null; delivered_on: string }>(
      sql`select task_id, status::text as status, accepted_on::text, deemed_on::text, delivered_on::text from acceptance where project_id = ${projectId} order by task_id`,
    )
  ).rows;
  const read = {
    day,
    // What is counted: figures recorded before a count was added are worked out again.
    counted: PORTFOLIO_FIGURE_KEYS,
    plan,
    // Kept by milestone in the plan, a map, which this digest would not read.
    delivered: plan ? [...plan.delivered] : null,
    acceptances,
    entries: rows,
    people: [...people.values()],
    decisions,
    readiness: readiness.read,
    packs,
    budget: budget ? { case: budget.forecast.case, spent: String(budget.forecast.spentMinor), earned: String(budget.forecast.earnedMinor), atRate: String(budget.forecast.atRateMinor) } : null,
  };
  return { plan, rows, people, decisions, readiness, budget, packs, fingerprint: createHash('sha256').update(JSON.stringify(read)).digest('hex') };
}

/**
 * Works out and records the project's figures for the status run's day, as `managerId`, unless what
 * they are worked out from is unchanged since they were recorded. An archived project's figures stand
 * as they were: it is never worked out again.
 */
export async function workOutFigures(db: Db, orgId: string, managerId: string, projectId: string, run: StatusRun, pinned: string | undefined): Promise<void> {
  await withContext(db, { userId: managerId, orgId }, async (tx) => {
    if (pinned) await tx.execute(sql`select set_config('app.today', ${pinned}, true)`);
    const project = (await tx.execute<{ time_zone: string; archived: boolean }>(sql`select time_zone, archived_at is not null as archived from project where id = ${projectId}`)).rows[0];
    if (!project || project.archived) return;
    const day = todayIn(project.time_zone, pinned);
    const sources = await readSources(tx, projectId, managerId, day);
    const kept = (await tx.execute<{ evidence_key: string; computed_on: string }>(sql`select evidence_key, computed_on::text from portfolio_figures where project_id = ${projectId}`)).rows[0];
    if (kept && kept.evidence_key === sources.fingerprint && kept.computed_on === day) return;
    if (!sources.plan) return;
    const { snapshot } = computePlan(sources.plan, day);
    // Built with no check-in given, so no reason from an owner's word can be among them (E128).
    const commitments = buildCommitments({
      today: day,
      tasks: [...commitmentTasks(snapshot), ...(await flowCommitmentTasks(tx, sources.plan, day))],
      links: snapshot.links,
      checkins: [],
      managerPersonId: snapshot.managerPersonId,
    });
    const unlinked = new Set(snapshot.tasks.filter((t) => t.unlinked).map((t) => t.id));
    const entries = sources.rows.map((r) => entryView(r, sources.people, 'manager', null, day));
    const f = sources.budget?.forecast;
    const figures = portfolioFigures({
      today: day,
      commitments: commitments.map((c) => ({ ...c, unlinked: unlinked.has(c.taskId) })),
      entries: entries.map((e) => ({ kind: e.kind, open: e.open, pastItsDate: e.pastItsDate, needsAttention: e.needsAttention })),
      decisions: sources.decisions.map((d) => ({ open: d.status === 'open', decideBy: d.decide_by })),
      readiness: sources.readiness,
      budget: f && f.case !== 'no_lines' ? { spentMinor: f.spentMinor, workDoneMinor: f.earnedMinor, forecastMinor: f.atRateMinor } : null,
      closure: { done: sources.readiness.closure.ready, total: sources.readiness.closure.total },
      packs: sources.packs.map((p) => ({ answered: p.outcome !== null, accepted: p.outcome === 'signed' })),
    });
    // The milestone that carries the contract date, done: the day the status rule reads as its finish (E144 and E164,
    // `finishedOf` in packages/domain/src/forecast.ts): the day it was delivered, else its actual finish; never its
    // planned finish, and never a day after the figures' own.
    // With none, the row says no day rather than make one up.
    const done = run.result.forecast.case === 'finished' ? (run.result.forecast.done?.on ?? null) : null;
    const keyDoneOn = done !== null && done <= day ? done : null;
    await tx.execute(
      sql`select app.record_portfolio_figures(${projectId}, ${day}::date, ${JSON.stringify(figures)}::jsonb, ${sources.fingerprint}, ${keyDoneOn}::date)`,
    );
  });
}
