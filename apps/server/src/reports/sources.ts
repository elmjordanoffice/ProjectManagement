/**
 * What a report is composed from (docs/reports-and-sponsor.md sections 12.2 and 12.3), read as the
 * person composing it, under their row-level security: a manager who opened Reports, or the manager
 * who confirmed the report rule when the worker prepares it. Every figure a report carries comes from
 * here, and each keeps where it came from.
 *
 * The status. Whoever composes a report first has the status pipeline run the rule and record any
 * change (refreshStatus, as every read of the status does), so the composer takes the status word,
 * its "since" day and its time from `app.project_status`: exactly the status everyone sees. The
 * reasons are worded from the pipeline's own run of the rule, read-only here, in the sponsor's words.
 * Only when no snapshot could be recorded does the report carry that run's status itself.
 */
import { readBenefits, type BenefitReading } from '../benefits/load';
import {
  ALL_DATES,
  budgetForecast,
  contractDates,
  currencyDigits,
  firstStatusAhead,
  moveInputOf,
  occurrences,
  projectDayOf,
  resolveFactLink,
  type BudgetForecast,
  type DecisionState,
  type ContractDate,
  type DayOff,
  type FinishForecast,
  type NoStatusReason,
  type ProjectStatus,
  type RiskRating,
  type ScheduleEvidence,
  type StatusChangeAhead,
  type StatusReason,
} from '@almodeer/domain';
import { clausePlace } from '@almodeer/i18n';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { runSaved, type RunOutcome } from '../customReports/run';
import { decisionState } from '../decisions/load';
import { loadDue, type DueData } from '../living/load';
import { changedWhen, runStatus, type StatusRun } from '../status/pipeline';
import { readAgile, type AgileRecords } from '../sprintRecords/load';
import { clockIn } from '../plan/clock';
import { calendarOf, heldConstraint, readPlan, releaseHolds, type PlanData, type PlanSnapshot } from '../plan/snapshot';

export interface StatusSource {
  status: ProjectStatus;
  since: string;
  /** The snapshot it was read from; null when computed here because none is recorded yet. */
  snapshotId: string | null;
  /** When it last changed, and the project's day of that. */
  updatedAt: string | null;
  updatedOn: string | null;
  /** The reasons that count, as the rule words them. */
  reasons: StatusReason[];
  /** Why there is no status yet, and what builds up where that is why. */
  noStatus: NoStatusReason | null;
  first: StatusChangeAhead[];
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
  /** What a lesson says to do next time. */
  nextTime: string | null;
  ownerName: string | null;
  reviewOn: string | null;
  raisedOn: string;
  closedOn: string | null;
}

export interface DecisionSource {
  id: string;
  question: string;
  status: DecisionState;
  decidedOn: string | null;
  decideBy: string | null;
  chosen: string | null;
  /** Asked of the sponsor: decide, approve or escalate. */
  asks: 'decide' | 'approve' | 'escalate' | null;
  addressedToSponsor: boolean;
  /** The project's day the question went to them; nobody reads of it before. */
  askedOn: string | null;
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
  /** Where its clause stands, in the contract's own language, as the contract's page names it: "Clause 6.2", "Annex B, B.3". */
  clause: string | null;
  state: string;
  /** The working day our work is due by, where the date is a day off. */
  off?: DayOff | null;
  /** A report that the contract has us give the client regularly, and not one to a committee. */
  progressReport: boolean;
}

/** A report that goes to a committee isn't the one a client gets regularly. */
const TO_A_COMMITTEE = /committee|لجنة|اللجان/i;

export interface ReportSources {
  today: string;
  project: { id: string; name: string; code: string; organisation: string; timeZone: string; currency: string; digits: number; finishesOn: string | null };
  /** Who composes it, by name: "Prepared by". */
  preparedBy: string;
  /** The project's sponsor by name, for a paper to them. */
  sponsor: string | null;
  parties: { id: string; name: string; kind: string }[];
  /** The Schedule, each task with the day it was done (`doneOn`), its due date, and when it is expected if the rest goes to plan. */
  plan: PlanSnapshot;
  schedule: ScheduleEvidence;
  /** The dates the contract sets on the Schedule, with where their work stands and the second date while two are open. */
  dates: Omit<ContractDate, 'expected'>[];
  status: StatusSource | null;
  /** The budget as `app.budget_summary` gives it to the reader; null for every reader it gives nothing, team members and observers among them. */
  budget: (BudgetForecast & { currency: string; digits: number; lines: number }) | null;
  entries: EntrySource[];
  /** The confirmed benefits the reader reads, with what their values show on the report's today (docs/closure-and-portfolio.md section 5.10). */
  benefits: BenefitReading[];
  decisions: DecisionSource[];
  changes: ChangeSource[];
  acceptances: AcceptanceSource[];
  payments: PaymentSource[];
  calendar: CalendarDate[];
  /** The contract's own day behind a task's due date, where that day is off. */
  off: DueData['off'];
  /** Each task's owners' parties, for what a party owes. */
  ownerParties: Map<string, string[]>;
  handover: { done: boolean; note: string | null };
  /** The saved custom reports the report holds as a block, each run for the reader, under their access. */
  custom: ReadonlyMap<string, { name: string; run: Extract<RunOutcome, { ok: true }> }>;
  /**
   * The records of work in sprints, with the parties each item is shared with through a live share of
   * the item, its epic or its release; null for a project whose work does not run in sprints, whose
   * reports hold none of their blocks (docs/delivery-and-agile.md section 17.5).
   */
  agile: (AgileRecords & { sharedWith: ReadonlyMap<string, readonly string[]> }) | null;
}

/**
 * The parties each backlog item is shared with, by a live share of the item, its epic or its release
 * (section 13.2), as app.shared_task_ids counts them: a client's party only while the client takes part
 * in the sprints, so a client report is never composed with items its approval would refuse.
 */
async function sharesOf(tx: Tx, records: AgileRecords): Promise<Map<string, string[]>> {
  const shares = (
    await tx.execute<{ party_id: string; subject: 'item' | 'epic' | 'release'; task_id: string | null; release_id: string | null }>(
      sql`select s.party_id, s.subject, s.task_id, s.release_id from backlog_share s join party pa on pa.id = s.party_id
          where s.project_id = ${records.projectId} and s.stopped_at is null
            and (pa.kind <> 'client' or exists (select 1 from agile_setup a where a.project_id = s.project_id and a.client_part = 'with_client'))`,
    )
  ).rows;
  const out = new Map<string, string[]>();
  for (const item of records.items) {
    const parties = shares
      .filter((sh) => (sh.subject === 'item' && sh.task_id === item.id) || (sh.subject === 'epic' && sh.task_id === item.parentId) || (sh.subject === 'release' && sh.release_id !== null && sh.release_id === item.releaseId))
      .map((sh) => sh.party_id);
    if (parties.length > 0) out.set(item.id, [...new Set(parties)]);
  }
  return out;
}

/** The Schedule and its baseline as the forecast and the status rule read them, from the plan as stored. */
export function scheduleEvidenceOf(data: PlanData, today: string): ScheduleEvidence {
  const outside = new Set(data.parties.filter((p) => p.kind !== 'internal' && p.kind !== 'sponsor').map((p) => p.id));
  // A release's milestone is expected no earlier than the release's planned date, as the Schedule plans it.
  const holds = releaseHolds(data);
  return {
    startsOn: data.project.starts_on,
    finishesOn: data.project.finishes_on,
    goLiveId: data.project.go_live_id,
    calendar: { workingWeekdays: data.project.working_weekdays, holidays: data.project.holidays },
    tasks: data.tasks.map((t) => ({
      id: t.id,
      parentId: t.parent_id,
      position: t.position,
      name: t.name,
      duration: t.duration,
      mode: t.mode,
      manualStart: t.manual_start,
      constraintType: heldConstraint(t, holds).type,
      constraintDate: heldConstraint(t, holds).date,
      deadline: t.deadline,
      deadlineSource: t.deadline_source,
      altDeadline: t.alt_deadline,
      altDeadlineSource: t.alt_deadline_source,
      percentComplete: t.percent_complete,
      status: t.status,
      owedToParty: t.owed_to_party_id !== null && outside.has(t.owed_to_party_id),
      ...(t.status === 'done' ? { finishedOn: data.doneDays.get(t.id) ?? null } : {}),
      ...data.delivered.get(t.id),
    })),
    links: data.links.map((l) => ({ id: l.id, predecessorId: l.predecessor_id, successorId: l.successor_id, type: l.type, lag: l.lag, lagUnit: l.lag_unit })),
    baseline: data.baseline ? { savedOn: projectDayOf(clockIn(data.project.time_zone, today), data.baseline.saved_at), tasks: data.baseline.tasks } : null,
  };
}

/**
 * The status block's source: the snapshot the pipeline recorded, with the reasons that count worded
 * from the pipeline's own run of the rule; that run's status where no snapshot is recorded.
 */
async function statusOf(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined, given: StatusRun | null, calendar: { today: string; timeZone: string }): Promise<StatusSource> {
  // A manager composing runs the rule here; a reader who is not one is given the pipeline's run, made as a manager.
  const run = given ?? (await runStatus(tx, projectId, userId, pinnedToday, { record: false }));
  if (!run) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const computed = run.result;
  const recorded = (
    await tx.execute<{
      snapshot_id: string | null;
      status: ProjectStatus;
      since_on: string;
      updated_at: string | Date;
      reasons: { key: string; counting: boolean }[] | null;
      note: string | null;
      note_by_name: string | null;
      note_at: string | Date | null;
    }>(sql`select snapshot_id, status, since_on::text, updated_at, reasons, note, note_by_name, note_at from app.project_status(${projectId})`)
  ).rows[0];
  // The day the note was written, in the project's time zone and on its calendar, as every other day of the report is.
  const clock = clockIn(calendar.timeZone, calendar.today);
  const note =
    recorded?.note && recorded.note_by_name && recorded.note_at
      ? { body: recorded.note, by: recorded.note_by_name, on: projectDayOf(clock, recorded.note_at) }
      : null;
  const none = (status: ProjectStatus) => {
    const noStatus = status === 'on_track' ? computed.noStatus : null;
    return { noStatus, first: noStatus === 'building' ? firstStatusAhead(computed.building) : [] };
  };
  if (!recorded?.snapshot_id) {
    return { status: computed.status, since: computed.since, snapshotId: null, updatedAt: null, updatedOn: null, reasons: computed.reasons, ...none(computed.status), forecast: computed.forecast, note };
  }
  const updated = changedWhen(run, recorded.updated_at, clock);
  // The recorded snapshot says which reasons count; the rule's run gives their words.
  const counting = new Set((recorded.reasons ?? []).filter((r) => r.counting).map((r) => r.key));
  return {
    status: recorded.status,
    since: recorded.since_on,
    snapshotId: recorded.snapshot_id,
    updatedAt: updated.at,
    updatedOn: updated.on,
    reasons: [...computed.reasons, ...computed.building].filter((r) => counting.has(r.key)),
    ...none(recorded.status),
    forecast: computed.forecast,
    note,
  };
}

/** Where the clause of each rule stands, by the rule. A rule made from a fact has the first clause that its fact is quoted from. */
async function clausePlaces(tx: Tx, { rows, facts }: DueData): Promise<Map<string, string>> {
  const cited = rows.flatMap((r): { rule: string; citation: string }[] => {
    const fact = r.source === 'fact' && r.fact_fact_id ? resolveFactLink({ id: r.fact_fact_id, key: r.fact_fact_key!, hash: r.fact_fact_hash!, label: r.fact_fact_label! }, facts).fact : null;
    const citation = fact ? fact.citationIds[fact.spans.findIndex((s) => s.clause)] : r.source === 'clause' ? r.citation_id : null;
    return citation ? [{ rule: r.id, citation }] : [];
  });
  if (cited.length === 0) return new Map();
  const quotes = (
    await tx.execute<{ id: string; clause_ref: string | null; title: string; language: 'en' | 'ar' }>(
      sql`select c.id, p.clause_ref, d.title, d.language from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
          where c.id = any(${sql.param(cited.map((c) => c.citation))}::uuid[])`,
    )
  ).rows;
  return new Map(
    cited.flatMap(({ rule, citation }): [string, string][] => {
      const q = quotes.find((x) => x.id === citation);
      const place = q?.clause_ref ? clausePlace(q.language, q.clause_ref, q.title) : null;
      return place ? [[rule, place]] : [];
    }),
  );
}

/** A risk's rating as the register holds it: five points, or the three levels a risk carried over from a Phase 1b plan keeps. */
function ratingOf(value: unknown): RiskRating | null {
  if (typeof value === 'number' && [1, 2, 3, 4, 5].includes(value)) return value as RiskRating;
  if (value === 'low' || value === 'medium' || value === 'high') return value;
  return null;
}

/**
 * Everything a report of the project may draw on, read as the caller. Null when the caller cannot read
 * the plan. `status` is the status pipeline's run where the caller has it, as for a reader who is not
 * a manager; otherwise the rule is run here, read-only. `customIds` are the saved custom reports the
 * report holds, each run as the caller.
 */
export async function loadSources(
  tx: Tx,
  projectId: string,
  userId: string,
  pinnedToday: string | undefined,
  status: StatusRun | null = null,
  customIds: readonly string[] = [],
): Promise<ReportSources | null> {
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
  const sponsor = (await tx.execute<{ name: string }>(sql`select u.name from project_member pm join app_user u on u.id = pm.user_id where pm.project_id = ${projectId} and pm.role = 'sponsor' order by pm.created_at limit 1`)).rows[0]?.name ?? null;
  const schedule = scheduleEvidenceOf(data, today);
  const moved = moveUnfinishedWork(moveInputOf(schedule, today, calendarOf(data.project)));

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
    nextTime: typeof e.fields.nextTime === 'string' ? e.fields.nextTime.trim() || null : null,
    ownerName: e.owner,
    reviewOn: e.review_on,
    raisedOn: e.raised_on,
    closedOn: e.closed_on,
  }));

  const decisions = (
    await tx.execute<{ id: string; question: string; status: DecisionState; decided_on: string | null; decide_by: string | null; chosen_option: string | null; options: { id: string; label: string }[]; asks: DecisionSource['asks']; addressed: boolean; asked_at: string | null; kind: string }>(
      sql`select d.id, d.question, ${decisionState(projectId)} as status, d.decided_on::text, d.decide_by::text, d.chosen_option, d.options, d.asks, d.addressed_to_person_id is not null and d.asked_at is not null as addressed, d.asked_at::text, d.kind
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
    askedOn: d.asked_at && projectDayOf(clockIn(project.time_zone, today), d.asked_at),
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

  // The contract's dates as the calendar computes them, with who owes each and the clause that says so.
  const places = await clausePlaces(tx, due);
  const forTheClient = (rule: (typeof due.rules)[number]) => {
    const item = rule.fact ? resolveFactLink(rule.fact, due.facts).fact?.item : null;
    return item?.kind === 'obligation' && item.fields.kind === 'report' && item.fields.owedBy !== 'client' && !TO_A_COMMITTEE.test(rule.label);
  };
  const calendar: CalendarDate[] = due.rules
    .filter((r) => r.status === 'active')
    .flatMap((rule) =>
      occurrences(rule, due.ctx, ALL_DATES)
        .filter((o) => o.on !== null && o.state !== 'earlier')
        .map((o) => ({ ruleId: rule.id, kind: rule.kind, label: rule.label, on: o.on!, owedBy: rule.owedBy, clause: places.get(rule.id) ?? null, state: o.state, off: o.off, progressReport: forTheClient(rule) })),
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

  const agileRecords = await readAgile(tx, projectId, pinnedToday);

  // Each saved custom report the report holds, run as the caller, one after the other in this transaction.
  const custom = new Map<string, { name: string; run: Extract<RunOutcome, { ok: true }> }>();
  for (const id of customIds) {
    const run = await runSaved(tx, projectId, userId, pinnedToday, id);
    if (run) custom.set(id, run);
  }

  const base = {
    today,
    project: { id: projectId, name: project.name, code: project.code, organisation: project.organisation, timeZone: project.time_zone, currency: project.currency, digits, finishesOn: project.finishes_on },
    preparedBy,
    sponsor,
    parties: data.parties.map((p) => ({ id: p.id, name: p.name, kind: p.kind })),
    plan: due.snapshot,
    schedule,
    dates: contractDates({ schedule, accepted: acceptances.filter((a) => a.status === 'accepted' || a.status === 'deemed').map((a) => a.taskId) }, { key: null }, moved).map((d) => ({
      ...d,
      key: d.taskId === due.snapshot.keyDate?.taskId,
    })),
    budget,
    entries,
    benefits: await readBenefits(tx, projectId, today),
    decisions,
    changes,
    acceptances,
    payments,
    calendar,
    off: due.off,
    ownerParties,
    handover: { done: handover?.status === 'ready', note: handover?.note ?? null },
    custom,
    agile: agileRecords ? { ...agileRecords, sharedWith: await sharesOf(tx, agileRecords) } : null,
  };
  return { ...base, status: await statusOf(tx, projectId, userId, pinnedToday, status, { today, timeZone: project.time_zone }) };
}
