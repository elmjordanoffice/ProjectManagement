/**
 * The records a message names with "#", as the person reading may see them (docs/conversation.md section
 * 5.3, decision E154): a card is read when the message is, under that person's own access, so it never
 * shows what the record's own page would refuse them. A record they cannot read, or one deleted since, is
 * `{ open: false }` and nothing more: not its title, its kind or its id. The same cards answer the "#" list
 * of the writing box, which offers only what the writer reads.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  deliveredOf,
  entryLabel,
  isLate,
  matchRank,
  rowNumberIn,
  textMatches,
  type ArchiveFileKind,
  type DecisionKind,
  type Delivered,
  type DeliveredTo,
  type DocumentKind,
  type MessageRecord,
  type OutgoingKind,
  type RecordRef,
  type RegisterKind,
  type RegisterState,
  type ReportKind,
} from '@almodeer/domain';
import { archivePaths } from '../archive/routes';
import { decisionState } from '../decisions/load';
import { computePlan, readPlan, type TaskStatus } from '../plan/snapshot';
import { acceptedMilestones, deliveredMilestones } from '../status/doneDays';
import type { Reader } from './reader';

/** The papers that go out: those a manager writes here, a request for word and a closure pack. */
type SentKind = OutgoingKind | 'word_request' | 'closure_pack';

export type OpenRecord =
  | { open: true; type: 'plan_task'; id: string; name: string; milestone: boolean; summary: boolean; owners: string[]; due: string | null; overdue: boolean; status: TaskStatus; delivered?: Delivered }
  /** A slip's question is its task's name, worded in the reader's language (`decisionQuestion`), so its kind goes with it. */
  | { open: true; type: 'decision'; id: string; question: string; decisionKind: DecisionKind; decided: boolean; decideBy: string | null }
  | { open: true; type: 'register_entry'; id: string; entryKind: RegisterKind; label: string | null; title: string; owner: string | null; status: string; state: RegisterState }
  | { open: true; type: 'source_document'; id: string; title: string; documentKind: DocumentKind; fileKind: ArchiveFileKind | null; archived: boolean; thumbnail: string | null }
  | { open: true; type: 'outgoing'; id: string; title: string; outgoingKind: SentKind; reportKind: ReportKind | null; sentOn: string | null; /** For the managers, whose change it asks for. */ changeRequestId: string | null };

export type RecordCard = OpenRecord | { open: false };

/** How a record is named among others: two tables may never share an id, but nothing here depends on it. */
export const refKey = (r: RecordRef) => `${r.type}:${r.id}`;

const uuids = (ids: readonly string[]) => sql`${sql.param([...ids])}::uuid[]`;

type TaskCard = Extract<OpenRecord, { type: 'plan_task' }>;

/** A delivery that waits, as the plan gives it (`deliveredMilestones`). */
type Delivery = { deliveredOn: string; deliveredTo: DeliveredTo };

/**
 * A task's date, as the Commitments page counts what it is due by: the contract's, else the baseline's, else the
 * plan's own. One delivered and waiting for its party is not late (E168): `delivery` is what the plan gives of it.
 */
function taskCard(who: Reader, t: { id: string; name: string; status: TaskStatus }, summary: boolean, milestone: boolean, due: string | null, owners: string[], delivery?: Delivery): TaskCard {
  const delivered = deliveredOf({ status: t.status, ...delivery, dates: due ? [due] : [] });
  return {
    open: true, type: 'plan_task', id: t.id, name: t.name, milestone, summary, owners, due, status: t.status,
    overdue: isLate({ status: t.status, due, deliveredOn: delivery?.deliveredOn }, who.today),
    ...(delivered ? { delivered } : {}),
  };
}

/** The tasks of the plan as cards, worked out with the whole plan. */
async function plannedCards(tx: Tx, who: Reader, keep: (t: { id: string; row: number | null; name: string }) => boolean): Promise<TaskCard[]> {
  const data = await readPlan(tx, who.projectId, who.userId);
  if (!data) return [];
  const { snapshot } = computePlan(data, who.today);
  const names = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const planned = new Map(snapshot.tasks.map((t) => [t.id, t]));
  return data.tasks.flatMap((row): TaskCard[] => {
    const t = planned.get(row.id);
    if (!keep({ id: row.id, row: t?.row ?? null, name: row.name })) return [];
    const assigned = t ? t.assignees.map((a) => a.personId) : data.assignments.filter((a) => a.task_id === row.id).map((a) => a.person_id);
    const owners = assigned.map((id) => names.get(id)).filter((n): n is string => n !== undefined);
    // An item of continuous flow is not on the Schedule and has a date only when someone gave it one.
    const due = t ? (t.deadline ?? t.baseline?.finish ?? t.finish) : row.deadline;
    return [taskCard(who, { id: row.id, name: row.name, status: t?.status ?? row.status }, t?.summary ?? false, t?.milestone ?? false, due, owners, data.delivered.get(row.id))];
  });
}

type TaskFacts = {
  id: string;
  name: string;
  status: TaskStatus;
  duration: number;
  due: string | null;
  sprints: boolean;
  owners: string[];
  under: { length: number; done: number; count: number; percents: number } | null;
};

/** A phase's status is its tasks', as the Schedule rolls their progress up (packages/schedule): by their lengths, or by their number when none has a length. */
function statusOf(t: TaskFacts): TaskStatus {
  if (!t.under) return t.status;
  const percent = t.under.length > 0 ? t.under.done / t.under.length : t.under.percents / t.under.count;
  return percent >= 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started';
}

/**
 * The cards of these tasks. Every open browser reads them at the moment a message names one, and working out
 * the plan costs far more than all the rest of the message, so a card is written from its own rows and those
 * under it (`app.tasks_named`). The whole plan is read only for what runs in sprints or waits in a backlog,
 * and for a row with no date in the contract or the baseline. A test compares every card with the Schedule on
 * two of the demo's plans.
 */
async function taskCards(tx: Tx, who: Reader, ids: readonly string[]): Promise<TaskCard[]> {
  const rows = (await tx.execute<TaskFacts>(sql`select id, name, status, duration, due::text, sprints, owners, under from app.tasks_named(${who.projectId}, ${uuids(ids)})`)).rows;
  if (rows.some((t) => t.sprints || t.due === null)) {
    const named = new Set(ids);
    return plannedCards(tx, who, (t) => named.has(t.id));
  }
  // Only an open milestone can be delivered or accepted, so a message that names none asks nothing more.
  const open = rows.some((t) => !t.under && t.duration === 0 && t.status !== 'done');
  const [accepted, delivered] = open ? [await acceptedMilestones(tx, who.projectId), await deliveredMilestones(tx, who.projectId)] : [null, null];
  return rows.map((t) => taskCard(who, { id: t.id, name: t.name, status: accepted?.has(t.id) ? 'done' : statusOf(t) }, t.under !== null, !t.under && t.duration === 0, t.due, t.under ? [] : t.owners, delivered?.get(t.id)));
}

async function decisionCards(tx: Tx, who: Reader, ids: readonly string[] | null): Promise<OpenRecord[]> {
  const rows = await tx.execute<{ id: string; kind: DecisionKind; question: string; status: string; decide_by: string | null }>(
    sql`select d.id, d.kind, d.question, ${decisionState(who.projectId)} as status, d.decide_by::text from decision d
        where d.project_id = ${who.projectId} ${ids === null ? sql`` : sql`and d.id = any(${uuids(ids)})`} order by d.raised_on desc, d.id desc`,
  );
  return rows.rows.map((r) => ({ open: true, type: 'decision', id: r.id, question: r.question, decisionKind: r.kind, decided: r.status !== 'open', decideBy: r.decide_by }));
}

async function entryCards(tx: Tx, who: Reader, ids: readonly string[] | null): Promise<OpenRecord[]> {
  const rows = await tx.execute<{ id: string; kind: RegisterKind; number: number | null; title: string; status: string; state: RegisterState; owner: string | null }>(
    sql`select e.id, e.kind, e.number, e.title, e.status, e.state, pe.name as owner
        from register_entry e left join person pe on pe.id = e.owner_person_id
        where e.project_id = ${who.projectId} ${ids === null ? sql`and e.state <> 'set_aside'` : sql`and e.id = any(${uuids(ids)})`}
        order by e.kind, e.number nulls last, e.created_at`,
  );
  return rows.rows.map((r) => ({ open: true, type: 'register_entry', id: r.id, entryKind: r.kind, label: entryLabel(r.kind, r.number), title: r.title, owner: r.owner, status: r.status, state: r.state }));
}

/** Documents whose content the reader may open, never one they know only by its title. */
async function documentCards(tx: Tx, who: Reader, ids: readonly string[] | null): Promise<OpenRecord[]> {
  const rows = await tx.execute<{ id: string; title: string; kind: DocumentKind; purpose: string; file_kind: ArchiveFileKind | null; thumbnail: boolean }>(
    sql`select id, title, kind, purpose, file_kind, thumbnail_key is not null as thumbnail from source_document
        where project_id = ${who.projectId} and app.document_access(id) = 'content'
          ${ids === null ? sql`and kind <> 'answer' and lifecycle is distinct from 'replaced'` : sql`and id = any(${uuids(ids)})`}
        order by created_at desc, id desc`,
  );
  return rows.rows.map((r) => ({
    open: true,
    type: 'source_document',
    id: r.id,
    title: r.title,
    documentKind: r.kind,
    fileKind: r.file_kind,
    archived: r.purpose === 'archive',
    thumbnail: r.thumbnail ? who.link(archivePaths.thumbnail(r.id)) : null,
  }));
}

/** Letters and reports already sent: every one for the managers, those shared with the team for a team member. */
async function sentCards(tx: Tx, who: Reader, ids: readonly string[] | null): Promise<OpenRecord[]> {
  const only = ids === null ? sql`` : sql`and o.id = any(${uuids(ids)})`;
  const rows = await tx.execute<{ id: string; title: string; kind: SentKind; report_kind: ReportKind | null; sent_on: string | null; change_request_id: string | null }>(
    sql`select o.id, o.title, o.kind, r.kind as report_kind, o.sent_on::text, o.change_request_id from outgoing o left join report r on r.outgoing_id = o.id
        where o.project_id = ${who.projectId} and o.status = 'sent' ${only}
        union
        select o.id, o.title, o.kind, o.report_kind, o.sent_on::text, null::uuid from app.shared_outgoing(${who.projectId}) o where true ${only}
        order by sent_on desc nulls last, id desc`,
  );
  return rows.rows.map((r) => ({ open: true, type: 'outgoing', id: r.id, title: r.title, outgoingKind: r.kind, reportKind: r.report_kind, sentOn: r.sent_on, changeRequestId: r.change_request_id }));
}

/** The cards of these records, for this reader. A record missing from the answer is one they cannot open. */
export async function openRecords(tx: Tx, who: Reader, refs: readonly RecordRef[]): Promise<Map<string, OpenRecord>> {
  const of = (type: MessageRecord) => [...new Set(refs.filter((r) => r.type === type).map((r) => r.id))];
  const found: OpenRecord[] = [];
  const tasks = of('plan_task');
  if (tasks.length > 0) found.push(...(await taskCards(tx, who, tasks)));
  // One connection answers one query at a time, so these run in turn.
  for (const [type, read] of [['decision', decisionCards], ['register_entry', entryCards], ['source_document', documentCards], ['outgoing', sentCards]] as const) {
    const ids = of(type);
    if (ids.length > 0) found.push(...(await read(tx, who, ids)));
  }
  return new Map(found.map((r) => [refKey(r), r]));
}

/** What this reader sees of each record named, in the order given. */
export async function recordCards(tx: Tx, who: Reader, refs: readonly RecordRef[]): Promise<RecordCard[]> {
  const open = await openRecords(tx, who, refs);
  return refs.map((r) => open.get(refKey(r)) ?? { open: false });
}

/** At most this many of each kind in the "#" list, so one kind never pushes the others out of view. */
const OFFERED = 6;

/** What names a record in the list: what the person may have typed to find it. */
function namesOf(r: OpenRecord): (string | null)[] {
  switch (r.type) {
    case 'plan_task':
      return [r.name];
    case 'decision':
      return [r.question];
    case 'register_entry':
      return [r.title, r.label];
    default:
      return [r.title];
  }
}

/**
 * The records the "#" list offers for what was typed: tasks and commitments, decisions, register entries,
 * documents and sent documents, each one the writer reads, matched as the command palette matches names (a
 * task by its row number too). Nothing typed offers nothing.
 */
export async function recordable(tx: Tx, who: Reader, query: string): Promise<OpenRecord[]> {
  const typed = query.trim();
  if (typed === '') return [];
  const row = rowNumberIn(typed);
  const matches = (names: (string | null)[]) => textMatches(typed, ...names);
  const best = (records: OpenRecord[]) =>
    records
      .map((r, i) => ({ r, i, rank: matchRank(typed, namesOf(r)[0] ?? '') }))
      .sort((a, b) => a.rank - b.rank || a.i - b.i)
      .slice(0, OFFERED)
      .map((x) => x.r);
  const offered = best(await plannedCards(tx, who, (t) => (row !== null && t.row === row) || matches([t.name])));
  for (const read of [decisionCards, entryCards, documentCards, sentCards]) offered.push(...best((await read(tx, who, null)).filter((r) => matches(namesOf(r)))));
  return offered;
}
