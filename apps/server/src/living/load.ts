/**
 * What the contract's calendar and its money are computed from, read under the caller's row-level
 * security: the confirmed facts with their keys and fingerprints, the open issues, the Project
 * plan, the rules, the deliveries, the marks and the payment requests marked sent
 * (docs/living-plans.md 4). Dates are computed from these on every read and never stored.
 */
import { detectLanguage, writtenDates } from '@almodeer/documents';
import { factHash, itemKey } from '@almodeer/ai';
import {
  candidateDocument,
  CONTRACT_ITEM_KINDS,
  dateThatHolds,
  DEFAULT_REMIND_DAYS,
  itemTitle,
  parseItem,
  resolveFactLink,
  type AnyItem,
  type CitedSpan,
  clauseIn,
  type DateCandidate,
  type ContractItemKind,
  type DayOff,
  type DueAnchor,
  type DueFact,
  type DueContext,
  type DueEvent,
  type DueKind,
  type DueMode,
  type DueRule,
  type DueRuleSource,
  type DueRuleStatus,
  type DueUnit,
  type ExtraDate,
  type FactLink,
  type OnSilence,
  type OpenIssue,
  type RecordedEvent,
  type SettledIssue,
  type Side,
  type UnplacedFact,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import type { Calendar } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { projectToday } from '../commitments/load';
import { calendarOf, computePlan, readPlan, todayIn, type PlanSnapshot, type PlanTaskView } from '../plan/snapshot';
import { datesRead } from '../reading/openDates';
import { confirmedNow, latestRun } from '../reading/shared';
import { sharedLoad } from '../today/shared';
import { daysOff } from './daysOff';

/**
 * The project's today, in its time zone, which every date a person enters is checked against;
 * `pinned` is ALMODEER_TODAY in development and tests. A project the caller cannot see is not found.
 */
export async function todayOf(tx: Tx, projectId: string, pinned: string | undefined): Promise<string> {
  const today = await projectToday(tx, projectId, pinned);
  if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return today;
}

/** The project's working calendar, which review windows and payment periods are counted on. */
export async function projectCalendar(tx: Tx, projectId: string): Promise<Calendar> {
  const row = (
    await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(
      sql`select working_weekdays, holidays::text[] as holidays from project where id = ${projectId}`,
    )
  ).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return calendarOf(row);
}

/** A confirmed fact as the contract's dates and money use it. */
export interface LiveFact extends DueFact {
  kind: ContractItemKind;
  item: AnyItem;
  /** The link a rule, a delivery or a document keeps to it. */
  link: FactLink;
  /** Its quotes, in reading order. */
  citationIds: string[];
  /** The file that its first numbered clause stands in: "B.3" alone doesn't say that it is an annex's. */
  file: string | null;
  /** The language of the document its first quote is in, which its words are read in; that of its own words where it was typed without one. */
  language: 'en' | 'ar';
}

/**
 * The key a fact goes by: that of its fields as they were read, so a correction keeps it and a new reading finds it again. Where the
 * contract now puts it otherwise, it is the key of the fact it took the place of (`known_as`, pipeline.ts). `app.confirmed_facts` says the same.
 */
export const keptKey = (kind: ContractItemKind, r: { fields: unknown; extracted_fields: unknown; known_as: string | null }): string => r.known_as ?? itemKey(parseItem(kind, r.extracted_fields ?? r.fields));

/** The link that is kept to a fact. */
export const factLinkOf = (id: string, item: AnyItem, key = itemKey(item)): FactLink => ({ id, key, hash: factHash(item), label: itemTitle(item).trim().slice(0, 200) || item.kind });

/** The confirmed facts as the contract stands (`confirmedNow`): what everything that counts from the contract is computed from. */
export async function currentFacts(tx: Tx, projectId: string): Promise<LiveFact[]> {
  const rows = (
    await tx.execute<{ id: string; kind: ContractItemKind; fields: unknown; extracted_fields: unknown; known_as: string | null }>(
      sql`select id, kind, fields, extracted_fields, known_as from contract_item
          where project_id = ${projectId} and ${confirmedNow(projectId)}
          order by array_position(${sql.param(CONTRACT_ITEM_KINDS)}::text[], kind::text), ordinal, id`,
    )
  ).rows;
  if (rows.length === 0) return [];
  const quotes = (
    await tx.execute<{ id: string; subject_id: string; passage_id: string; clause_ref: string | null; title: string; language: 'en' | 'ar' }>(
      sql`select c.id, c.subject_id, c.passage_id, p.clause_ref, d.title, d.language
          from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
          where c.subject_type = 'contract_item' and c.subject_id = any(${sql.param(rows.map((r) => r.id))}::uuid[])
          order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], d.kind),
                   d.created_at, p.ordinal, c.start_offset, c.id`,
    )
  ).rows;
  return rows.map((r) => {
    const item = parseItem(r.kind, r.fields);
    const link = factLinkOf(r.id, item, keptKey(r.kind, r));
    const own = quotes.filter((q) => q.subject_id === r.id);
    const date = item.kind === 'deliverable' ? item.fields.dueDate : item.kind === 'milestone' ? item.fields.date : null;
    return {
      id: r.id,
      key: link.key,
      hash: link.hash,
      kind: r.kind,
      item,
      date,
      spans: own.map((q) => ({ passageId: q.passage_id, clause: q.clause_ref })),
      link,
      citationIds: own.map((q) => q.id),
      file: own.find((q) => q.clause_ref)?.title ?? null,
      language: own[0]?.language ?? detectLanguage(link.label),
    };
  });
}

/** The first clause a fact cites, for its source label. */
export function clauseOf(fact: { spans: readonly CitedSpan[] } | null | undefined): string | null {
  return fact?.spans.find((s) => s.clause)?.clause ?? null;
}

/** A fact among the current ones, by id, or a refusal: a rule or a document rests only on a confirmed fact. */
export function factById(facts: readonly LiveFact[], id: string, kinds?: readonly ContractItemKind[]): LiveFact {
  const fact = facts.find((f) => f.id === id);
  if (!fact || (kinds && !kinds.includes(fact.kind))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  return fact;
}

/** The links stored in three columns of a row: `<prefix>_fact_id`, `_key`, `_hash` and `_label`. */
export function linkFrom(row: Record<string, unknown>, prefix: string): FactLink | null {
  const id = row[`${prefix}_fact_id`];
  if (typeof id !== 'string') return null;
  return { id, key: String(row[`${prefix}_fact_key`]), hash: String(row[`${prefix}_fact_hash`]), label: String(row[`${prefix}_fact_label`]) };
}

/**
 * Which fact of today each row names through the link in its columns, by the row's id. A new reading gives every fact another id, so
 * a row that is compared by the id it keeps seems to name nothing; the link finds the fact by its key.
 */
export const namedNow = (rows: readonly ({ id: string } & Record<string, unknown>)[], prefix: string, facts: readonly LiveFact[]): Map<string, string> =>
  new Map(
    rows.flatMap((row) => {
      const link = linkFrom(row, prefix);
      const fact = link && resolveFactLink(link, facts).fact;
      return fact ? [[row.id, fact.id] as const] : [];
    }),
  );

export type RuleRow = {
  id: string;
  kind: DueKind;
  mode: DueMode | null;
  label: string;
  owed_by: Side;
  source: DueRuleSource;
  fact_fact_id: string | null;
  fact_fact_key: string | null;
  fact_fact_hash: string | null;
  fact_fact_label: string | null;
  citation_id: string | null;
  anchor: DueAnchor['kind'] | null;
  anchor_fact_id: string | null;
  anchor_fact_key: string | null;
  anchor_fact_hash: string | null;
  anchor_fact_label: string | null;
  anchor_task_id: string | null;
  anchor_on: string | null;
  offset_n: number | null;
  offset_unit: DueUnit | null;
  offset_direction: 'before' | 'after' | null;
  every_n: number | null;
  every_unit: 'weeks' | 'months' | null;
  first_on: string | null;
  until_on: string | null;
  event_kind: DueEvent | null;
  on_silence: OnSilence;
  silence_fact_id: string | null;
  silence_fact_key: string | null;
  silence_fact_hash: string | null;
  silence_fact_label: string | null;
  remind_days: number;
  status: DueRuleStatus;
  note: string | null;
  confirmed_on: string;
  confirmed_by_name: string;
  citation_clause: string | null;
  version: number;
};

export async function readRules(tx: Tx, projectId: string, onlyId?: string): Promise<RuleRow[]> {
  return (
    await tx.execute<RuleRow>(
      sql`select r.id, r.kind, r.mode, r.label, r.owed_by, r.source, r.fact_fact_id, r.fact_fact_key, r.fact_fact_hash, r.fact_fact_label,
                 r.citation_id, r.anchor, r.anchor_fact_id, r.anchor_fact_key, r.anchor_fact_hash, r.anchor_fact_label, r.anchor_task_id,
                 r.anchor_on::text, r.offset_n, r.offset_unit, r.offset_direction, r.every_n, r.every_unit, r.first_on::text, r.until_on::text,
                 r.event_kind, r.on_silence, r.silence_fact_id, r.silence_fact_key, r.silence_fact_hash, r.silence_fact_label, r.remind_days,
                 r.status, r.note, r.confirmed_on::text, u.name as confirmed_by_name, p.clause_ref as citation_clause, r.version
          from due_rule r join app_user u on u.id = r.confirmed_by
          left join citation c on c.id = r.citation_id left join passage p on p.id = c.passage_id
          where r.project_id = ${projectId} and (${onlyId ?? null}::uuid is null or r.id = ${onlyId ?? null}::uuid)
          order by r.created_at, r.id`,
    )
  ).rows;
}

/** A stored rule as the domain computes with it. The clause of a fact rule is its fact's, as it stands now. */
export function toDueRule(r: RuleRow, facts: readonly LiveFact[]): DueRule {
  const fact = linkFrom(r, 'fact');
  let anchor: DueAnchor | null = null;
  if (r.anchor === 'fact') anchor = { kind: 'fact', link: linkFrom(r, 'anchor')! };
  else if (r.anchor === 'task_start' || r.anchor === 'task_finish') anchor = { kind: r.anchor, taskId: r.anchor_task_id };
  else if (r.anchor === 'date') anchor = { kind: 'date', on: r.anchor_on! };
  const clause = r.source === 'clause' ? r.citation_clause : r.source === 'fact' && fact ? clauseOf(resolveFactLink(fact, facts).fact) : null;
  return {
    id: r.id,
    kind: r.kind,
    mode: r.mode,
    label: r.label,
    owedBy: r.owed_by,
    source: r.source,
    fact,
    anchor,
    offset: r.offset_n !== null && r.offset_unit && r.offset_direction ? { n: r.offset_n, unit: r.offset_unit, direction: r.offset_direction } : null,
    every: r.every_n !== null && r.every_unit ? { n: r.every_n, unit: r.every_unit } : null,
    firstOn: r.first_on,
    untilOn: r.until_on,
    event: r.event_kind,
    onSilence: r.on_silence,
    silence: linkFrom(r, 'silence'),
    remindDays: r.remind_days,
    status: r.status,
    confirmedOn: r.confirmed_on,
    confirmedByName: r.confirmed_by_name,
    clause,
  };
}

/** An issue that was settled on one of its dates, with who answered it and when. */
export interface AnsweredIssue extends SettledIssue {
  answeredAt: Date;
}

/**
 * The issues of the latest reading, with the dates code finds in their quotes: those still open, and those that were settled by an
 * answer that writes one of these dates. One that was set aside settles nothing.
 */
export async function issuesOf(tx: Tx, projectId: string): Promise<{ open: OpenIssue[]; settled: AnsweredIssue[] }> {
  const run = await latestRun(tx, projectId);
  if (!run) return { open: [], settled: [] };
  const findings = (
    await tx.execute<{ id: string; title: string; kind: OpenIssue['kind']; status: 'open' | 'resolved'; resolution_note: string | null; resolved_at: Date | null }>(
      sql`select id, title, kind, status, resolution_note, resolved_at from finding
          where run_id = ${run} and (status = 'open' or (status = 'resolved' and resolution_note is not null)) order by ordinal, id`,
    )
  ).rows;
  if (findings.length === 0) return { open: [], settled: [] };
  const quotes = (
    await tx.execute<{ subject_id: string; passage_id: string; document_id: string; clause_ref: string | null; text: string; kind: string; title: string }>(
      sql`select c.subject_id, c.passage_id, p.document_id, p.clause_ref, c.quote as text, d.kind, d.title
          from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
          where c.subject_type = 'finding' and c.subject_id = any(${sql.param(findings.map((f) => f.id))}::uuid[])
          order by p.ordinal, c.start_offset`,
    )
  ).rows;
  const read = await datesRead(tx, projectId, quotes);
  const all = findings.map((f) => {
    const own = quotes.flatMap((q, i) => (q.subject_id === f.id ? [{ ...q, dates: new Set(read[i]!.flatMap((d) => d.on ?? [])) }] : []));
    return {
      finding: f,
      issue: {
        findingId: f.id,
        title: f.title,
        kind: f.kind,
        spans: own.map((q) => ({ passageId: q.passage_id, clause: q.clause_ref })),
        // A date quoted from an annex names it, so a disputed date reads "22 June 2027 (Annex B, B.2)".
        quoteDates: own.flatMap((q) => [...q.dates].map((date) => ({ date, clause: q.clause_ref, document: candidateDocument(q.kind, q.title) }))),
      },
    };
  });
  return {
    open: all.flatMap(({ finding, issue }) => (finding.status === 'open' ? [issue] : [])),
    settled: all.flatMap(({ finding, issue }) => {
      const holds = finding.status === 'resolved' ? dateThatHolds(issue.quoteDates, writtenDates(finding.resolution_note!).flatMap((d) => d.on ?? [])) : null;
      return holds ? [{ ...issue, holds, answeredAt: finding.resolved_at! }] : [];
    }),
  };
}

/**
 * The day a plan task's contract date falls on, and both days while the contract gives two for it: the
 * earlier is the one reminders count from, and each is named by the clause the open issue quotes, or by
 * the source kept with the task when no open issue holds both.
 */
function contractDays(t: PlanTaskView, issues: readonly OpenIssue[]): Pick<ExtraDate, 'on' | 'candidates' | 'issueIds'> {
  if (!t.deadline) return { on: t.baseline?.finish ?? t.finish };
  if (!t.altDeadline) return { on: t.deadline };
  const both = [
    { date: t.deadline, source: t.deadlineSource },
    { date: t.altDeadline.date, source: t.altDeadline.source },
  ].sort((a, b) => a.date.localeCompare(b.date));
  const holding = issues.filter((i) => i.kind !== 'gap' && both.every((d) => i.quoteDates.some((q) => q.date === d.date)));
  return {
    on: both[0]!.date,
    candidates: both.map(({ date, source }): DateCandidate => {
      const quoted = holding.flatMap((i) => i.quoteDates).find((q) => q.date === date);
      if (quoted) return quoted;
      const clause = clauseIn(source);
      return { date, clause, document: clause ? null : source };
    }),
    issueIds: holding.map((i) => i.findingId),
  };
}

/** Who owes a plan task: we do when it is owed to a party, else its owners' side; null when no one is named. */
function owingSide(t: PlanTaskView, snapshot: PlanSnapshot): Side | null {
  if (t.owedToPartyId && snapshot.parties.find((p) => p.id === t.owedToPartyId)?.kind !== 'internal') return 'supplier';
  const sides = new Set(
    t.assignees.flatMap((a) => {
      const kind = snapshot.people.find((p) => p.id === a.personId)?.partyKind;
      return kind ? [kind === 'client' ? 'client' : kind === 'internal' ? 'supplier' : 'other'] : [];
    }),
  );
  if (sides.size === 0) return null;
  if (sides.size === 1) return [...sides][0] as Side;
  return sides.has('other') ? 'other' : 'both';
}

/** Everything the calendar view needs, for one project, as the caller may read it. */
export interface DueData {
  today: string;
  calendar: Calendar;
  snapshot: PlanSnapshot;
  facts: LiveFact[];
  rows: RuleRow[];
  rules: DueRule[];
  unplaced: UnplacedFact[];
  /** What an answer settled on one of the contract's two dates. */
  settled: readonly AnsweredIssue[];
  /** The contract's own day behind a task's due date, where that day is off. */
  off: ReadonlyMap<string, DayOff>;
  ctx: DueContext;
}

/**
 * The contract calendar's rules, facts and dates as the person reads them. Within one digest of All my
 * projects, read once and handed to each route that reads it (apps/server/src/today/shared.ts).
 */
export function loadDue(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<DueData> {
  return sharedLoad({ userId }, `due:${projectId}:${pinnedToday ?? ''}`, () => loadDueNow(tx, projectId, userId, pinnedToday));
}

async function loadDueNow(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<DueData> {
  const plan = await readPlan(tx, projectId, userId);
  if (!plan) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const today = todayIn(plan.project.time_zone, pinnedToday);
  const { snapshot, calendar } = computePlan(plan, today);
  // Asked for together, in as few trips to the database as the longest of them needs.
  const [facts, { open: issues, settled }, rows, deliveries, marked, payments, off] = await Promise.all([
    currentFacts(tx, projectId),
    issuesOf(tx, projectId),
    readRules(tx, projectId),
    tx.execute<{ id: string; review_rule_id: string; delivered_on: string; status: string; task_name: string }>(
      sql`select a.id, a.review_rule_id, a.delivered_on::text, a.status, t.name as task_name
          from acceptance a join plan_task t on t.id = a.task_id
          where a.project_id = ${projectId} and a.review_rule_id is not null order by a.delivered_on, a.id`,
    ),
    tx.execute<{ rule_id: string; occurs_on: string; status: 'done' | 'not_needed'; note: string | null }>(
      sql`select rule_id, occurs_on::text, status, note from due_mark where project_id = ${projectId}`,
    ),
    tx.execute<{ id: string; title: string; due_on: string; outcome: string | null; outcome_on: string | null; clause: string | null }>(
      sql`select o.id, o.title, o.due_on::text, o.outcome, o.outcome_on::text,
                 (select p.clause_ref from citation c join passage p on p.id = c.passage_id
                  where c.id::text = o.content->'due'->'citationIds'->>0) as clause
          from outgoing o
          where o.project_id = ${projectId} and o.kind = 'payment_request' and o.status = 'sent' and o.due_on is not null
          order by o.due_on, o.sequence`,
    ),
    daysOff(tx, projectId, snapshot.tasks, calendar),
  ]);
  const rules = rows.map((r) => toDueRule(r, facts));

  const events: RecordedEvent[] = deliveries.rows.map((d) => ({
    ruleId: d.review_rule_id,
    on: d.delivered_on,
    subject: { kind: 'acceptance', id: d.id, label: d.task_name },
    // An answered delivery needs no more reminding.
    closed: d.status !== 'delivered',
  }));

  const marks = marked.rows.map((m) => ({ ruleId: m.rule_id, occursOn: m.occurs_on, status: m.status, note: m.note }));

  // Every contract date the plan carries, done or not, and the milestones owed to a party that the contract
  // gives no date: those follow the commitments rule, the baseline and else the plan.
  const extra: ExtraDate[] = snapshot.tasks
    .filter((t) => t.contractDate || (t.milestone && t.owedToPartyId))
    .map((t) => ({
      source: 'plan',
      id: t.id,
      ...contractDays(t, issues),
      off: t.altDeadline ? null : off.get(t.id),
      label: t.name,
      owedBy: owingSide(t, snapshot),
      sourceLabel: t.deadline && t.deadlineSource ? { kind: 'written', source: t.deadlineSource } : { kind: 'plan', taskName: t.name },
      done: t.status === 'done',
      doneOn: t.doneOn,
      delivered: t.delivered,
      remindDays: DEFAULT_REMIND_DAYS,
    }));
  for (const p of payments.rows) {
    extra.push({
      source: 'payment',
      id: p.id,
      on: p.due_on,
      label: p.title,
      owedBy: 'client',
      sourceLabel: { kind: 'clause', clause: p.clause },
      done: p.outcome === 'paid',
      doneOn: p.outcome === 'paid' ? p.outcome_on : null,
      remindDays: DEFAULT_REMIND_DAYS,
    });
  }

  // A confirmed obligation or deliverable with no live rule (active, or kept off the calendar) still needs one.
  const placed = new Set<string>();
  for (const rule of rules) {
    if (rule.status === 'stopped' || !rule.fact) continue;
    const found = resolveFactLink(rule.fact, facts).fact;
    if (found) placed.add(found.id);
  }
  const unplaced: UnplacedFact[] = facts
    .filter((f) => (f.kind === 'obligation' || f.kind === 'deliverable') && !placed.has(f.id))
    .map((f) => ({
      fact: f.link,
      kind: f.kind as 'obligation' | 'deliverable',
      owedBy: f.item.kind === 'obligation' ? f.item.fields.owedBy : 'supplier',
      clause: clauseOf(f),
    }));

  const ctx: DueContext = {
    today,
    calendar,
    projectFinish: snapshot.projectFinish,
    facts,
    tasks: new Map(snapshot.tasks.map((t) => [t.id, { name: t.name, start: t.start, finish: t.finish }])),
    issues,
    settled,
    events,
    marks,
    extra,
  };
  return { today, calendar, snapshot, facts, rows, rules, unplaced, settled, off, ctx };
}
