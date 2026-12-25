/**
 * The items each measure of the custom report catalogue counts (docs/reports-and-sponsor.md section
 * 12.11), read with fixed, parameterised query parts under the reader's own row-level security. A
 * question never becomes a database query of its own (decision E19): each measure has its part here,
 * and packages/domain `runReport` filters, groups and adds up what they return. Whoever opens a saved
 * report sees what they may read: the database leaves out the rows they may not, and a measure meant
 * for other readers (MEASURE_INFO's `readers`) is withheld from them as a whole, so a nought never
 * stands for "not yours to see". Nothing here counts by person.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  buildCommitments,
  CHANGE_STATUSES,
  changeStatus,
  entryNeedsAttention,
  isAtRisk,
  latestOf,
  finishingLate,
  MEASURE_INFO,
  periodRange,
  type ChangeStatus,
  type SentDocumentKind,
  type Measure,
  type MeasureFacts,
  type PartyKind,
  type ReportFact,
  type ReportItem,
  type ReportQuery,
  type Weekday,
} from '@almodeer/domain';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { stuckCommitments } from '../agile/present';
import { commitmentTasks, readCheckins } from '../commitments/load';
import { projectDaySql } from '../plan/clock';
import { computePlan, moveInput, readPlan, type PlanData, type PlanSnapshot } from '../plan/snapshot';
import { entryView, peopleOf, readEntries, type RegisterRole } from '../registers/load';
import { loadBudget } from '../budget/load';

/** Our organisation counts as one party in a custom report: its key among the parties. */
export const OURS = 'ours';

/** Who reads the report: only our side of the project runs custom reports. */
export type Reader = Exclude<RegisterRole, null>;

export interface ReaderContext {
  projectId: string;
  userId: string;
  role: Reader;
  today: string;
  /** The project's first working day of the week, where weeks start. */
  weekStartsOn: Weekday;
}

export interface PartyView {
  /** OURS for our organisation, otherwise the party's id. */
  id: string;
  name: string;
  kind: 'ours' | 'client' | 'vendor';
}

/** Our organisation (internal and sponsor parties) is one party; a partner is an outside party beside the vendors. */
const kindOf = (kind: PartyKind): PartyView['kind'] => (kind === 'internal' || kind === 'sponsor' ? 'ours' : kind === 'client' ? 'client' : 'vendor');

/** The project's parties as a custom report names them, our organisation first and counted once. */
export async function readParties(tx: Tx, projectId: string): Promise<{ parties: PartyView[]; keyOf: (partyId: string | null) => string | null }> {
  const rows = (
    await tx.execute<{ id: string; name: string; kind: PartyKind }>(
      sql`select id, name, kind from party where project_id = ${projectId}
          order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], kind), name`,
    )
  ).rows;
  const ours = rows.find((r) => kindOf(r.kind) === 'ours');
  const parties: PartyView[] = [
    ...(ours ? [{ id: OURS, name: ours.name, kind: 'ours' as const }] : []),
    ...rows.filter((r) => kindOf(r.kind) !== 'ours').map((r) => ({ id: r.id, name: r.name, kind: kindOf(r.kind) })),
  ];
  const byId = new Map(rows.map((r) => [r.id, kindOf(r.kind) === 'ours' ? OURS : r.id]));
  return { parties, keyOf: (partyId) => (partyId ? (byId.get(partyId) ?? null) : null) };
}

/** The top-level phase each task sits under, by the Schedule's outline: a top-level summary task. */
export function phasesOf(tasks: readonly { id: string; parentId: string | null; summary: boolean; name: string }[]): { phases: { id: string; name: string }[]; phaseOf: (taskId: string) => string | null } {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const top = (id: string): string => {
    let at = byId.get(id);
    while (at?.parentId && byId.has(at.parentId)) at = byId.get(at.parentId);
    return at?.id ?? id;
  };
  const phases = tasks.filter((t) => t.parentId === null && t.summary).map((t) => ({ id: t.id, name: t.name }));
  const isPhase = new Set(phases.map((p) => p.id));
  return { phases, phaseOf: (taskId) => (isPhase.has(top(taskId)) ? top(taskId) : null) };
}

interface Plan {
  data: PlanData;
  snapshot: PlanSnapshot;
  /** Each task's finish with unfinished work moved after today (section 6.1). */
  moved: Map<string, string>;
  finishingLate: ReturnType<typeof finishingLate>;
}

/** Reads what each measure of the query counts, as the reader may read it. */
export async function loadFacts(tx: Tx, ctx: ReaderContext, query: Pick<ReportQuery, 'measures' | 'dimensions' | 'filters' | 'period'>): Promise<{ facts: MeasureFacts; names: Map<string, string>; baselineSaved: boolean | null }> {
  const manages = ctx.role === 'manager';
  const { parties, keyOf } = await readParties(tx, ctx.projectId);
  const names = new Map<string, string>(parties.map((p) => [p.id, p.name]));
  const kindOfKey = new Map(parties.map((p) => [p.id, p.kind]));
  const partyBy = (keys: readonly (string | null)[]) => {
    const party = [...new Set(keys.filter((k): k is string => k !== null))];
    return { party, party_kind: [...new Set(party.map((k) => kindOfKey.get(k)).filter((k): k is PartyView['kind'] => !!k))] };
  };

  let plan: Plan | null | undefined;
  const loadPlan = async (): Promise<Plan | null> => {
    if (plan !== undefined) return plan;
    const data = await readPlan(tx, ctx.projectId, ctx.userId);
    if (!data) return (plan = null);
    const { snapshot } = computePlan(data, ctx.today);
    const move = moveUnfinishedWork(moveInput(data, ctx.today));
    const moved = new Map(move.after.tasks.map((t) => [t.id, t.finish]));
    plan = { data, snapshot, moved, finishingLate: data.baseline ? finishingLate(snapshot.tasks, moved) : [] };
    for (const t of snapshot.tasks) if (t.summary && t.parentId === null) names.set(t.id, t.name);
    return plan;
  };

  const facts: MeasureFacts = {};
  for (const measure of query.measures) {
    const readers = MEASURE_INFO[measure].readers;
    const forManagers = readers === 'managers' || (readers === 'managers_sponsor_total' && ctx.role !== 'sponsor');
    if ((forManagers && !manages) || (readers === 'commitments_not_sponsor' && ctx.role === 'sponsor')) {
      facts[measure] = 'withheld';
      continue;
    }
    if ((readers === 'schedule' && measure !== 'items_done' && measure !== 'points_done') || readers === 'commitments' || readers === 'commitments_not_sponsor') {
      const p = await loadPlan();
      if (!p) facts[measure] = 'withheld';
      else facts[measure] = readers === 'schedule' ? scheduleFacts(measure, p, partyBy, keyOf) : await commitmentFacts(tx, measure, p, ctx, partyBy, keyOf);
      continue;
    }
    if (readers === 'risk_register' || readers === 'issue_log') facts[measure] = await entryFacts(tx, measure, ctx);
    else if (readers === 'decision_log') facts[measure] = await decisionFacts(tx, measure, ctx);
    else if (measure === 'change_requests' || measure === 'client_requests') facts[measure] = await changeFacts(tx, measure, ctx);
    else if (measure === 'deliveries') facts[measure] = await deliveryFacts(tx, ctx, partyBy, keyOf);
    else if (measure === 'amount_requested' || measure === 'amount_paid' || measure === 'amount_overdue') facts[measure] = await paymentFacts(tx, measure, ctx);
    else if (measure === 'budget' || measure === 'spent' || measure === 'work_done_value') {
      facts[measure] = manages ? await budgetFacts(tx, measure, ctx, names) : await sponsorTotal(tx, measure, ctx, query);
    } else if (measure === 'documents_sent') facts[measure] = await documentFacts(tx, ctx, partyBy, keyOf);
    else if (measure === 'items_done' || measure === 'points_done') facts[measure] = await itemFacts(tx, measure, ctx, names);
  }
  const p = plan ?? (query.measures.some((m) => MEASURE_INFO[m].needsBaseline) ? await loadPlan() : null);
  return { facts, names, baselineSaved: p ? p.data.baseline !== null : null };
}

type PartyBy = (keys: readonly (string | null)[]) => { party: string[]; party_kind: string[] };

/** The Schedule's measures: tasks, those late, those that finish late, milestones and work done. */
function scheduleFacts(measure: Measure, p: Plan, partyBy: PartyBy, keyOf: (id: string | null) => string | null): ReportFact[] {
  const { phaseOf } = phasesOf(p.snapshot.tasks);
  const partyOfPerson = new Map(p.data.people.map((pe) => [pe.id, pe.party_id]));
  const owners = (t: PlanSnapshot['tasks'][number]) => partyBy(t.assignees.map((a) => keyOf(partyOfPerson.get(a.personId) ?? null)));
  const item = (t: PlanSnapshot['tasks'][number]): ReportItem => ({ type: 'task', id: t.id, label: t.name });
  const by = (t: PlanSnapshot['tasks'][number], party: { party: string[]; party_kind: string[] }) => {
    const phase = phaseOf(t.id);
    return { ...party, phase: phase ? [phase] : [], state: [t.status] };
  };
  const tasks = p.snapshot.tasks.filter((t) => !t.summary);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  switch (measure) {
    case 'tasks':
      return tasks.map((t) => ({ value: 1, date: t.finish, by: by(t, owners(t)), item: item(t) }));
    // Late, as the Schedule marks its rows and counts them.
    case 'tasks_overdue':
      return tasks.filter((t) => t.late).map((t) => ({ value: 1, date: t.due, by: by(t, owners(t)), item: item(t) }));
    case 'tasks_late':
    case 'working_days_late':
      return p.finishingLate.flatMap((l) => {
        const t = byId.get(l.taskId);
        return t ? [{ value: measure === 'tasks_late' ? 1 : l.daysLate, date: l.due, by: by(t, owners(t)), item: item(t) }] : [];
      });
    case 'milestones_due':
    case 'milestones_overdue':
    case 'milestones_missed': {
      // By the date the contract gives, the earlier while it gives two (`dueOf`).
      const dated = tasks.filter((t) => t.milestone && (measure === 'milestones_overdue' ? t.late : t.dueSource === 'deadline'));
      // A done milestone is measured on the day it was done; with none recorded, nothing says it finished late. One delivered and waiting, on the day it was delivered.
      const finish = (t: PlanSnapshot['tasks'][number]) => (t.status === 'done' ? (t.doneOn ?? '') : (t.delivered?.on ?? p.moved.get(t.id) ?? t.finish));
      return dated
        .filter((t) => measure !== 'milestones_missed' || finish(t) > t.due!)
        .map((t) => ({ value: 1, date: t.due, by: by(t, partyBy([t.owedToPartyId ? keyOf(t.owedToPartyId) : OURS])), item: item(t) }));
    }
    case 'work_done_days':
      return tasks.map((t) => ({ value: (t.percentComplete * t.duration) / 100, date: null, by: by(t, owners(t)), item: item(t) }));
    default:
      return [];
  }
}

/** Commitments: the assigned tasks of the Schedule seen as promises, with their owners' parties. */
async function commitmentFacts(tx: Tx, measure: Measure, p: Plan, ctx: ReaderContext, partyBy: PartyBy, keyOf: (id: string | null) => string | null): Promise<ReportFact[]> {
  const checkins = await readCheckins(tx, ctx.projectId);
  const stuckToday = await stuckCommitments(tx, ctx.projectId, p.data.agile, ctx.today);
  const list = buildCommitments({ today: ctx.today, tasks: commitmentTasks(p.snapshot), links: p.snapshot.links, checkins, managerPersonId: p.snapshot.managerPersonId, stuckToday });
  const { phaseOf } = phasesOf(p.snapshot.tasks);
  const partyOfPerson = new Map(p.data.people.map((pe) => [pe.id, pe.party_id]));
  const status = new Map(p.snapshot.tasks.map((t) => [t.id, t.status]));
  return list
    .filter((c) => {
      if (measure === 'commitments_overdue') return c.overdue;
      if (measure === 'commitments_at_risk') return isAtRisk(c);
      return true;
    })
    .map((c) => {
      const phase = phaseOf(c.taskId);
      return {
        value: 1,
        date: c.due,
        by: { ...partyBy(c.owners.map((o) => keyOf(partyOfPerson.get(o.personId) ?? null))), phase: phase ? [phase] : [], state: [status.get(c.taskId) ?? 'not_started'] },
        item: { type: 'task' as const, id: c.taskId, label: c.name },
      };
    });
}

/** Open risks and issues, by the day each was confirmed, as the register lets the reader read them. */
async function entryFacts(tx: Tx, measure: Measure, ctx: ReaderContext): Promise<ReportFact[]> {
  const kind = measure === 'issues_open' ? 'issue' : 'risk';
  const rows = await readEntries(tx, ctx.projectId, { kinds: [kind], state: 'confirmed' });
  const people = await peopleOf(tx, ctx.projectId);
  const me = (await tx.execute<{ id: string }>(sql`select id from person where project_id = ${ctx.projectId} and user_id = app.user_id() limit 1`)).rows[0]?.id ?? null;
  const confirmed = new Map(
    (
      await tx.execute<{ id: string; on: string }>(
        sql`select e.id, ${projectDaySql('e.confirmed_at', ctx.today)} as on from register_entry e join project p on p.id = e.project_id
            where e.project_id = ${ctx.projectId} and e.state = 'confirmed'`,
      )
    ).rows.map((r) => [r.id, r.on]),
  );
  return rows
    .map((row) => entryView(row, people, ctx.role, me, ctx.today))
    .filter((e) => e.open)
    .flatMap((e) => {
      const attention = kind === 'risk' ? e.needsAttention === true : entryNeedsAttention(e);
      const item: ReportItem = { type: 'entry', id: e.id, label: e.label ? `${e.label} ${e.title}` : e.title };
      const fact = { value: 1, by: { attention: [attention ? 'yes' : 'no'] }, item };
      if (measure === 'risks_past_review') return e.reviewOn && e.reviewOn < ctx.today ? [{ ...fact, date: e.reviewOn }] : [];
      if (measure === 'risks_attention' && !attention) return [];
      return [{ ...fact, date: confirmed.get(e.id) ?? null }];
    });
}

/** Decisions decided, and open decisions past their "decide by" date, as the decision log lets the reader read them. */
async function decisionFacts(tx: Tx, measure: Measure, ctx: ReaderContext): Promise<ReportFact[]> {
  const rows = (
    await tx.execute<{ id: string; question: string; decided_on: string | null; decide_by: string | null; status: string }>(
      sql`select id, question, decided_on::text, decide_by::text, status from decision where project_id = ${ctx.projectId} order by raised_on, id`,
    )
  ).rows;
  return rows.flatMap((d) => {
    const item: ReportItem = { type: 'decision', id: d.id, label: d.question };
    if (measure === 'decisions') return d.status === 'decided' && d.decided_on ? [{ value: 1, date: d.decided_on, by: {}, item }] : [];
    return d.status === 'open' && d.decide_by && d.decide_by < ctx.today ? [{ value: 1, date: d.decide_by, by: {}, item }] : [];
  });
}

/** Change requests by the day each was created, and client requests by the day each was received, with the change log's status. */
async function changeFacts(tx: Tx, measure: Measure, ctx: ReaderContext): Promise<ReportFact[]> {
  const rows = (
    await tx.execute<{ id: string; number: number; origin: string; received_on: string; created_on: string }>(
      sql`select c.id, c.number, c.origin, c.received_on::text, ${projectDaySql('c.created_at', ctx.today)} as created_on
          from change_request c join project p on p.id = c.project_id where c.project_id = ${ctx.projectId} order by c.number`,
    )
  ).rows;
  const decisions = (
    await tx.execute<{ id: string; change_request_id: string; status: 'open' | 'decided'; chosen_option: string | null; replaces_id: string | null; created_at: Date }>(
      sql`select id, change_request_id, status, chosen_option, replaces_id, created_at from decision
          where project_id = ${ctx.projectId} and change_request_id is not null order by created_at, id`,
    )
  ).rows;
  const docs = (
    await tx.execute<{ change_request_id: string; status: 'draft' | 'approved' | 'sent' | 'cancelled'; outcome: 'paid' | 'signed' | 'declined' | 'withdrawn' | null }>(
      sql`select change_request_id, status, outcome from outgoing
          where project_id = ${ctx.projectId} and kind = 'change_request' order by sequence desc`,
    )
  ).rows;
  return rows
    .filter((c) => measure === 'change_requests' || c.origin === 'client')
    .map((c) => {
      const latest = latestOf(decisions.filter((d) => d.change_request_id === c.id).map((d) => ({ ...d, replacesId: d.replaces_id })));
      const doc = docs.filter((d) => d.change_request_id === c.id).find((d) => d.status !== 'cancelled') ?? null;
      const state: ChangeStatus = changeStatus(latest ? { status: latest.status, chosenOption: latest.chosen_option } : null, doc);
      return {
        value: 1,
        date: measure === 'client_requests' ? c.received_on : c.created_on,
        by: { state: [CHANGE_STATUSES.includes(state) ? state : 'assessing'] },
        item: { type: 'change_request' as const, id: c.id, label: `CR-${c.number}` },
      };
    });
}

/** Deliveries recorded, by the day each was delivered, to the party it went to. */
async function deliveryFacts(tx: Tx, ctx: ReaderContext, partyBy: PartyBy, keyOf: (id: string | null) => string | null): Promise<ReportFact[]> {
  const rows = (
    await tx.execute<{ id: string; delivered_on: string; party_id: string; status: string; name: string }>(
      sql`select a.id, a.delivered_on::text, a.party_id, a.status, t.name from acceptance a join plan_task t on t.id = a.task_id
          where a.project_id = ${ctx.projectId} order by a.delivered_on, a.id`,
    )
  ).rows;
  return rows.map((a) => ({ value: 1, date: a.delivered_on, by: { ...partyBy([keyOf(a.party_id)]), state: [a.status] }, item: { type: 'delivery' as const, id: a.id, label: a.name } }));
}

/** Payment requests sent, paid, and sent but unpaid past their due date, in whole minor units. */
async function paymentFacts(tx: Tx, measure: Measure, ctx: ReaderContext): Promise<ReportFact[]> {
  const rows = (
    await tx.execute<{ id: string; title: string; amount: string | null; sent_on: string | null; outcome: string | null; outcome_on: string | null; due_on: string | null }>(
      sql`select id, title, content->>'amountMinor' as amount, sent_on::text, outcome, outcome_on::text, due_on::text from outgoing
          where project_id = ${ctx.projectId} and kind = 'payment_request' and status = 'sent' order by sequence`,
    )
  ).rows;
  return rows.flatMap((o) => {
    const value = Number(o.amount ?? 0);
    const item: ReportItem = { type: 'outgoing', id: o.id, label: o.title };
    if (measure === 'amount_requested') return o.sent_on ? [{ value, date: o.sent_on, by: {}, item }] : [];
    if (measure === 'amount_paid') return o.outcome === 'paid' && o.outcome_on ? [{ value, date: o.outcome_on, by: {}, item }] : [];
    return o.outcome === null && o.due_on && o.due_on < ctx.today ? [{ value, date: o.due_on, by: {}, item }] : [];
  });
}

/** The budget's lines, costs and work done, for the managers, in whole minor units. */
async function budgetFacts(tx: Tx, measure: Measure, ctx: ReaderContext, names: Map<string, string>): Promise<ReportFact[]> {
  const page = await loadBudget(tx, ctx.projectId, ctx.today);
  for (const l of page.lines) names.set(l.id, l.name);
  if (measure === 'spent') {
    return page.costs.map((c) => ({ value: Number(c.amountMinor), date: c.incurredOn, by: { budget_line: [c.lineId] }, item: { type: 'cost' as const, id: c.id, label: c.description } }));
  }
  return page.lines.map((l) => ({
    value: Number(measure === 'budget' ? l.plannedMinor : l.earnedMinor),
    date: null,
    by: { budget_line: [l.id] },
    item: { type: 'budget_line' as const, id: l.id, label: l.name },
  }));
}

/**
 * The sponsor reads the budget's totals only, with no dimension or filter, from app.budget_summary.
 * Costs entered count only over a period that holds every cost, from the project's start to the
 * newest cost: a total is never put against a shorter period it does not belong to.
 */
async function sponsorTotal(tx: Tx, measure: Measure, ctx: ReaderContext, query: Pick<ReportQuery, 'dimensions' | 'filters' | 'period'>): Promise<ReportFact[] | 'withheld'> {
  if (query.dimensions.length > 0 || query.filters.length > 0) return 'withheld';
  const s = (
    await tx.execute<{ budget_minor: string; spent_minor: string; work_done_minor: string; costs_to: string | null; starts_on: string | null }>(
      sql`select b.budget_minor::text, b.spent_minor::text, b.work_done_minor::text, b.costs_to::text, p.starts_on::text
          from app.budget_summary(${ctx.projectId}) b, project p where p.id = ${ctx.projectId}`,
    )
  ).rows[0];
  if (!s) return 'withheld';
  const item: ReportItem = { type: 'budget_line', id: ctx.projectId, label: '' };
  if (measure === 'budget') return [{ value: Number(s.budget_minor), date: null, by: {}, item }];
  if (measure === 'work_done_value') return [{ value: Number(s.work_done_minor), date: null, by: {}, item }];
  if (!s.costs_to) return [];
  const range = query.period ? periodRange(query.period, ctx.today, ctx.weekStartsOn) : null;
  if (range && (!s.starts_on || range.from > s.starts_on || range.to < s.costs_to)) return 'withheld';
  return [{ value: Number(s.spent_minor), date: s.costs_to, by: {}, item }];
}

type SentRow = {
  id: string;
  kind: string;
  sequence: number;
  title: string;
  to_party_id: string | null;
  on: string;
  recipients: { name: string; party: string }[] | null;
  sent_by: string | null;
  report_kind: string | null;
  by_link: boolean;
};

/**
 * Outgoing documents marked sent, with who they went to, and the approved reports shared by a live
 * link that was opened but never marked sent (section 12.10). The managers read every one; everyone
 * else reads the documents sent or shared to them, through app.shared_outgoing.
 */
async function documentFacts(tx: Tx, ctx: ReaderContext, partyBy: PartyBy, keyOf: (id: string | null) => string | null): Promise<ReportFact[]> {
  const rows =
    ctx.role === 'manager'
      ? (
          await tx.execute<SentRow>(
            sql`select o.id, o.kind::text, app.paper_number(o.kind, o.content, o.sequence) as sequence, o.title, o.to_party_id, o.sent_on::text as on, o.recipients, u.name as sent_by, r.kind::text as report_kind, false as by_link
                from outgoing o left join report r on r.outgoing_id = o.id left join app_user u on u.id = o.sent_by
                where o.project_id = ${ctx.projectId} and o.status = 'sent'
                union all
                select o.id, o.kind::text, app.paper_number(o.kind, o.content, o.sequence) as sequence, o.title, o.to_party_id, ${projectDaySql('l.first_opened_at', ctx.today)} as on, null, null, r.kind::text, true
                from outgoing o join report r on r.outgoing_id = o.id join project p on p.id = o.project_id
                join lateral (select min(x.first_opened_at) as first_opened_at from report_link x where x.report_id = o.id and x.open_count > 0) l on l.first_opened_at is not null
                where o.project_id = ${ctx.projectId} and o.status = 'approved'`,
          )
        ).rows
      : (
          await tx.execute<SentRow>(
            sql`select s.id, s.kind::text, s.sequence, s.title, s.to_party_id, s.sent_on::text as on, s.recipients, s.sent_by_name as sent_by, s.report_kind::text, false as by_link
                from app.shared_outgoing(${ctx.projectId}) s`,
          )
        ).rows;
  return rows
    .filter((d) => d.kind !== 'minutes')
    .sort((a, b) => a.on.localeCompare(b.on) || a.title.localeCompare(b.title))
    .map((d) => {
      const kind = (d.report_kind ?? d.kind) as SentDocumentKind;
      const party = d.to_party_id ? keyOf(d.to_party_id) : OURS;
      return {
        value: 1,
        date: d.on,
        by: { ...partyBy([party]), document_kind: [kind] },
        item: {
          type: 'outgoing' as const,
          id: d.id,
          label: d.title,
          document: { on: d.on, kind, sequence: d.sequence, title: d.title, partyId: party === OURS ? null : party, recipients: d.recipients ?? [], sentBy: d.sent_by, byLink: d.by_link },
        },
      };
    });
}

/**
 * The sprints, releases and epics a custom report may group by (catalogue version 2), each by its own
 * name or, for a sprint or a release with none, its number. Empty lists on a project whose work does
 * not run in sprints, which the catalogue then refuses them on.
 */
export async function sprintCatalogue(tx: Tx, projectId: string): Promise<{ worksInSprints: boolean; sprints: { id: string; name: string }[]; releases: { id: string; name: string }[]; epics: { id: string; name: string }[] }> {
  const works = (await tx.execute<{ yes: boolean }>(sql`select exists (select 1 from agile_setup where project_id = ${projectId}) as yes`)).rows[0]!.yes;
  if (!works) return { worksInSprints: false, sprints: [], releases: [], epics: [] };
  const sprints = (await tx.execute<{ id: string; name: string }>(sql`select id, coalesce(name, number::text) as name from sprint where project_id = ${projectId} and state <> 'cancelled' order by number`)).rows;
  const releases = (await tx.execute<{ id: string; name: string }>(sql`select id, coalesce(name, number::text) as name from release where project_id = ${projectId} order by number`)).rows;
  const epics = (await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${projectId} and kind = 'epic' order by position, name`)).rows;
  return { worksInSprints: true, sprints, releases, epics };
}

/**
 * Items done and points done (catalogue version 2): each backlog item done now, dated by the project's
 * day it last moved into done, with its sprint then, its release, its epic and its kind. Read from the
 * items' history under the reader's own access: those who read the plan. An item with no estimate adds
 * no points. Nothing here counts by person.
 */
async function itemFacts(tx: Tx, measure: 'items_done' | 'points_done', ctx: ReaderContext, names: Map<string, string>): Promise<ReportFact[]> {
  const catalogue = await sprintCatalogue(tx, ctx.projectId);
  for (const x of [...catalogue.sprints, ...catalogue.releases, ...catalogue.epics]) names.set(x.id, x.name);
  const rows = (
    await tx.execute<{ id: string; name: string; kind: string; epic: string | null; release_id: string | null; estimate: string | null; done_on: string; sprint_id: string | null }>(
      sql`select t.id, t.name, t.kind::text as kind, (select e.id from plan_task e where e.id = t.parent_id and e.kind = 'epic') as epic, t.release_id, t.estimate::text,
                 d.on_day::text as done_on, d.sprint_id
          from plan_task t
          join lateral (
            select s.on_day, s.sprint_id from item_state s
            where s.task_id = t.id and s.status = 'done'
              and not exists (select 1 from item_state n where n.task_id = t.id and n.at > s.at and n.status <> 'done')
            order by s.at limit 1) d on true
          where t.project_id = ${ctx.projectId} and t.backlog_rank is not null and t.status = 'done'
          order by d.on_day, t.name`,
    )
  ).rows;
  return rows.map((r) => ({
    value: measure === 'items_done' ? 1 : r.estimate === null ? 0 : Number(r.estimate),
    date: r.done_on,
    by: { sprint: r.sprint_id ? [r.sprint_id] : [], release: r.release_id ? [r.release_id] : [], epic: r.epic ? [r.epic] : [], item_kind: [r.kind] },
    item: { type: 'task', id: r.id, label: r.name },
  }));
}
