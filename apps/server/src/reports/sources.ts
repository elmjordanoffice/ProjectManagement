/**
 * What a report is composed from (docs/reports-and-sponsor.md sections 12.2 and 12.3), read as the
 * person composing it, under their row-level security: a manager who opened Reports, or the manager
 * who confirmed the report rule when the worker prepares it. Every figure a report carries comes from
 * here, and each keeps where it came from.
 *
 * The status. The status pipeline records the project's status before every read and the composer
 * takes the status word, its "since" day and its time from `app.project_status`. Where no snapshot is
 * recorded yet, the composer computes it read-only with packages/domain's `projectStatus` over the
 * project's evidence and records nothing: the status is the server's to record, through its own
 * pipeline. The reasons are worded from the rule's own result either way, in the sponsor's words.
 */
import {
  ALL_DATES,
  budgetForecast,
  contractDates,
  countsForConfidence,
  currencyDigits,
  moveInputOf,
  occurrences,
  projectStatus,
  type BudgetForecast,
  type ContractDate,
  type FinishForecast,
  type ProjectStatus,
  type RiskRating,
  type ScheduleEvidence,
  type StatusEvidence,
  type StatusReason,
} from '@almodeer/domain';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import { loadDue } from '../living/load';
import { calendarOf, readPlan, type PlanData, type PlanSnapshot } from '../plan/snapshot';

export interface StatusSource {
  status: ProjectStatus;
  since: string;
  /** The snapshot it was read from; null when computed here because none is recorded yet. */
  snapshotId: string | null;
  updatedAt: string | null;
  /** The reasons that count, as the rule words them. */
  reasons: StatusReason[];
  forecast: FinishForecast;
  note: { body: string; by: string; on: string } | null;
}

export interface EntrySource {
  id: string;
  kind: 'risk' | 'issue' | 'lesson' | 'benefit' | 'assumption' | 'dependency';
  number: number | null;
  title: string;
  status: string;
  safe: boolean;
  likelihood: RiskRating | null;
  impact: RiskRating | null;
  response: string | null;
  ownerName: string | null;
  reviewOn: string | null;
  raisedOn: string;
  closedOn: string | null;
}

export interface DecisionSource {
  id: string;
  question: string;
  status: 'open' | 'decided';
  decidedOn: string | null;
  decideBy: string | null;
  chosen: string | null;
  /** Asked of the sponsor: decide, approve or escalate. */
  asks: 'decide' | 'approve' | 'escalate' | null;
  addressedToSponsor: boolean;
  kind: string;
}

export interface ChangeSource {
  id: string;
  number: number;
  request: string;
  /** The change request document's state, and where it went. */
  documentStatus: string | null;
  toPartyId: string | null;
  sentOn: string | null;
  outcome: string | null;
}

export interface AcceptanceSource {
  id: string;
  taskId: string;
  taskName: string;
  partyId: string;
  deliveredOn: string;
  status: string;
  acceptedOn: string | null;
  deemedOn: string | null;
}

export interface PaymentSource {
  id: string;
  title: string;
  toPartyId: string;
  amountMinor: string;
  status: string;
  sentOn: string | null;
  dueOn: string | null;
  outcome: string | null;
  outcomeOn: string | null;
  acceptanceTaskId: string | null;
}

/** A date of the contract's calendar: a rule's date, with who owes it. */
export interface CalendarDate {
  ruleId: string;
  kind: 'duty' | 'report' | 'meeting';
  label: string;
  on: string;
  owedBy: 'supplier' | 'client' | 'both' | 'other';
  clause: string | null;
  state: string;
}

export interface ReportSources {
  today: string;
  project: { id: string; name: string; code: string; organisation: string; timeZone: string; currency: string; digits: number; finishesOn: string | null };
  /** Who composes it, by name: "Prepared by". */
  preparedBy: string;
  parties: { id: string; name: string; kind: string }[];
  plan: PlanSnapshot;
  schedule: ScheduleEvidence;
  /** Each task's finish with unfinished work moved after today (section 6.1). */
  moved: Map<string, string>;
  /** The dates the contract sets on the Schedule, with where their work stands. */
  dates: ContractDate[];
  status: StatusSource | null;
  budget: (BudgetForecast & { currency: string; digits: number; lines: number }) | null;
  entries: EntrySource[];
  decisions: DecisionSource[];
  changes: ChangeSource[];
  acceptances: AcceptanceSource[];
  payments: PaymentSource[];
  calendar: CalendarDate[];
  /** Each task's owners' parties, for what a party owes. */
  ownerParties: Map<string, string[]>;
  handover: { done: boolean; note: string | null };
}

/** The Schedule and its baseline as the forecast and the status rule read them, from the plan as stored. */
export function scheduleEvidenceOf(data: PlanData): ScheduleEvidence {
  const outside = new Set(data.parties.filter((p) => p.kind !== 'internal' && p.kind !== 'sponsor').map((p) => p.id));
  return {
    startsOn: data.project.starts_on,
    finishesOn: data.project.finishes_on,
    calendar: { workingWeekdays: data.project.working_weekdays, holidays: data.project.holidays },
    tasks: data.tasks.map((t) => ({
      id: t.id,
      parentId: t.parent_id,
      position: t.position,
      name: t.name,
      duration: t.duration,
      mode: t.mode,
      manualStart: t.manual_start,
      constraintType: t.constraint_type,
      constraintDate: t.constraint_date,
      deadline: t.deadline,
      deadlineSource: t.deadline_source,
      altDeadline: t.alt_deadline,
      altDeadlineSource: t.alt_deadline_source,
      percentComplete: t.percent_complete,
      status: t.status,
      owedToParty: t.owed_to_party_id !== null && outside.has(t.owed_to_party_id),
    })),
    links: data.links.map((l) => ({ id: l.id, predecessorId: l.predecessor_id, successorId: l.successor_id, type: l.type, lag: l.lag, lagUnit: l.lag_unit })),
    // The day it was saved, in the project's time zone.
    baseline: data.baseline
      ? { savedOn: new Intl.DateTimeFormat('en-CA', { timeZone: data.project.time_zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(data.baseline.saved_at)), tasks: data.baseline.tasks }
      : null,
  };
}

/** The rule's evidence, read as the composing manager: the same parts `app.status_evidence` holds, with the names its words need. */
async function statusEvidence(tx: Tx, sources: Omit<ReportSources, 'status'>, dutyDates: CalendarDate[]): Promise<StatusEvidence> {
  const projectId = sources.project.id;
  const costs = (
    await tx.execute<{ on: string; amount: string }>(
      sql`select incurred_on::text as on, sum(amount_minor)::text as amount from cost_entry where project_id = ${projectId} group by incurred_on order by incurred_on`,
    )
  ).rows;
  const confidence = (
    await tx.execute<{ evidence: { confidence: { on: string; count: number }[] } | null }>(
      sql`select evidence from app.status_evidence(${projectId}, ${sources.today}::date)`,
    )
  ).rows[0]?.evidence?.confidence;
  const counted = new Set(sources.schedule.tasks.filter(countsForConfidence).map((t) => t.id));
  return {
    schedule: sources.schedule,
    accepted: sources.acceptances.filter((a) => a.status === 'accepted' || a.status === 'deemed').map((a) => a.taskId),
    duties: dutyDates.map((d) => ({ id: d.ruleId, on: d.on, label: d.label, clause: d.clause })),
    payments: sources.payments
      .filter((p) => p.status === 'sent' && p.dueOn !== null)
      .map((p) => ({ id: p.id, label: p.title, amountMinor: p.amountMinor, dueOn: p.dueOn!, paid: p.outcome === 'paid' })),
    budget: sources.budget && sources.budget.case !== 'no_lines'
      ? {
          currency: sources.budget.currency,
          lines: sources.budget.lines,
          plannedMinor: String(sources.budget.plannedMinor),
          earnedMinor: String(sources.budget.earnedMinor),
          costs: costs.map((c) => ({ on: c.on, amountMinor: c.amount })),
        }
      : null,
    // Counts only, as the database gives them: never a task or a person behind them.
    confidence: counted.size > 0 ? (confidence ?? []).map((c) => ({ from: c.on, count: c.count })) : [],
  };
}

/** The status block's source: the latest recorded snapshot where there is one, the rule's reasons in its words either way. */
async function statusOf(tx: Tx, sources: Omit<ReportSources, 'status'>, dutyDates: CalendarDate[]): Promise<StatusSource> {
  const computed = projectStatus({ day: sources.today, evidence: await statusEvidence(tx, sources, dutyDates), previous: null });
  const recorded = (
    await tx.execute<{
      snapshot_id: string | null;
      status: ProjectStatus;
      since_on: string;
      updated_at: Date;
      reasons: { key: string; counting: boolean }[] | null;
      note: string | null;
      note_by_name: string | null;
      note_at: Date | null;
    }>(sql`select snapshot_id, status, since_on::text, updated_at, reasons, note, note_by_name, note_at from app.project_status(${sources.project.id})`)
  ).rows[0];
  const note = recorded?.note && recorded.note_by_name && recorded.note_at ? { body: recorded.note, by: recorded.note_by_name, on: recorded.note_at.toISOString().slice(0, 10) } : null;
  if (!recorded?.snapshot_id) {
    return { status: computed.status, since: computed.since, snapshotId: null, updatedAt: null, reasons: computed.reasons, forecast: computed.forecast, note };
  }
  // The recorded snapshot says which reasons count; the rule's result gives their words.
  const counting = new Set((recorded.reasons ?? []).filter((r) => r.counting).map((r) => r.key));
  return {
    status: recorded.status,
    since: recorded.since_on,
    snapshotId: recorded.snapshot_id,
    updatedAt: recorded.updated_at.toISOString(),
    reasons: [...computed.reasons, ...computed.building].filter((r) => counting.has(r.key)),
    forecast: computed.forecast,
    note,
  };
}

/** A risk's rating as the register holds it: five points, or the three levels a risk carried over from a Phase 1b plan keeps. */
function ratingOf(value: unknown): RiskRating | null {
  if (typeof value === 'number' && [1, 2, 3, 4, 5].includes(value)) return value as RiskRating;
  if (value === 'low' || value === 'medium' || value === 'high') return value;
  return null;
}

/** Everything a report of the project may draw on, read as the caller. Null when the caller cannot read the plan. */
export async function loadSources(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<ReportSources | null> {
  const data = await readPlan(tx, projectId, userId);
  if (!data) return null;
  const due = await loadDue(tx, projectId, userId, pinnedToday);
  const today = due.today;
  const project = (
    await tx.execute<{ name: string; code: string; organisation: string; time_zone: string; currency: string; finishes_on: string | null }>(
      sql`select p.name, p.code, o.name as organisation, p.time_zone, p.currency, p.finishes_on::text from project p join organisation o on o.id = p.org_id where p.id = ${projectId}`,
    )
  ).rows[0]!;
  const preparedBy = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]?.name ?? '';
  const schedule = scheduleEvidenceOf(data);
  const moved = moveUnfinishedWork(moveInputOf(schedule, today, calendarOf(data.project)));
  const movedFinish = new Map(moved.after.tasks.map((t) => [t.id, t.finish]));

  const budgetRow = (
    await tx.execute<{ currency: string; budget_minor: string; spent_minor: string; work_done_minor: string; costs_to: string | null; lines: number; costs: number }>(
      sql`select currency, budget_minor::text, spent_minor::text, work_done_minor::text, costs_to::text, lines, costs from app.budget_summary(${projectId})`,
    )
  ).rows[0];
  const digits = currencyDigits(project.currency);
  const budget = budgetRow
    ? {
        ...budgetForecast({
          lines: budgetRow.lines,
          plannedMinor: BigInt(budgetRow.budget_minor),
          spentMinor: BigInt(budgetRow.spent_minor),
          earnedMinor: BigInt(budgetRow.work_done_minor),
          costs: budgetRow.costs,
          costsTo: budgetRow.costs_to,
          digits,
        }),
        currency: budgetRow.currency.trim(),
        digits,
        lines: budgetRow.lines,
      }
    : null;

  const entries = (
    await tx.execute<{
      id: string; kind: EntrySource['kind']; number: number | null; title: string; status: string; sharing: string; fields: Record<string, unknown>;
      owner: string | null; review_on: string | null; raised_on: string; closed_on: string | null;
    }>(
      sql`select e.id, e.kind, e.number, e.title, e.status, e.sharing, e.fields, pe.name as owner, e.review_on::text, e.raised_on::text, e.closed_on::text
          from register_entry e left join person pe on pe.id = e.owner_person_id
          where e.project_id = ${projectId} and e.state = 'confirmed' order by e.kind, e.number nulls last, e.created_at`,
    )
  ).rows.map((e) => ({
    id: e.id,
    kind: e.kind,
    number: e.number,
    title: e.title,
    status: e.status,
    safe: e.sharing === 'external_safe',
    likelihood: ratingOf(e.fields.likelihood),
    impact: ratingOf(e.fields.impact),
    response: typeof e.fields.response === 'string' ? e.fields.response : null,
    ownerName: e.owner,
    reviewOn: e.review_on,
    raisedOn: e.raised_on,
    closedOn: e.closed_on,
  }));

  const decisions = (
    await tx.execute<{ id: string; question: string; status: 'open' | 'decided'; decided_on: string | null; decide_by: string | null; chosen_option: string | null; options: { id: string; label: string }[]; asks: DecisionSource['asks']; addressed: boolean; kind: string }>(
      sql`select d.id, d.question, d.status, d.decided_on::text, d.decide_by::text, d.chosen_option, d.options, d.asks, d.addressed_to_person_id is not null and d.asked_at is not null as addressed, d.kind
          from decision d where d.project_id = ${projectId} order by d.raised_on, d.created_at, d.id`,
    )
  ).rows.map((d) => ({
    id: d.id,
    question: d.question,
    status: d.status,
    decidedOn: d.decided_on,
    decideBy: d.decide_by,
    chosen: Array.isArray(d.options) ? (d.options.find((o) => o.id === d.chosen_option)?.label ?? null) : null,
    asks: d.asks,
    addressedToSponsor: d.addressed,
    kind: d.kind,
  }));

  const changes = (
    await tx.execute<{ id: string; number: number; request: string; status: string | null; to_party_id: string | null; sent_on: string | null; outcome: string | null }>(
      sql`select c.id, c.number, c.request, o.status::text as status, o.to_party_id, o.sent_on::text, o.outcome::text
          from change_request c left join decision d on d.change_request_id = c.id
          left join outgoing o on o.decision_id = d.id and o.kind = 'change_request' and o.status <> 'cancelled'
          where c.project_id = ${projectId} order by c.number`,
    )
  ).rows.map((c) => ({ id: c.id, number: c.number, request: c.request, documentStatus: c.status, toPartyId: c.to_party_id, sentOn: c.sent_on, outcome: c.outcome }));

  const acceptances = (
    await tx.execute<{ id: string; task_id: string; task_name: string; party_id: string; delivered_on: string; status: string; accepted_on: string | null; deemed_on: string | null }>(
      sql`select a.id, a.task_id, t.name as task_name, a.party_id, a.delivered_on::text, a.status::text, a.accepted_on::text, a.deemed_on::text
          from acceptance a join plan_task t on t.id = a.task_id where a.project_id = ${projectId} order by a.delivered_on, a.id`,
    )
  ).rows.map((a) => ({ id: a.id, taskId: a.task_id, taskName: a.task_name, partyId: a.party_id, deliveredOn: a.delivered_on, status: a.status, acceptedOn: a.accepted_on, deemedOn: a.deemed_on }));

  const payments = (
    await tx.execute<{ id: string; title: string; to_party_id: string; amount: string; status: string; sent_on: string | null; due_on: string | null; outcome: string | null; outcome_on: string | null; task_id: string | null }>(
      sql`select o.id, o.title, o.to_party_id, o.content->>'amountMinor' as amount, o.status::text, o.sent_on::text, o.due_on::text, o.outcome::text, o.outcome_on::text, a.task_id
          from outgoing o left join acceptance a on a.id = o.acceptance_id
          where o.project_id = ${projectId} and o.kind = 'payment_request' and o.status <> 'cancelled' order by o.sequence`,
    )
  ).rows.map((p) => ({
    id: p.id,
    title: p.title,
    toPartyId: p.to_party_id,
    amountMinor: p.amount,
    status: p.status,
    sentOn: p.sent_on,
    dueOn: p.due_on,
    outcome: p.outcome,
    outcomeOn: p.outcome_on,
    acceptanceTaskId: p.task_id,
  }));

  // The contract's dates as the calendar computes them, with who owes each.
  const calendar: CalendarDate[] = due.rules
    .filter((r) => r.status === 'active')
    .flatMap((rule) =>
      occurrences(rule, due.ctx, ALL_DATES)
        .filter((o) => o.on !== null && o.state !== 'earlier')
        .map((o) => ({ ruleId: rule.id, kind: rule.kind, label: rule.label, on: o.on!, owedBy: rule.owedBy, clause: rule.clause, state: o.state })),
    );

  const ownerParties = new Map<string, string[]>();
  const partyOf = new Map(data.people.map((p) => [p.id, p.party_id]));
  for (const a of data.assignments) {
    const party = partyOf.get(a.person_id);
    if (!party) continue;
    ownerParties.set(a.task_id, [...new Set([...(ownerParties.get(a.task_id) ?? []), party])]);
  }
  const handover = (
    await tx.execute<{ status: string; note: string }>(sql`select status, note from readiness_mark where project_id = ${projectId} and key = 'handover'`)
  ).rows[0];

  const base = {
    today,
    project: { id: projectId, name: project.name, code: project.code, organisation: project.organisation, timeZone: project.time_zone, currency: project.currency, digits, finishesOn: project.finishes_on },
    preparedBy,
    parties: data.parties.map((p) => ({ id: p.id, name: p.name, kind: p.kind })),
    plan: due.snapshot,
    schedule,
    moved: movedFinish,
    dates: contractDates({ schedule, accepted: acceptances.filter((a) => a.status === 'accepted' || a.status === 'deemed').map((a) => a.taskId) }, { key: null }, moved).map((d) => ({
      ...d,
      key: d.due === project.finishes_on,
    })),
    budget,
    entries,
    decisions,
    changes,
    acceptances,
    payments,
    calendar,
    ownerParties,
    handover: { done: handover?.status === 'ready', note: handover?.note ?? null },
  };
  // Our duties for the rule: dates owed by us or both, not marked done, whatever their date.
  const dutyDates = calendar.filter((d) => (d.owedBy === 'supplier' || d.owedBy === 'both') && d.state !== 'marked');
  return { ...base, status: await statusOf(tx, base, dutyDates) };
}
