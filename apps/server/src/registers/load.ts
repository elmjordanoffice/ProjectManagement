/**
 * What the registers are read from, under the caller's row-level security (migration 0021): the
 * entries of each kind, the people they name and whether those people are still on the project,
 * and what the reader may do. Every list is a query over the one table of entries, so a risk in the
 * risk register and in the RAID log is the same row (docs/spaces-and-registers.md section 5).
 */
import {
  asksIfHeld,
  dateThatMatters,
  entryLabel,
  isOpenEntry,
  pastItsDate,
  riskNeedsAttention,
  type EntryFields,
  type LessonScope,
  type PersonRef,
  type RegisterEntryView,
  type RegisterKind,
  type RegisterOrigin,
  type RegisterRef,
  type RegisterState,
  type RiskRating,
  type Sharing,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';

/** What the current person may read of a project's registers (app.register_role): the managers, a team member, the sponsor, or no one. */
export type RegisterRole = 'manager' | 'team' | 'sponsor' | null;

export async function registerRole(tx: Tx, projectId: string): Promise<RegisterRole> {
  return (await tx.execute<{ role: RegisterRole }>(sql`select app.register_role(${projectId}) as role`)).rows[0]?.role ?? null;
}

/** The project's people the reader can see, with whether each is still on the project and on our side. */
export async function peopleOf(tx: Tx, projectId: string): Promise<Map<string, PersonRef & { ourSide: boolean }>> {
  const rows = (
    await tx.execute<{ id: string; name: string; on_project: boolean; our_side: boolean }>(
      sql`select pe.id, pe.name,
                 pe.user_id is null or app.has_account(pe.id) as on_project,
                 pa.kind in ('internal', 'sponsor') as our_side
          from person pe join party pa on pa.id = pe.party_id where pe.project_id = ${projectId}`,
    )
  ).rows;
  return new Map(rows.map((r) => [r.id, { id: r.id, name: r.name, onProject: r.on_project, ourSide: r.our_side }]));
}

export function personRef(people: Map<string, PersonRef>, id: string | null): PersonRef | null {
  if (!id) return null;
  const p = people.get(id);
  return p ? { id: p.id, name: p.name, onProject: p.onProject } : null;
}

type EntryRow = {
  id: string;
  project_id: string;
  kind: RegisterKind;
  number: number | null;
  title: string;
  description: string | null;
  owner_person_id: string | null;
  named_person_ids: string[];
  status: string;
  raised_on: string;
  review_on: string | null;
  last_reviewed_on: string | null;
  closed_on: string | null;
  note: string | null;
  fields: Record<string, unknown>;
  refs: RegisterRef[];
  state: RegisterState;
  origin: RegisterOrigin;
  why: string | null;
  sharing: Sharing;
  version: number;
  tags: string[];
  scope: LessonScope;
  /** For an assumption: there is work that rests on it in the plan, and all of it is done. */
  work_done: boolean;
};

/**
 * Whether every task that rests on an assumption is done, by the links between them (`depends_on`);
 * false with no such task, for a reader who cannot read the plan, and for every other kind of entry.
 */
export const WORK_DONE = sql`(e.kind = 'assumption' and coalesce((
    select bool_and(t.status = 'done') from record_link l join plan_task t on t.id = case when l.from_type = 'plan_task' then l.from_id else l.to_id end
    where l.relation = 'depends_on' and ((l.from_type = 'plan_task' and l.to_type = 'register_entry' and l.to_id = e.id)
      or (l.to_type = 'plan_task' and l.from_type = 'register_entry' and l.from_id = e.id))), false))`;

/** The columns of an entry the app role may select: never the check-in an issue was drafted from. */
const ENTRY_COLUMNS = sql`e.id, e.project_id, e.kind, e.number, e.title, e.description, e.owner_person_id, e.named_person_ids, e.status,
  e.raised_on::text, e.review_on::text, e.last_reviewed_on::text, e.closed_on::text, e.note, e.fields, e.refs, e.state, e.origin, e.why, e.sharing, e.version,
  e.tags, e.scope, ${WORK_DONE} as work_done`;

/**
 * Entries as the reader may read them: confirmed entries of the kinds asked for, or the drafts
 * waiting for the managers. Row-level security leaves out what the reader may not read.
 */
export async function readEntries(
  tx: Tx,
  projectId: string,
  filter: { kinds: readonly RegisterKind[]; state: 'confirmed' | 'draft' } | { id: string },
): Promise<EntryRow[]> {
  const where =
    'id' in filter
      ? sql`e.id = ${filter.id}`
      : sql`e.project_id = ${projectId} and e.state = ${filter.state} and e.kind = any(${sql.param([...filter.kinds])}::register_kind[])`;
  return (
    await tx.execute<EntryRow>(
      sql`select ${ENTRY_COLUMNS} from register_entry e where ${where}
          order by array_position(array['risk', 'assumption', 'issue', 'dependency', 'lesson', 'benefit']::register_kind[], e.kind), e.number nulls last, e.created_at`,
    )
  ).rows;
}

/** An entry the reader can read, or not found. */
export async function mustReadEntry(tx: Tx, id: string): Promise<EntryRow> {
  const row = (await readEntries(tx, '', { id }))[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** An entry as the screens show it, with what is computed from it on the project's today. */
export function entryView(row: EntryRow, people: Map<string, PersonRef>, role: RegisterRole, me: string | null, today: string): RegisterEntryView {
  const owner = personRef(people, row.owner_person_id);
  const manages = role === 'manager';
  const fields = row.fields as EntryFields;
  const view = { kind: row.kind, status: row.status, reviewOn: row.review_on, fields: row.fields };
  const asks = row.state === 'confirmed' && asksIfHeld(view, row.work_done, today);
  return {
    id: row.id,
    kind: row.kind,
    number: row.number,
    label: entryLabel(row.kind, row.number),
    title: row.title,
    description: row.description,
    owner,
    named: row.named_person_ids.map((id) => personRef(people, id)).filter((p): p is PersonRef => p !== null),
    verifier: row.kind === 'assumption' ? personRef(people, (row.fields.whoCanConfirm ?? null) as string | null) : null,
    onPerson: row.kind === 'dependency' ? personRef(people, (row.fields.onPersonId ?? null) as string | null) : null,
    status: row.status,
    open: isOpenEntry(row),
    raisedOn: row.raised_on,
    reviewOn: row.review_on,
    lastReviewedOn: row.last_reviewed_on,
    closedOn: row.closed_on,
    note: row.note,
    fields,
    refs: manages ? row.refs : row.refs.filter((r) => r.kind === 'comment'),
    state: row.state,
    origin: row.origin,
    why: manages ? row.why : null,
    sharing: row.sharing,
    version: row.version,
    tags: row.tags,
    scope: row.scope,
    dueOn: dateThatMatters(view),
    pastItsDate: row.state === 'confirmed' && !asks && pastItsDate(view, today),
    asksIfHeld: asks,
    needsAttention:
      row.kind === 'risk' && row.state === 'confirmed'
        ? riskNeedsAttention(
            {
              status: row.status,
              likelihood: (row.fields.likelihood ?? null) as RiskRating | null,
              impact: (row.fields.impact ?? null) as RiskRating | null,
              ownerOnProject: owner?.onProject ?? false,
              response: (row.fields.response ?? null) as string | null,
              reviewOn: row.review_on,
            },
            today,
          )
        : null,
    canSetStatus: row.state === 'confirmed' && (manages || (role === 'team' && me !== null && row.owner_person_id === me)),
  };
}

/**
 * Everyone among the project's people who is the reader: one account may stand there twice. What a manager writes about how
 * somebody stands is never told to them, whatever they are on the project (docs/prd.md section 3.2; migration 0200).
 */
export async function readersThemself(tx: Tx, projectId: string): Promise<string[]> {
  return (await tx.execute<{ id: string }>(sql`select pe.id from person pe where pe.project_id = ${projectId} and app.is_me(pe.id) order by pe.id`)).rows.map((r) => r.id);
}

/** The reader's own person on the project, if any. */
export async function myPerson(tx: Tx, projectId: string): Promise<string | null> {
  return (
    (await tx.execute<{ id: string }>(sql`select pe.id from person pe where pe.project_id = ${projectId} and pe.user_id = app.user_id() limit 1`)).rows[0]?.id ?? null
  );
}
