/**
 * The decision log as each reader may read it (docs/living-plans.md section 10; docs/spaces-and-
 * registers.md sections 6.6 and 10; migration 0021): the managers read every decision; a team member
 * or the sponsor reads those that involve them, never one on a client request. Row-level security
 * decides; nothing here widens it. What happened since and what has changed since the decision are
 * composed by code when read, never stored.
 */
import {
  ALL_DATES,
  CODE_OPTION_IDS,
  changesSince,
  DecisionEvidenceSchema,
  DecisionOptionsSchema,
  DeputyReadingSchema,
  leadsTo,
  occurrences,
  pastDecideBy,
  toLookBackOn,
  type DecisionChange,
  type DecisionCite,
  type DecisionEvidence,
  type DecisionKind,
  type DecisionOption,
  type DecisionOutcome,
  type DecisionState,
  type DeputyReading,
  type PersonRef,
  type SponsorAsk,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { loadCommitments } from '../commitments/load';
import { computePlan, readPlan, type PlanSnapshot, type PlanTaskView } from '../plan/snapshot';
import { currentFacts, loadDue } from '../living/load';
import { personRef } from '../registers/load';
import { doneDays } from '../status/doneDays';

export type DecisionRow = {
  id: string;
  project_id: string;
  kind: DecisionKind;
  question: string;
  context: string | null;
  change_request_id: string | null;
  task_id: string | null;
  issue_id: string | null;
  finding_id: string | null;
  replaces_id: string | null;
  involved_person_ids: string[];
  agreed_with_person_ids: string[];
  decide_by: string | null;
  options: unknown;
  deputy_reading: unknown;
  raised_on: string;
  status: DecisionState;
  /** The day its work was done, where that closed it. */
  closed_on: string | null;
  chosen_option: string | null;
  reason: string | null;
  evidence: unknown;
  decided_by_name: string | null;
  decided_on: string | null;
  new_due_on: string | null;
  look_back_on: string | null;
  outcome: DecisionOutcome | null;
  outcome_note: string | null;
  outcome_on: string | null;
  outcome_by_name: string | null;
  /** A question addressed to the sponsor (docs/reports-and-sponsor.md section 11.2): to whom, what is asked, and when and by whom it was asked. */
  addressed_to_person_id: string | null;
  asks: SponsorAsk | null;
  asked_at: string | null;
  asked_by: string | null;
  asked_by_name: string | null;
  /** The last time the project manager reminded the sponsor of it. */
  reminded_at: string | null;
  version: number;
};

/**
 * Where a decision of `decision d` stands. A slip asks what to do about work that will miss its date, so once that work is
 * done, marked so or accepted by its party, nothing is left to decide: it reads as closed, without anyone closing it, and
 * as open again when the work turns out not to be done.
 */
export const decisionState = (projectId: string) =>
  sql<DecisionState>`case when d.kind = 'slip' and d.status = 'open' and exists (
      select 1 from plan_task st where st.id = d.task_id and (st.status = 'done' or st.id in (select a.task_id from app.accepted_milestones(${projectId}) a)))
    then 'closed' else d.status end`;

/** The decisions the reader may read, oldest first; or one of them. */
export async function readDecisions(tx: Tx, projectId: string, id?: string): Promise<DecisionRow[]> {
  const rows = (
    await tx.execute<Omit<DecisionRow, 'closed_on'>>(
      sql`select d.id, d.project_id, d.kind, d.question, d.context, d.change_request_id, d.task_id, d.issue_id, d.finding_id, d.replaces_id,
                 d.involved_person_ids::text[], d.agreed_with_person_ids::text[], d.decide_by::text, d.options, d.deputy_reading, d.raised_on::text,
                 ${decisionState(projectId)} as status, d.chosen_option, d.reason, d.evidence, ub.name as decided_by_name, d.decided_on::text, d.new_due_on::text, d.look_back_on::text,
                 d.outcome, d.outcome_note, d.outcome_on::text, uo.name as outcome_by_name,
                 d.addressed_to_person_id, d.asks, to_char(d.asked_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as asked_at, d.asked_by, ua.name as asked_by_name,
                 to_char(d.reminded_at[cardinality(d.reminded_at)] at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as reminded_at, d.version
          from decision d left join app_user ub on ub.id = d.decided_by left join app_user uo on uo.id = d.outcome_by left join app_user ua on ua.id = d.asked_by
          where d.project_id = ${projectId} ${id ? sql`and d.id = ${id}` : sql``}
          order by d.raised_on, d.created_at, d.id`,
    )
  ).rows;
  const done = rows.some((r) => r.status === 'closed') ? await doneDays(tx, projectId) : null;
  return rows.map((r) => ({ ...r, closed_on: (r.status === 'closed' && r.task_id && done?.get(r.task_id)) || null }));
}

export async function mustReadDecision(tx: Tx, id: string): Promise<DecisionRow> {
  const project = (await tx.execute<{ project_id: string }>(sql`select project_id from decision where id = ${id}`)).rows[0];
  const row = project ? (await readDecisions(tx, project.project_id, id))[0] : undefined;
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/**
 * Who reads a decision besides the project's managers, by name: the rule the table itself is read by (`decision_select`,
 * migration 0026), asked of everyone on the project instead of the one who reads. A manager is told it before they decide.
 */
export async function otherReaders(tx: Tx, row: Pick<DecisionRow, 'id' | 'project_id'>): Promise<string[]> {
  return (
    await tx.execute<{ name: string }>(
      sql`select reader.name
          from decision d
          join project_member pm on pm.project_id = d.project_id and pm.access_ended_at is null and pm.role in ('team', 'sponsor')
          join membership m on m.org_id = pm.org_id and m.user_id = pm.user_id and m.role <> 'guest'
          join lateral (select pe.id, pe.name from person pe where pe.project_id = pm.project_id and pe.user_id = pm.user_id
                        order by (pe.id = pm.person_id) desc nulls last, pe.id limit 1) reader on true
          where d.id = ${row.id} and d.project_id = ${row.project_id} and d.kind <> 'request'
            and (((pm.role = 'team' or d.kind <> 'slip')
                  and exists (select 1 from person pe where pe.id = any (d.involved_person_ids || d.agreed_with_person_ids) and pe.user_id = pm.user_id))
                 or (pm.role = 'sponsor' and d.asked_at is not null
                     and exists (select 1 from person pe where pe.id = d.addressed_to_person_id and pe.user_id = pm.user_id)))
          order by reader.name, reader.id`,
    )
  ).rows.map((r) => r.name);
}

export function optionsOf(row: Pick<DecisionRow, 'options'>): DecisionOption[] {
  const parsed = DecisionOptionsSchema.safeParse(row.options);
  return parsed.success ? parsed.data : [];
}

/**
 * The decisions with their options' sources as the reader may read them (docs/spaces-and-registers.md
 * section 16; docs/architecture.md section 4.1). The managers read every source. Anyone else reads a
 * confirmed fact and a task; a register entry, an earlier decision or a clause of the contract only
 * when row-level security lets them read it; and never an issue or an answer of the reading or a date
 * of the contract, which are the managers'.
 */
export async function withReadableCites<T extends Pick<DecisionRow, 'options'>>(tx: Tx, rows: readonly T[], managing: boolean): Promise<T[]> {
  if (managing) return [...rows];
  const cites = rows.flatMap((r) => optionsOf(r).flatMap((o) => o.cites ?? []));
  const readable = async (table: 'register_entry' | 'decision' | 'passage', kind: DecisionCite['kind']): Promise<Set<string>> => {
    const ids = [...new Set(cites.filter((c) => c.kind === kind).map((c) => c.id))];
    if (ids.length === 0) return new Set();
    return new Set((await tx.execute<{ id: string }>(sql`select id from ${sql.raw(table)} where id = any(${sql.param(ids)}::uuid[])`)).rows.map((r) => r.id));
  };
  const entries = await readable('register_entry', 'entry');
  const decisions = await readable('decision', 'decision');
  const clauses = await readable('passage', 'clause');
  const reads = (c: DecisionCite) =>
    c.kind === 'fact' || c.kind === 'task' || (c.kind === 'entry' && entries.has(c.id)) || (c.kind === 'decision' && decisions.has(c.id)) || (c.kind === 'clause' && clauses.has(c.id));
  return rows.map((r) => ({ ...r, options: optionsOf(r).map((o) => (o.cites ? { ...o, cites: o.cites.filter(reads) } : o)) }));
}

export function readingOf(row: Pick<DecisionRow, 'deputy_reading'>): DeputyReading | null {
  const parsed = DeputyReadingSchema.safeParse(row.deputy_reading);
  return parsed.success ? parsed.data : null;
}

export function evidenceOf(row: Pick<DecisionRow, 'evidence'>): DecisionEvidence | null {
  const parsed = DecisionEvidenceSchema.safeParse(row.evidence);
  return parsed.success ? parsed.data : null;
}

/** One option as the app shows it: code's options are worded in the reader's language by their id. */
export interface OptionView extends DecisionOption {
  coded: boolean;
}

export interface DecisionListItem {
  id: string;
  kind: DecisionKind;
  /** Asked of the sponsor, who answers it (docs/reports-and-sponsor.md section 11.2): open, but not waiting for the managers. */
  askedOfSponsor: boolean;
  /** Whom it was asked of, and whether that is the reader. */
  askedOf: { name: string; me: boolean } | null;
  question: string;
  raisedOn: string;
  decideBy: string | null;
  status: DecisionState;
  /** The day its work was done, where that closed it. */
  closedOn: string | null;
  chosen: OptionView | null;
  reason: string | null;
  decidedOn: string | null;
  decidedBy: string | null;
  lookBackOn: string | null;
  outcome: DecisionOutcome | null;
  outcomeNote: string | null;
  involved: PersonRef[];
  agreed: PersonRef[];
  replacesId: string | null;
  /** A request decision's request, whose page holds it (the managers only read these). */
  changeRequestId: string | null;
  taskId: string | null;
  taskName: string | null;
  options: number;
  late: boolean;
  toLookBack: boolean;
}

export const optionView = (o: DecisionOption): OptionView => ({ ...o, coded: o.origin === 'code' && CODE_OPTION_IDS.includes(o.id) });

export function listItem(row: DecisionRow, people: Map<string, PersonRef>, tasks: Map<string, string>, today: string, { me = null, manages = false }: { me?: string | null; /** The reader manages the project: of them alone is looking back asked. */ manages?: boolean } = {}): DecisionListItem {
  const options = optionsOf(row);
  const chosen = options.find((o) => o.id === row.chosen_option);
  const askedOf = row.asked_at !== null && row.addressed_to_person_id ? personRef(people, row.addressed_to_person_id) : null;
  const decision = { status: row.status, decideBy: row.decide_by, lookBackOn: row.look_back_on, outcome: row.outcome };
  return {
    id: row.id,
    kind: row.kind,
    askedOfSponsor: row.asked_at !== null,
    askedOf: askedOf && { name: askedOf.name, me: askedOf.id === me },
    question: row.question,
    raisedOn: row.raised_on,
    decideBy: row.decide_by,
    status: row.status,
    closedOn: row.closed_on,
    chosen: chosen ? optionView(chosen) : null,
    reason: row.reason,
    decidedOn: row.decided_on,
    decidedBy: row.decided_by_name,
    lookBackOn: row.look_back_on,
    outcome: row.outcome,
    outcomeNote: row.outcome_note,
    involved: row.involved_person_ids.map((id) => personRef(people, id)).filter((p): p is PersonRef => p !== null),
    agreed: row.agreed_with_person_ids.map((id) => personRef(people, id)).filter((p): p is PersonRef => p !== null),
    replacesId: row.replaces_id,
    changeRequestId: row.change_request_id,
    taskId: row.task_id,
    taskName: row.task_id ? (tasks.get(row.task_id) ?? null) : null,
    options: options.length,
    late: pastDecideBy(decision, today),
    toLookBack: manages && toLookBackOn(decision, today),
  };
}

/** The Schedule as the reader may read it today; null for anyone who reads none. */
export async function planNow(tx: Tx, projectId: string, userId: string, today: string): Promise<PlanSnapshot | null> {
  const plan = await readPlan(tx, projectId, userId);
  return plan && computePlan(plan, today).snapshot;
}

/** What a decision about a piece of work rests on: when it is due and lands, how long it is now and was in the first plan, and the first dated milestone that waits for it. */
export function restsOn(snapshot: PlanSnapshot, taskId: string) {
  const own = snapshot.tasks.find((t) => t.id === taskId);
  if (!own) return null;
  const dated = (t: PlanTaskView) => ({ name: t.name, milestone: t.milestone, start: t.start, due: t.due, lands: t.expected, doneOn: t.doneOn });
  const next = own.doneOn ? null : leadsTo(taskId, snapshot.tasks.map((t) => ({ ...t, due: t.deadlines[0]?.date ?? null })), snapshot.links);
  return {
    ...dated(own),
    started: own.status !== 'not_started',
    /** Working days: a milestone and a phase have none of their own. */
    days: own.milestone || own.summary ? null : { now: own.duration, first: own.baseline?.duration ?? null },
    next: next && dated(snapshot.tasks.find((t) => t.id === next.id)!),
  };
}

/** The Schedule's tasks the reader may read, with their dates as the Schedule computes them today. */
export async function scheduleNow(tx: Tx, projectId: string, userId: string, today: string) {
  return tasksOf(await planNow(tx, projectId, userId, today));
}

export function tasksOf(snapshot: PlanSnapshot | null) {
  if (!snapshot) return new Map<string, { name: string; start: string | null; finish: string | null; deadline: string | null; percent: number; status: string; doneOn: string | null }>();
  return new Map(snapshot.tasks.map((t) => [t.id, { name: t.name, start: t.start, finish: t.finish, deadline: t.deadlines[0]?.date ?? null, percent: t.percentComplete, status: t.status, doneOn: t.doneOn, delivered: t.delivered }]));
}

/** The date each contract rule a decision rests on gives today: its first date, as the calendar computes it. */
export async function ruleDatesNow(tx: Tx, projectId: string, userId: string, pinned: string | undefined, ruleIds: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ruleIds.length === 0) return out;
  const due = await loadDue(tx, projectId, userId, pinned);
  for (const rule of due.rules.filter((r) => ruleIds.includes(r.id))) {
    const first = occurrences(rule, due.ctx, ALL_DATES).find((o) => o.on !== null);
    if (first?.on) out.set(rule.id, first.on);
  }
  return out;
}

/**
 * What has changed since the project manager decided, for the managers: the facts the options cited,
 * the contract dates and the task dates kept with the decision, compared with today, and the dates that
 * have passed since with the work not done, with what holds it up (`heldUpBy`). Each change is named,
 * never judged.
 */
export async function changedSince(tx: Tx, row: DecisionRow, userId: string, today: string, pinned: string | undefined): Promise<DecisionChange[]> {
  const kept = evidenceOf(row);
  if (!kept || !row.decided_on) return [];
  const schedule = await scheduleNow(tx, row.project_id, userId, today);
  const held = new Map((await loadCommitments(tx, row.project_id, userId, pinned))?.commitments.map((c) => [c.taskId, c.heldUpBy]));
  const tasks = new Map([...schedule].map(([id, t]) => [id, { ...t, done: t.status === 'done', heldUpBy: held.get(id) ?? [] }]));
  const dueDates = await ruleDatesNow(tx, row.project_id, userId, pinned, kept.dueDates.map((d) => d.ruleId));
  // A request's assessment date is kept under its rule; it is the request's own date, not the rule's first.
  if (row.kind === 'request' && row.change_request_id) {
    const cr = (await tx.execute<{ assess_by: string | null; assess_rule_id: string | null }>(sql`select assess_by::text, assess_rule_id from change_request where id = ${row.change_request_id}`)).rows[0];
    if (cr?.assess_rule_id && cr.assess_by) dueDates.set(cr.assess_rule_id, cr.assess_by);
  }
  return changesSince(kept, { facts: await currentFacts(tx, row.project_id), dueDates, tasks, today, decidedOn: row.decided_on });
}
