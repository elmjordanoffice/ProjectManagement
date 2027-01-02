/**
 * Closure packs as the database keeps them (docs/closure-and-portfolio.md sections 4 and 10; migration 0108):
 * an `outgoing` document of kind `closure_pack` with its `closure_pack` row and one `closure_pack_item` per
 * item it holds. Code composes the pack's content from records, as reports are composed: the milestones owed
 * to the party and their acceptance, the items picked (what each is, read by the database from the record
 * itself), the payment requests sent to the party, what is still open between it and us, and the letter.
 *
 * Everything here runs as the caller, under row-level security: the managers read and write drafts; a sent
 * pack reaches anyone else only through `app.shared_outgoing`, `app.pack_items` and `app.pack_item_access`.
 */
import { TRPCError } from '@trpc/server';
import { sql, type Tx } from '@almodeer/db';
import { ClosurePackContent, occurrences, packItemType, packLateBy, packOffer, type PackExceptions, type PackItem, type PackLetter, type PackOffer, type PackOpenLine, type PackState, packState } from '@almodeer/domain';
import { codeLetter, packItemName, packLetterLines, type Locale } from '@almodeer/i18n';
import { createHash } from 'node:crypto';
import { daysOff } from '../living/daysOff';
import { loadDue, projectCalendar } from '../living/load';
import { doneDays } from '../status/doneDays';
import type { PackAnswered } from './layout';

export type PackLanguage = 'en' | 'ar' | 'both';
export const languagesOf = (l: PackLanguage): Locale[] => (l === 'both' ? ['en', 'ar'] : [l]);

export interface PackRow {
  id: string;
  project_id: string;
  number: number;
  party_id: string;
  party_name: string;
  title: string;
  language: PackLanguage;
  status: 'draft' | 'approved' | 'sent' | 'cancelled';
  outcome: 'signed' | 'declined' | null;
  outcome_on: string | null;
  outcome_by_name: string | null;
  outcome_by_role: string | null;
  answer_via: 'app' | 'paper' | null;
  answer_reason: string | null;
  answer_by: string;
  letter_from: 'deputy' | 'code' | 'manager';
  prepared_from: string | null;
  prepared_from_number: number | null;
  content: ClosurePackContent;
  content_hash: string;
  approved_hash: string | null;
  approved_by_name: string | null;
  approved_on: string | null;
  sent_on: string | null;
  recipients: { name: string; party: string }[] | null;
  shared_with_roles: string[];
  version: number;
  created_on: string;
  created_by_name: string | null;
  time_zone: string;
  signed_copy: boolean;
}

/** A pack the caller manages, its content as stored: a pack just prepared holds no content yet. */
export async function readPackHead(tx: Tx, id: string): Promise<(Omit<PackRow, 'content'> & { content: unknown }) | undefined> {
  return (
    await tx.execute<Omit<PackRow, 'content'> & { content: unknown }>(
      sql`select o.id, o.project_id, c.number, c.party_id, pa.name as party_name, o.title, o.language::text as language, o.status::text as status,
                 o.outcome::text as outcome, o.outcome_on::text, uo.name as outcome_by_name,
                 (select pe.role_title from project_member pm join person pe on pe.id = pm.person_id where pm.project_id = o.project_id and pm.user_id = o.outcome_by) as outcome_by_role, c.answer_via, c.answer_reason, c.answer_by::text,
                 c.letter_from, c.prepared_from, (select f.number from closure_pack f where f.outgoing_id = c.prepared_from) as prepared_from_number,
                 o.content, o.content_hash,
                 (select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) as approved_hash,
                 ua.name as approved_by_name, (o.approved_at at time zone pr.time_zone)::date::text as approved_on, o.sent_on::text,
                 o.recipients, o.shared_with_roles::text[], o.version, (o.created_at at time zone pr.time_zone)::date::text as created_on,
                 uc.name as created_by_name, pr.time_zone,
                 exists (select 1 from source_document d where d.signed_copy_of = o.id) as signed_copy
          from outgoing o join closure_pack c on c.outgoing_id = o.id join party pa on pa.id = c.party_id join project pr on pr.id = o.project_id
          left join app_user ua on ua.id = o.approved_by left join app_user uo on uo.id = o.outcome_by left join app_user uc on uc.id = o.created_by
          where o.id = ${id} and o.kind::text = 'closure_pack'`,
    )
  ).rows[0];
}

/** A pack the caller manages, with its content parsed; undefined when it is not theirs to read. */
export async function readPack(tx: Tx, id: string): Promise<PackRow | undefined> {
  const row = await readPackHead(tx, id);
  return row ? { ...row, content: ClosurePackContent.parse(row.content) } : undefined;
}

export async function mustReadPack(tx: Tx, id: string): Promise<PackRow> {
  const row = await readPack(tx, id);
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** Approved or sent, and the latest approval is of exactly this content. */
export const packApprovalMatches = (r: Pick<PackRow, 'status' | 'approved_hash' | 'content_hash'>) =>
  (r.status === 'approved' || r.status === 'sent') && r.approved_hash !== null && r.approved_hash === r.content_hash;

export const stateOf = (r: Pick<PackRow, 'status' | 'outcome' | 'answer_via'>): PackState => packState({ status: r.status, outcome: r.outcome, answerVia: r.answer_via });

/**
 * The closure packs that hold a file, first to last, with how far each has got. Row-level security gives a
 * project's packs to its managers alone, so for anyone else there are none.
 */
export async function packsHolding(tx: Tx, documentId: string): Promise<{ id: string; number: number; party: string; state: PackState; sentOn: string | null; answeredOn: string | null }[]> {
  const rows = (
    await tx.execute<Pick<PackRow, 'id' | 'number' | 'party_name' | 'status' | 'outcome' | 'answer_via' | 'sent_on' | 'outcome_on'>>(
      sql`select o.id, c.number, pa.name as party_name, o.status::text as status, o.outcome::text as outcome, c.answer_via, o.sent_on::text, o.outcome_on::text
          from closure_pack_item i join closure_pack c on c.outgoing_id = i.pack_id join outgoing o on o.id = c.outgoing_id join party pa on pa.id = c.party_id
          where i.item_id = ${documentId} and i.item_type in ('source', 'file', 'task_file') and o.status <> 'cancelled' order by o.created_at, o.id`,
    )
  ).rows;
  return rows.map((r) => ({ id: r.id, number: r.number, party: r.party_name, state: stateOf(r), sentOn: r.sent_on, answeredOn: r.outcome_on }));
}

/** A sent pack shared with the caller, through app.shared_outgoing: the party's representatives, and the roles ticked. */
export interface SharedPack {
  id: string;
  project_id: string;
  title: string;
  language: PackLanguage;
  to_party_id: string;
  sent_on: string;
  sent_by_name: string | null;
  outcome: 'signed' | 'declined' | null;
  outcome_on: string | null;
  content: ClosurePackContent;
  recipients: { name: string; party: string }[] | null;
}

export async function readSharedPacks(tx: Tx, projectId: string, id?: string): Promise<SharedPack[]> {
  const rows = (
    await tx.execute<Omit<SharedPack, 'content' | 'project_id'> & { content: unknown }>(
      sql`select id, title, language::text as language, to_party_id, sent_on::text, sent_by_name, outcome::text as outcome, outcome_on::text, content, recipients
          from app.shared_outgoing(${projectId}) where kind::text = 'closure_pack' ${id ? sql`and id = ${id}` : sql``} order by sent_on desc, id desc`,
    )
  ).rows;
  return rows.map((r) => ({ ...r, project_id: projectId, content: ClosurePackContent.parse(r.content) }));
}

/** How a pack the caller manages was answered; nothing while it is open. */
export function ownAnswer(pack: Pick<PackRow, 'outcome' | 'outcome_on' | 'outcome_by_name' | 'outcome_by_role' | 'answer_via' | 'answer_reason'>): PackAnswered | null {
  if (!pack.outcome || !pack.outcome_on) return null;
  return { outcome: pack.outcome, on: pack.outcome_on, by: pack.outcome_by_name, role: pack.outcome_by_role, via: pack.answer_via, reason: pack.answer_reason };
}

/** The same, for whoever the sent pack is shared with. */
export async function sharedAnswer(tx: Tx, pack: Pick<SharedPack, 'id' | 'outcome' | 'outcome_on'>): Promise<PackAnswered | null> {
  if (!pack.outcome || !pack.outcome_on) return null;
  const row = (await tx.execute<{ via: 'app' | 'paper'; by_name: string | null; by_role: string | null; reason: string | null }>(sql`select via, by_name, by_role, reason from app.pack_answer(${pack.id})`)).rows[0];
  return { outcome: pack.outcome, on: pack.outcome_on, by: row?.by_name ?? null, role: row?.by_role ?? null, via: row?.via ?? null, reason: row?.reason ?? null };
}

/** What was accepted with exceptions on a project, for its managers, until a task is made of them: the one answered first before the rest. */
export async function packExceptions(tx: Tx, projectId: string): Promise<PackExceptions[]> {
  return (
    await tx.execute<PackExceptions & Record<string, unknown>>(
      sql`select o.id as "packId", pa.name as party, c.answer_reason as words, o.outcome_on::text as "acceptedOn"
          from closure_pack c join outgoing o on o.id = c.outgoing_id join party pa on pa.id = c.party_id
          where c.project_id = ${projectId} and o.outcome = 'signed' and c.answer_reason is not null and c.exceptions_task_id is null
          order by o.outcome_on, o.id`,
    )
  ).rows.map(({ packId, party, words, acceptedOn }) => ({ packId, party, words, acceptedOn }));
}

/** What the holder of a live link is told of the answer, once there is one: the same as the certificate says. */
export async function linkAnswer(tx: Tx, token: string): Promise<PackAnswered | null> {
  const row = (await tx.execute<{ outcome: PackAnswered['outcome']; answered_on: string; via: 'app' | 'paper'; by_name: string | null; by_role: string | null; reason: string | null }>(sql`select outcome, answered_on::text, via, by_name, by_role, reason from app.pack_link_answer(${token})`)).rows[0];
  return row ? { outcome: row.outcome, on: row.answered_on, by: row.by_name, role: row.by_role, via: row.via, reason: row.reason } : null;
}

/** Who approved a pack and on which day, for whoever it is shared with. */
export async function sharedApproval(tx: Tx, id: string): Promise<{ by: string; on: string } | null> {
  const row = (await tx.execute<{ by_name: string; approved_on: string | null }>(sql`select by_name, approved_on::text from app.pack_approval(${id})`)).rows[0];
  return row?.approved_on ? { by: row.by_name, on: row.approved_on } : null;
}

// ---------------------------------------------------------------------------------------------
// What goes in (section 4.2).

/** One row of the archive's index as "What goes in" shows it for a party. */
export interface OfferRow {
  itemType: 'source' | 'file' | 'plan' | 'outgoing' | 'task_file';
  /** The pack's item type: a file kept from a task is a task's file in the pack. */
  packType: PackItem['type'];
  id: string;
  title: string | null;
  description: string | null;
  subKind: string | null;
  label: string | null;
  lifecycle: string;
  datedOn: string;
  version: number | null;
  versions: number | null;
  taskId: string | null;
  taskName: string | null;
  hasThumbnail: boolean;
  contentType: string | null;
  offer: PackOffer;
  /** For an older version: the newest version's id in its chain, offered as "Use the newer version". */
  newestId: string | null;
}

/** The archive's index as the manager preparing reads it, each row with what a pack does with it for this party. */
export async function packOffers(tx: Tx, projectId: string, partyId: string): Promise<OfferRow[]> {
  const rows = (
    await tx.execute<{
      item_type: OfferRow['itemType'];
      id: string;
      title: string | null;
      description: string | null;
      sub_kind: string | null;
      label: string | null;
      lifecycle: string;
      dated_on: string;
      version_number: number | null;
      version_count: number | null;
      task_id: string | null;
      task_name: string | null;
      has_thumbnail: boolean;
      content_type: string | null;
      access: 'content' | 'metadata';
      shared: boolean;
      current: boolean;
      from_task: boolean;
      newest: string | null;
    }>(
      sql`with recursive newest as (
            select d.id as start, d.id from source_document d where d.project_id = ${projectId}
            union all
            select n.start, s.id from source_document s join newest n on s.supersedes_id = n.id)
          select i.item_type, i.id, i.title, i.description, i.sub_kind, i.label, i.lifecycle, i.dated_on::text, i.version_number, i.version_count,
                 i.task_id, i.task_name, i.has_thumbnail, i.content_type, i.access,
                 case i.item_type
                   when 'outgoing' then coalesce((select o.to_party_id = ${partyId} and o.status = 'sent' from outgoing o where o.id = i.id), false)
                   when 'source' then coalesce((select ${partyId}::uuid = any (d.shared_with_parties) from source_document d where d.id = i.id), false)
                   when 'file' then coalesce((select ${partyId}::uuid = any (d.shared_with_parties) from source_document d where d.id = i.id), false)
                   else false end as shared,
                 case when i.item_type in ('source', 'file') then not exists (select 1 from source_document n where n.supersedes_id = i.id) else true end as current,
                 coalesce((select d.from_attachment_id is not null from source_document d where d.id = i.id), false) as from_task,
                 (select n.id from newest n where n.start = i.id and n.id <> i.id and not exists (select 1 from source_document x where x.supersedes_id = n.id) limit 1) as newest
          from app.archive_items(${projectId}) i
          -- A file sent in the team's conversation is the team's own until it is kept in the archive.
          where i.item_type <> 'conversation_file'
          order by i.created_at, i.id`,
    )
  ).rows;
  const offers = rows.map((r) => {
    const candidate = { type: r.item_type, subKind: r.sub_kind, lifecycle: r.lifecycle, sharedWithParty: r.shared, current: r.current, fromTask: r.from_task, access: r.access };
    return {
      itemType: r.item_type,
      packType: packItemType(candidate),
      id: r.id,
      title: r.title,
      description: r.description,
      subKind: r.sub_kind,
      label: r.label,
      lifecycle: r.lifecycle,
      datedOn: r.dated_on,
      version: r.version_number,
      versions: r.version_count,
      taskId: r.task_id,
      taskName: r.task_name,
      hasThumbnail: r.has_thumbnail,
      contentType: r.content_type,
      offer: packOffer(candidate),
      newestId: r.newest,
    };
  });
  // What code would offer, kept only where the database would take it: a source with no stored file, say, is never offered.
  const asked = offers.filter((o) => o.offer === 'proposed' || o.offer === 'offered').map((o) => ({ type: o.packType, id: o.id }));
  const takes = new Set(
    (
      await tx.execute<{ id: string }>(
        sql`select x.id from jsonb_to_recordset(${JSON.stringify(asked)}::jsonb) as x(type text, id uuid) where app.pack_offerable(${projectId}, ${partyId}, x.type, x.id)`,
      )
    ).rows.map((r) => r.id),
  );
  return offers.map((o) => ((o.offer === 'proposed' || o.offer === 'offered') && !takes.has(o.id) ? { ...o, offer: 'never' as const } : o));
}

/** The pack's items as the database keeps them, in order. */
export async function packItemRows(tx: Tx, packId: string) {
  return (
    await tx.execute<{
      id: string;
      item_type: PackItem['type'];
      item_id: string;
      title: string;
      description: string | null;
      kind: string;
      label: string | null;
      version_number: number | null;
      version_count: number | null;
      lifecycle: string;
      dated_on: string;
      flagged: boolean;
      file_name: string | null;
      content_type: string | null;
      identity: string;
      /** As app.pack_item_access would find it: ready, changed since it was picked, or gone. */
      state: 'ready' | 'changed' | 'gone';
    }>(
      sql`select id, item_type, item_id, title, description, kind, label, version_number, version_count, lifecycle, dated_on::text, flagged, file_name, content_type, identity, state
          from app.pack_items(${packId})`,
    )
  ).rows;
}

/** The register entries a pack holds: its entry lines a manager did not remove, which the database checks for sharing outside. */
export function heldEntries(c: Pick<ClosurePackContent, 'open' | 'removed'>): string[] {
  const gone = new Set(c.removed.map((r) => r.id));
  return c.open.filter((l) => l.type === 'entry' && !gone.has(l.id)).map((l) => l.id);
}

/** Picks a pack's items, as the database reads what each is. Returns the pack's new version. */
export async function setPackItems(tx: Tx, packId: string, version: number, items: readonly { type: PackItem['type']; id: string }[]): Promise<number> {
  return (await tx.execute<{ v: number }>(sql`select app.set_pack_items(${packId}, ${version}, ${JSON.stringify(items)}::jsonb) as v`)).rows[0]!.v;
}

// ---------------------------------------------------------------------------------------------
// The content (section 4.3), composed from records.

/** A file name safe in a ZIP and on every desktop, with its extension. */
function fileNameOf(i: { type: PackItem['type']; title: string; fileName: string | null; contentType: string | null }, name: string): string {
  if (i.type === 'source' || i.type === 'file' || i.type === 'task_file') return (i.fileName ?? i.title).slice(0, 200);
  return `${name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 190)}.pdf`;
}

/** The pack's items in the content: each with its identity, as the database read it when picked. */
function contentItems(rows: Awaited<ReturnType<typeof packItemRows>>): PackItem[] {
  return rows.map((r) => {
    const name = packItemName('en', { type: r.item_type, title: r.title, kind: r.kind, label: r.label });
    return {
      type: r.item_type,
      id: r.item_id,
      identity: r.identity,
      title: r.title,
      description: r.description,
      kind: r.kind,
      label: r.label,
      version: r.version_number,
      versions: r.version_count,
      lifecycle: r.lifecycle,
      datedOn: r.dated_on,
      file: fileNameOf({ type: r.item_type, title: r.title, fileName: r.file_name, contentType: r.content_type }, name.replace(/[\u2068\u2069]/g, '')),
      flagged: r.flagged,
    };
  });
}

/** Of each paper in the pack that both sides signed, whether a signed copy of it is kept in the archive. */
async function withCopies(tx: Tx, items: PackItem[]): Promise<PackItem[]> {
  const signed = items.filter((i) => i.type === 'outgoing' && i.lifecycle === 'signed').map((i) => i.id);
  if (signed.length === 0) return items;
  const held = new Set((await tx.execute<{ id: string }>(sql`select signed_copy_of as id from source_document where signed_copy_of = any(${sql.param(signed)}::uuid[])`)).rows.map((r) => r.id));
  return items.map((i) => (signed.includes(i.id) ? { ...i, copyHeld: held.has(i.id) } : i));
}

/** The milestones owed to the party, each with its due date and clause, the day it was done, and its acceptance as step 3a records it. */
async function milestonesOf(tx: Tx, projectId: string, partyId: string): Promise<ClosurePackContent['milestones']> {
  const days = await doneDays(tx, projectId);
  const rows = (
    await tx.execute<{
      id: string;
      name: string;
      deadline: string | null;
      deadline_source: string | null;
      alt_deadline: string | null;
      alt_deadline_source: string | null;
      status: 'delivered' | 'defects' | 'accepted' | 'deemed' | null;
      accepted_on: string | null;
      evidence: string | null;
      answered_by: string | null;
      recorded_by: string | null;
      deemed_on: string | null;
      deemed_label: string | null;
      delivered_on: string | null;
    }>(
      sql`select t.id, t.name, t.deadline::text, t.deadline_source, t.alt_deadline::text, t.alt_deadline_source,
                 a.status::text as status, a.accepted_on::text, a.evidence::text as evidence, ua.name as answered_by, ur.name as recorded_by,
                 a.deemed_on::text, a.deemed_fact_label as deemed_label, a.delivered_on::text
          from plan_task t left join acceptance a on a.task_id = t.id
          left join app_user ua on ua.id = a.answered_by left join app_user ur on ur.id = a.recorded_by
          where t.project_id = ${projectId} and t.owed_to_party_id = ${partyId} and t.duration = 0
          order by t.position, t.id`,
    )
  ).rows;
  const off = await daysOff(tx, projectId, rows.filter((r) => !r.alt_deadline).map((r) => ({ id: r.id, deadline: r.deadline, deadlineSource: r.deadline_source })), await projectCalendar(tx, projectId));
  return rows.map((r) => {
    let acceptance: ClosurePackContent['milestones'][number]['acceptance'];
    if (r.status === 'accepted' && r.evidence === 'in_app') acceptance = { how: 'app', on: r.accepted_on, by: r.answered_by, clause: null };
    else if (r.status === 'accepted') acceptance = { how: 'recorded', on: r.accepted_on, by: r.recorded_by, clause: null };
    else if (r.status === 'deemed') acceptance = { how: 'deemed', on: r.deemed_on ?? r.accepted_on, by: null, clause: r.deemed_label };
    else if (r.status === 'delivered' || r.status === 'defects') acceptance = { how: 'delivered', on: r.delivered_on, by: null, clause: null };
    else acceptance = { how: 'none', on: null, by: null, clause: null };
    const or = r.alt_deadline ? { dueOr: { on: r.alt_deadline, clause: r.alt_deadline_source } } : {};
    return { id: r.id, name: r.name, dueOn: r.deadline, clause: r.deadline_source, ...or, ...(off.has(r.id) ? { dueOff: off.get(r.id)! } : {}), done: days.has(r.id), doneOn: days.get(r.id) ?? null, acceptance };
  });
}

/** The payment requests sent to the party: instalment, amount, the day sent, and paid when recorded. */
async function paymentsOf(tx: Tx, projectId: string, partyId: string): Promise<ClosurePackContent['payments']> {
  const rows = (
    await tx.execute<{ id: string; sequence: number; instalment: string | null; amount: string | null; digits: number | null; currency: string | null; sent_on: string; paid_on: string | null; percentage: number | null; clause: string | null }>(
      sql`select o.id, o.sequence, (o.content->'basis'->>'percentage')::float8 as percentage,
                 (select q.clause_ref from citation c join passage q on q.id = c.passage_id
                  where c.project_id = o.project_id and c.id::text = o.content->'basis'->'instalmentCitationIds'->>0) as clause, o.trigger_fact_label as instalment, o.content->>'amountMinor' as amount, (o.content->'basis'->>'digits')::int as digits,
                 o.content->'basis'->>'currency' as currency, o.sent_on::text, case when o.outcome = 'paid' then o.outcome_on::text end as paid_on
          from outgoing o where o.project_id = ${projectId} and o.kind = 'payment_request' and o.to_party_id = ${partyId} and o.status = 'sent'
          order by o.sequence`,
    )
  ).rows;
  return rows
    .filter((r) => r.amount !== null && r.digits !== null && r.currency)
    .map((r) => ({ id: r.id, number: r.sequence, instalment: r.instalment ?? '', amountMinor: r.amount!, digits: r.digits!, currency: r.currency!, sentOn: r.sent_on, paidOn: r.paid_on, percentage: r.percentage, clause: r.clause }));
}

/**
 * What is still open between the party and us (section 4.3): commitments owed to the party or by its people
 * not done, change requests sent to it with no outcome, and contract duties of either side with a date still
 * to come. Register entries are added by a manager (`includeEntry`), never proposed.
 */
async function openOf(tx: Tx, projectId: string, partyId: string, userId: string, pinned: string | undefined, today: string): Promise<PackOpenLine[]> {
  const commitments = (
    await tx.execute<{ id: string; name: string; deadline: string | null; alt_deadline: string | null }>(
      sql`select t.id, t.name, t.deadline::text, t.alt_deadline::text from plan_task t
          where t.project_id = ${projectId} and t.status <> 'done' and t.duration > 0
            and not exists (select 1 from plan_task c where c.parent_id = t.id)
            and (t.owed_to_party_id = ${partyId}
                 or exists (select 1 from task_assignment a join person pe on pe.id = a.person_id where a.task_id = t.id and pe.party_id = ${partyId}))
          order by t.deadline nulls last, t.position, t.id`,
    )
  ).rows;
  const changes = (
    await tx.execute<{ id: string; sequence: number; title: string; sent_on: string }>(
      sql`select o.id, app.paper_number(o.kind, o.content, o.sequence) as sequence, o.title, o.sent_on::text from outgoing o
          where o.project_id = ${projectId} and o.kind = 'change_request' and o.to_party_id = ${partyId} and o.status = 'sent' and o.outcome is null
          order by o.sequence`,
    )
  ).rows;
  const lines: PackOpenLine[] = [
    ...commitments.map((c) => ({ type: 'commitment' as const, id: c.id, text: c.name, on: c.deadline, ...(c.alt_deadline ? { or: c.alt_deadline } : {}), flagged: false })),
    ...changes.map((c) => ({ type: 'change' as const, id: c.id, text: `CR-${c.sequence}: ${c.title}`, on: c.sent_on, flagged: false })),
  ];
  // Contract duties, of either side, with a date still to come: the next date of each live rule.
  const due = await loadDue(tx, projectId, userId, pinned);
  const until = `${Number(today.slice(0, 4)) + 3}${today.slice(4)}`;
  for (const rule of due.rules.filter((r) => r.kind === 'duty' && r.status === 'active')) {
    const next = occurrences(rule, due.ctx, { from: today, to: until }).find((o) => o.on !== null && o.on > today && o.mark?.status !== 'done' && o.mark?.status !== 'not_needed');
    if (next?.on) lines.push({ type: 'duty', id: rule.id, text: rule.label, on: next.on, flagged: false });
  }
  return lines;
}

/** The header's facts: the organisation, project, agreement, who prepared it and the project manager. */
async function headOf(tx: Tx, projectId: string) {
  return (
    await tx.execute<{ org: string; name: string; code: string; agreement: string | null; manager: string | null; manager_role: string | null }>(
      sql`select g.name as org, p.name, p.code,
                 (select d.title from source_document d where d.project_id = p.id and d.purpose = 'source' and d.kind = 'contract' and d.status not in ('refused', 'failed')
                  order by d.created_at limit 1) as agreement,
                 (select u.name from project_member pm join app_user u on u.id = pm.user_id where pm.project_id = p.id and pm.role = 'manager' and pm.access_ended_at is null
                  order by pm.created_at limit 1) as manager,
                 (select pe.role_title from project_member pm join person pe on pe.id = pm.person_id where pm.project_id = p.id and pm.role = 'manager' and pm.access_ended_at is null
                  order by pm.created_at limit 1) as manager_role
          from project p join organisation g on g.id = p.org_id where p.id = ${projectId}`,
    )
  ).rows[0]!;
}

/** The fingerprint of the lines Deputy reads in one language, so the page says when they changed since a letter was drafted. */
export function linesKey(content: ClosurePackContent, locale: Locale): string {
  return createHash('sha256').update(JSON.stringify(packLetterLines(locale, linesInput(content)))).digest('hex').slice(0, 32);
}

/** The pack's content as the line composer reads it: removed lines left out. */
export function linesInput(content: ClosurePackContent) {
  const gone = new Set(content.removed.map((r) => r.id));
  return { ...content, milestones: content.milestones.map((m) => ({ ...m, late: packLateBy(m) })), payments: content.payments.filter((p) => !gone.has(p.id)), open: content.open.filter((l) => !gone.has(l.id)) };
}

/** Code's own letter in each language of the pack. */
export function codeLetters(content: Pick<ClosurePackContent, 'party' | 'organisation' | 'agreement' | 'answerBy'>, language: PackLanguage): ClosurePackContent['letter'] {
  const letter = (locale: Locale): PackLetter => ({
    sentences: [{ text: codeLetter(locale, { party: content.party.name, org: content.organisation, agreement: content.agreement, answerBy: content.answerBy }), refs: [], origin: 'code', by: null }],
    kept: 0,
    dropped: 0,
    handWritten: false,
    linesKey: null,
  });
  return Object.fromEntries(languagesOf(language).map((l) => [l, letter(l)]));
}

/**
 * A kept letter, with each change request under the number it carries now: a pack approved before a change request went by its
 * own number (decision E169) called it by another, and so did Deputy's sentences on it. What a manager wrote stays as they wrote
 * it. A draft was put right the same way by migration 0179.
 */
async function underNumbersNow(tx: Tx, projectId: string, keep: ClosurePackContent): Promise<ClosurePackContent['letter']> {
  const papers = (
    await tx.execute<{ id: string; number: string }>(sql`select id, app.paper_number(kind, content, sequence)::text as number from outgoing where project_id = ${projectId} and kind = 'change_request'`)
  ).rows;
  const called = (id: string) => keep.items.find((i) => i.id === id)?.label ?? keep.open.find((l) => l.type === 'change' && l.id === id)?.text.match(/^CR-(\d+): /)?.[1];
  const now = new Map(papers.map((p) => [called(p.id), p.number]));
  const named = (text: string) => text.replace(/CR-(\d+)/g, (_, n: string) => `CR-${now.get(n) ?? n}`);
  const of = (letter: PackLetter): PackLetter => ({ ...letter, sentences: letter.sentences.map((s) => (s.origin === 'deputy' ? { ...s, text: named(s.text) } : s)) });
  return Object.fromEntries(Object.entries(keep.letter).map(([locale, letter]) => [locale, of(letter)]));
}

/**
 * Composes the pack's content from the records as they stand now (section 4.3), keeping what the managers
 * chose: the lines they removed, the entries they added and included, why a milestone was late, and a letter
 * Deputy drafted or a manager edited. Code's own letter is written again, so its date to answer by is always the pack's.
 */
export async function composeContent(
  tx: Tx,
  pack: Omit<PackRow, 'content'>,
  ctx: { userId: string; pinned: string | undefined; today: string },
  keep: ClosurePackContent | null,
): Promise<ClosurePackContent> {
  const head = await headOf(tx, pack.project_id);
  const items = await withCopies(tx, contentItems(await packItemRows(tx, pack.id)));
  // A reason stays with its milestone for as long as that is late.
  const why = new Map(keep?.milestones.map((m) => [m.id, m.lateWhy]));
  const milestones = (await milestonesOf(tx, pack.project_id, pack.party_id)).map((m) => ({ ...m, ...((packLateBy(m) ?? 0) > 0 && why.get(m.id) ? { lateWhy: why.get(m.id) } : {}) }));
  const payments = await paymentsOf(tx, pack.project_id, pack.party_id);
  const kept = keep?.open.filter((l) => l.type === 'entry') ?? [];
  const open = [...(await openOf(tx, pack.project_id, pack.party_id, ctx.userId, ctx.pinned, ctx.today)), ...kept];
  const base = {
    kind: 'closure_pack' as const,
    number: pack.number,
    organisation: head.org,
    project: { name: head.name, code: head.code },
    party: { id: pack.party_id, name: pack.party_name },
    agreement: head.agreement,
    preparedOn: keep?.preparedOn ?? pack.created_on,
    preparedBy: keep?.preparedBy ?? pack.created_by_name ?? '',
    manager: head.manager,
    managerRole: head.manager_role,
    answerBy: pack.answer_by,
    milestones,
    items,
    payments,
    open,
    removed: (keep?.removed ?? []).filter((r) => [...payments, ...open].some((l) => l.id === r.id)),
    entries: heldEntries({ open: kept, removed: keep?.removed ?? [] }),
    includedOnPurpose: (keep?.includedOnPurpose ?? []).filter((id) => items.some((i) => i.id === id && i.flagged) || kept.some((l) => l.id === id && l.flagged)),
  };
  const letter = pack.letter_from === 'code' || !keep ? codeLetters(base, pack.language) : await underNumbersNow(tx, pack.project_id, keep);
  return ClosurePackContent.parse({ ...base, letter });
}

/** Writes a draft's content, as the manager asking. Returns the document's new version. */
export async function writeContent(tx: Tx, packId: string, version: number, content: ClosurePackContent): Promise<number> {
  const rows = (
    await tx.execute<{ version: number }>(
      sql`update outgoing set content = ${JSON.stringify(content)}::jsonb, updated_at = now(), version = version + 1
          where id = ${packId} and version = ${version} and status = 'draft' returning version`,
    )
  ).rows;
  if (rows[0]) return rows[0].version;
  const exists = (await tx.execute(sql`select 1 from outgoing where id = ${packId}`)).rows.length > 0;
  throw new TRPCError(exists ? { code: 'CONFLICT', message: 'changedElsewhere' } : { code: 'NOT_FOUND', message: 'notFound' });
}

/** Composes a draft again from the records and writes it. Returns the new version. */
export async function recompose(tx: Tx, pack: PackRow, ctx: { userId: string; pinned: string | undefined; today: string }): Promise<number> {
  const content = await composeContent(tx, pack, ctx, pack.content.kind === 'closure_pack' ? pack.content : null);
  return writeContent(tx, pack.id, pack.version, content);
}
