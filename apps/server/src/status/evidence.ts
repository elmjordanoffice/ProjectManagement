/**
 * The status rule's evidence, as the rule reads it (docs/reports-and-sponsor.md section 9.5;
 * docs/architecture.md section 3.9). `app.status_evidence(project, day)` returns the records the rule
 * rests on, to the managers of the project only, with no person, name or amount beyond the budget's
 * totals, and the database's own fingerprint of them. The rule (packages/domain `StatusEvidence`) also needs what
 * its reasons name: each task's name, each payment request's title and amount, the dates our duties
 * fall on with their labels and clauses, the costs by the day they were incurred, and the day each done
 * task was done. Those are read here, beside the evidence, by a manager of the project, who reads them all;
 * none of them changes the status, and the fingerprint stays the database's.
 *
 * The evidence stays on the server: nothing here is returned by a route.
 */
import { ALL_DATES, occurrences, type AgileEvidence, type DueRule, type ItemKind, type ScheduleEvidence, type SprintTotals, type StatusEvidence } from '@almodeer/domain';
import type { ConstraintType, LinkType, SprintState } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import { loadDue } from '../living/load';

/** A dated rule of the contract (a duty, a report or a meeting), with its marks, as the evidence holds it. */
export interface EvidenceDuty {
  id: string;
  kind: 'duty' | 'report' | 'meeting';
  mode: DueRule['mode'];
  owedBy: DueRule['owedBy'];
  source: DueRule['source'];
  factId: string | null;
  factKey: string | null;
  anchor: 'fact' | 'task_start' | 'task_finish' | 'date' | null;
  anchorOn: string | null;
  offsetN: number | null;
  offsetUnit: string | null;
  offsetDirection: 'before' | 'after' | null;
  everyN: number | null;
  everyUnit: 'weeks' | 'months' | null;
  firstOn: string | null;
  untilOn: string | null;
  remindDays: number;
  confirmedOn: string;
  marks: { on: string; status: 'done' | 'not_needed' }[];
}

/** The evidence exactly as `app.status_evidence` writes it (migration 0026). */
export interface RawEvidence {
  day: string;
  project: { startsOn: string | null; finishesOn: string | null; timeZone: string; workingWeekdays: number[]; holidays: string[]; currency: string };
  parties: { id: string; kind: string }[];
  tasks: {
    id: string;
    parentId: string | null;
    position: number;
    duration: number;
    mode: 'auto' | 'manual';
    manualStart: string | null;
    constraintType: ConstraintType;
    constraintDate: string | null;
    deadline: string | null;
    deadlineSource: string | null;
    altDeadline: string | null;
    altDeadlineSource: string | null;
    percentComplete: number;
    status: 'not_started' | 'in_progress' | 'done';
    owedToPartyId: string | null;
  }[];
  links: { id: string; predecessorId: string; successorId: string; type: LinkType; lag: number; lagUnit: 'd' | '%' }[];
  baseline: { id: string; savedAt: string; tasks: Record<string, { start: string; finish: string; duration: number }> } | null;
  acceptances: { id: string; taskId: string; partyId: string | null; status: string }[];
  requests: { id: string; receivedOn: string; decided: boolean }[];
  payments: { id: string; toPartyId: string | null; sentOn: string | null; dueOn: string | null; outcome: string | null; outcomeOn: string | null }[];
  duties: EvidenceDuty[];
  facts: { id: string; kind: string; key: string; hash: string; fields: unknown }[];
  budget: { budgetMinor: string; spentMinor: string; workDoneMinor: string; costsTo: string | null; lines: number; costs: number };
  confidence: { on: string; count: number }[];
  /** For a project whose work runs in sprints or in continuous flow only (migrations 0045 and 0060): no name and no person. */
  agile?: RawAgileEvidence;
}

/** The agile part of the evidence as `app.agile_evidence` writes it. */
export interface RawAgileEvidence {
  cadence: 'sprints' | 'flow';
  sprintWeeks: number;
  estimates: 'points' | 'items';
  sprints: {
    id: string;
    number: number;
    phaseId: string | null;
    startsOn: string;
    endsOn: string;
    state: SprintState;
    startedOn: string | null;
    closedOn: string | null;
    plannedItems: number | null;
    plannedPoints: number | null;
    plannedUnestimated: number | null;
    doneItems: number | null;
    donePoints: number | null;
    doneUnestimated: number | null;
  }[];
  releases: { id: string; number: number; milestoneId: string | null; plannedOn: string | null; deliveredOn: string | null }[];
  phases: { id: string; plannedSprints: number }[];
  items: { id: string; kind: ItemKind; inBacklog: boolean; sprintId: string | null; releaseId: string | null; estimate: number | null; status: 'not_started' | 'in_progress' | 'done' }[];
  baselineReleases: Record<string, string> | null;
  /** In continuous flow only: the day each item that is done was last finished. */
  finished?: { id: string; on: string }[];
}

/** Points as whole tenths, as the agile modules count them: 2.5 points is 25. */
export const tenthsOf = (points: number | string | null): number | null => (points === null ? null : Math.round(Number(points) * 10));

/** What a sprint recorded at its start or its close: points only when no item lacked an estimate. */
export function sprintTotals(items: number | null, points: number | string | null, unestimated: number | null): SprintTotals | null {
  if (items === null) return null;
  return { items, pointsTenths: (unestimated ?? 0) > 0 ? null : tenthsOf(points ?? 0) };
}

/** The agile evidence as the rule reads it, with each release's name as the project holds it (empty for "Release {n}" in the reader's language). */
export function agileEvidenceOf(raw: RawAgileEvidence, approach: 'agile' | 'hybrid', releaseNames: ReadonlyMap<string, string>): AgileEvidence {
  return {
    approach,
    cadence: raw.cadence,
    ...(raw.finished ? { finished: raw.finished.map((f) => ({ id: f.id, on: f.on })) } : {}),
    sprintWeeks: raw.sprintWeeks,
    estimates: raw.estimates,
    phases: raw.phases.map((p) => ({ id: p.id, plannedSprints: p.plannedSprints })),
    sprints: raw.sprints.map((x) => ({
      id: x.id,
      number: x.number,
      startsOn: x.startsOn,
      endsOn: x.endsOn,
      state: x.state,
      phaseId: x.phaseId,
      planned: sprintTotals(x.plannedItems, x.plannedPoints, x.plannedUnestimated),
      done: sprintTotals(x.doneItems, x.donePoints, x.doneUnestimated),
    })),
    releases: raw.releases.map((r) => ({ id: r.id, number: r.number, name: releaseNames.get(r.id) ?? '', milestoneId: r.milestoneId, plannedOn: r.plannedOn, deliveredOn: r.deliveredOn })),
    items: raw.items.map((i) => ({ id: i.id, kind: i.kind, sprintId: i.sprintId, releaseId: i.releaseId, estimateTenths: tenthsOf(i.estimate), done: i.status === 'done' })),
  };
}

/** The parties outside the team: a task owed to one of them is owed to another party. */
const OUR_SIDE = new Set(['internal', 'sponsor']);

/** An acceptance that counts as met: accepted, or counted as accepted under the contract. */
const ACCEPTED = new Set(['accepted', 'deemed']);

/** Our duties' kinds: the contract's own duties and its reports (a report rule's date is marked done when its report is sent). */
const DUTY_KINDS = new Set(['duty', 'report']);

/** The day of a moment in a time zone, as YYYY-MM-DD. */
export function dayIn(at: string | Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(typeof at === 'string' ? new Date(at) : at);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** What the rule reads, with the database's fingerprint and the evidence as the database wrote it. */
export interface ReadEvidence {
  raw: RawEvidence;
  fingerprint: string;
  evidence: StatusEvidence;
}

/**
 * The records `app.status_evidence` gives for a project's day, with the database's fingerprint: the
 * one place the server reads them. Null for anyone but a manager of the project (migration 0038).
 */
async function readEvidenceRecords(tx: Tx, projectId: string, day: string): Promise<{ evidence: RawEvidence; fingerprint: string } | null> {
  const row = (await tx.execute<{ evidence: RawEvidence | null; fingerprint: string }>(sql`select evidence, fingerprint from app.status_evidence(${projectId}, ${day}::date)`)).rows[0];
  return row?.evidence ? { evidence: row.evidence, fingerprint: row.fingerprint } : null;
}

/**
 * Reads the evidence for a project's day and maps it to what the rule reads. Run by a manager of the
 * project (the status pipeline acts as one for every reader), so the names, titles, amounts and rules
 * it adds are all readable. Null for anyone but a manager, or when the project is gone.
 */
export async function readStatusEvidence(tx: Tx, projectId: string, day: string, userId: string, pinned: string | undefined): Promise<ReadEvidence | null> {
  const row = await readEvidenceRecords(tx, projectId, day);
  if (!row) return null;
  const raw = row.evidence;

  const names = new Map(
    (await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${projectId}`)).rows.map((r) => [r.id, r.name]),
  );
  // The day each done task was done: its actual finish from the progress history; failing that, the day its
  // latest acceptance was recorded (accepted, or counted as accepted), else the day it was delivered. Never a
  // planned date. It moves no reason: the forecast reads it once the key date's milestone is done.
  const finished = new Map(
    (
      await tx.execute<{ id: string; on: string | null }>(
        sql`select t.id, coalesce(t.actual_finish_on,
                   (select coalesce(a.accepted_on, a.deemed_on, a.delivered_on) from acceptance a where a.task_id = t.id order by a.round desc, a.id desc limit 1))::text as on
            from plan_task t where t.project_id = ${projectId} and (t.status = 'done' or t.percent_complete >= 100)`,
      )
    ).rows.map((r) => [r.id, r.on]),
  );
  const outside = new Set(raw.parties.filter((p) => !OUR_SIDE.has(p.kind)).map((p) => p.id));
  const schedule: ScheduleEvidence = {
    startsOn: raw.project.startsOn,
    finishesOn: raw.project.finishesOn,
    calendar: { workingWeekdays: raw.project.workingWeekdays, holidays: raw.project.holidays },
    // The order the plan reads them in: parents first, then by position, so the engine numbers them as the Schedule does.
    tasks: [...raw.tasks]
      .sort((a, b) => (a.parentId === null ? 0 : 1) - (b.parentId === null ? 0 : 1) || (a.parentId ?? '').localeCompare(b.parentId ?? '') || a.position - b.position || a.id.localeCompare(b.id))
      .map((t) => ({
        id: t.id,
        parentId: t.parentId,
        position: t.position,
        name: names.get(t.id) ?? '',
        duration: t.duration,
        mode: t.mode,
        manualStart: t.manualStart,
        constraintType: t.constraintType,
        constraintDate: t.constraintDate,
        deadline: t.deadline,
        deadlineSource: t.deadlineSource,
        altDeadline: t.altDeadline,
        altDeadlineSource: t.altDeadlineSource,
        percentComplete: t.percentComplete,
        status: t.status,
        owedToParty: t.owedToPartyId !== null && outside.has(t.owedToPartyId),
        ...(finished.has(t.id) ? { finishedOn: finished.get(t.id) ?? null } : {}),
      })),
    links: raw.links.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: l.lag, lagUnit: l.lagUnit })),
    baseline: raw.baseline ? { savedOn: dayIn(raw.baseline.savedAt, raw.project.timeZone), tasks: raw.baseline.tasks } : null,
  };

  // Payment requests sent: their titles and amounts, which the reasons name for the managers.
  const sent = raw.payments.filter((p) => p.dueOn !== null);
  const titled = sent.length
    ? new Map(
        (
          await tx.execute<{ id: string; title: string; amount_minor: string | null }>(
            sql`select id, title, (content->>'amountMinor') as amount_minor from outgoing where id = any(${sql.param(sent.map((p) => p.id))}::uuid[])`,
          )
        ).rows.map((r) => [r.id, r]),
      )
    : new Map<string, { title: string; amount_minor: string | null }>();

  // Our duties' dates, from the contract's rules as Contract → Dates works them out.
  const ours = raw.duties.filter((d) => DUTY_KINDS.has(d.kind) && (d.owedBy === 'supplier' || d.owedBy === 'both'));
  const duties: StatusEvidence['duties'][number][] = [];
  if (ours.length > 0) {
    const due = await loadDue(tx, projectId, userId, pinned);
    const wanted = new Set(ours.map((d) => d.id));
    for (const rule of due.rules) {
      if (!wanted.has(rule.id)) continue;
      for (const o of occurrences(rule, { ...due.ctx, today: day }, ALL_DATES)) {
        if (o.on === null || o.state === 'earlier' || o.state === 'marked') continue;
        duties.push({ id: rule.id, on: o.on, label: o.subject?.label ?? rule.label, clause: rule.clause });
      }
    }
    duties.sort((a, b) => a.on.localeCompare(b.on) || a.label.localeCompare(b.label));
  }

  // The costs entered, summed by the day they were incurred, so the day they pass the budget is known.
  const costs =
    raw.budget.costs > 0
      ? (
          await tx.execute<{ on: string; amount_minor: string }>(
            sql`select incurred_on::text as on, sum(amount_minor)::text as amount_minor from cost_entry where project_id = ${projectId} group by incurred_on order by incurred_on`,
          )
        ).rows.map((r) => ({ on: r.on, amountMinor: r.amount_minor }))
      : [];

  const evidence: StatusEvidence = {
    schedule,
    accepted: [...new Set(raw.acceptances.filter((a) => ACCEPTED.has(a.status)).map((a) => a.taskId))],
    duties,
    payments: sent.map((p) => ({
      id: p.id,
      label: titled.get(p.id)?.title ?? '',
      amountMinor: titled.get(p.id)?.amount_minor ?? '0',
      dueOn: p.dueOn!,
      paid: p.outcome === 'paid',
    })),
    budget:
      raw.budget.lines === 0
        ? null
        : { currency: raw.project.currency.trim(), lines: raw.budget.lines, plannedMinor: raw.budget.budgetMinor, earnedMinor: raw.budget.workDoneMinor, costs },
    confidence: raw.confidence.map((c) => ({ from: c.on, count: c.count })),
  };
  // A project whose work runs in sprints is read by the rule's version 2 (docs/delivery-and-agile.md section 17.3).
  if (raw.agile) {
    const project = (await tx.execute<{ approach: string }>(sql`select approach::text from project where id = ${projectId}`)).rows[0]!;
    const releaseNames = new Map(
      (await tx.execute<{ id: string; name: string | null }>(sql`select id, name from release where project_id = ${projectId}`)).rows.map((r) => [r.id, r.name ?? '']),
    );
    evidence.agile = agileEvidenceOf(raw.agile, project.approach === 'agile' ? 'agile' : 'hybrid', releaseNames);
  }
  return { raw, fingerprint: row.fingerprint, evidence };
}
