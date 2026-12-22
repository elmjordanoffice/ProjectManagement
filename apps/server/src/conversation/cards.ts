/**
 * The records a message names with "#", as the person reading may see them (docs/conversation.md section
 * 5.3, decision E154): a card is read when the message is, under that person's own access, so it never
 * shows what the record's own page would refuse them. A record they cannot read, or one deleted since, is
 * `{ open: false }` and nothing more: not its title, its kind or its id. The same cards answer the "#" list
 * of the writing box, which offers only what the writer reads.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  entryLabel,
  matchRank,
  rowNumberIn,
  textMatches,
  type ArchiveFileKind,
  type DecisionKind,
  type DocumentKind,
  type MessageRecord,
  type OutgoingKind,
  type RecordRef,
  type RegisterKind,
  type RegisterState,
  type ReportKind,
} from '@almodeer/domain';
import { archivePaths } from '../archive/routes';
import { computePlan, readPlan, type TaskStatus } from '../plan/snapshot';
import type { Reader } from './reader';

export type OpenRecord =
  | { open: true; type: 'plan_task'; id: string; name: string; milestone: boolean; summary: boolean; owners: string[]; due: string | null; overdue: boolean; status: TaskStatus }
  /** A slip's question is its task's name, worded in the reader's language (`decisionQuestion`), so its kind goes with it. */
  | { open: true; type: 'decision'; id: string; question: string; decisionKind: DecisionKind; decided: boolean; decideBy: string | null }
  | { open: true; type: 'register_entry'; id: string; entryKind: RegisterKind; label: string | null; title: string; owner: string | null; status: string; state: RegisterState }
  | { open: true; type: 'source_document'; id: string; title: string; documentKind: DocumentKind; fileKind: ArchiveFileKind | null; archived: boolean; thumbnail: string | null }
  | { open: true; type: 'outgoing'; id: string; title: string; outgoingKind: OutgoingKind; reportKind: ReportKind | null; sentOn: string | null };

export type RecordCard = OpenRecord | { open: false };

/** How a record is named among others: two tables may never share an id, but nothing here depends on it. */
export const refKey = (r: RecordRef) => `${r.type}:${r.id}`;

const uuids = (ids: readonly string[]) => sql`${sql.param([...ids])}::uuid[]`;

/** The tasks of the plan as cards: each with the date its commitment is due by, as the Commitments page counts it. */
async function taskCards(tx: Tx, who: Reader, keep: (t: { id: string; row: number | null; name: string }) => boolean): Promise<OpenRecord[]> {
  const data = await readPlan(tx, who.projectId, who.userId);
  if (!data) return [];
  const { snapshot } = computePlan(data, who.today);
  const names = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const owners = (ids: string[]) => ids.map((id) => names.get(id)).filter((n): n is string => n !== undefined);
  const planned = new Map(snapshot.tasks.map((t) => [t.id, t]));
  return data.tasks.flatMap((row): OpenRecord[] => {
    const t = planned.get(row.id);
    if (!keep({ id: row.id, row: t?.row ?? null, name: row.name })) return [];
    // An item of continuous flow is not on the Schedule and has a date only when someone gave it one.
    const due = t ? (t.deadline ?? t.baseline?.finish ?? t.finish) : row.deadline;
    const assigned = t ? t.assignees.map((a) => a.personId) : data.assignments.filter((a) => a.task_id === row.id).map((a) => a.person_id);
    return [
      {
        open: true,
        type: 'plan_task',
        id: row.id,
        name: row.name,
        milestone: t?.milestone ?? false,
        summary: t?.summary ?? false,
        owners: owners(assigned),
        due,
        overdue: row.status !== 'done' && due !== null && due < who.today,
        status: row.status,
      },
    ];
  });
}

async function decisionCards(tx: Tx, who: Reader, ids: readonly string[] | null): Promise<OpenRecord[]> {
  const rows = await tx.execute<{ id: string; kind: DecisionKind; question: string; status: string; decide_by: string | null }>(
    sql`select id, kind, question, status, decide_by::text from decision
        where project_id = ${who.projectId} ${ids === null ? sql`` : sql`and id = any(${uuids(ids)})`} order by raised_on desc, id desc`,
  );
  return rows.rows.map((r) => ({ open: true, type: 'decision', id: r.id, question: r.question, decisionKind: r.kind, decided: r.status === 'decided', decideBy: r.decide_by }));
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
  const rows = await tx.execute<{ id: string; title: string; kind: OutgoingKind; report_kind: ReportKind | null; sent_on: string | null }>(
    sql`select o.id, o.title, o.kind, r.kind as report_kind, o.sent_on::text from outgoing o left join report r on r.outgoing_id = o.id
        where o.project_id = ${who.projectId} and o.status = 'sent' ${only}
        union
        select o.id, o.title, o.kind, o.report_kind, o.sent_on::text from app.shared_outgoing(${who.projectId}) o where true ${only}
        order by sent_on desc nulls last, id desc`,
  );
  return rows.rows.map((r) => ({ open: true, type: 'outgoing', id: r.id, title: r.title, outgoingKind: r.kind, reportKind: r.report_kind, sentOn: r.sent_on }));
}

/** The cards of these records, for this reader. A record missing from the answer is one they cannot open. */
export async function openRecords(tx: Tx, who: Reader, refs: readonly RecordRef[]): Promise<Map<string, OpenRecord>> {
  const of = (type: MessageRecord) => [...new Set(refs.filter((r) => r.type === type).map((r) => r.id))];
  const found: OpenRecord[] = [];
  const tasks = new Set(of('plan_task'));
  if (tasks.size > 0) found.push(...(await taskCards(tx, who, (t) => tasks.has(t.id))));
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
  const offered = best(await taskCards(tx, who, (t) => (row !== null && t.row === row) || matches([t.name])));
  for (const read of [decisionCards, entryCards, documentCards, sentCards]) offered.push(...best((await read(tx, who, null)).filter((r) => matches(namesOf(r)))));
  return offered;
}
