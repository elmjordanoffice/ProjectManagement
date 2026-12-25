/**
 * The Library (docs/knowledge-and-archive.md section 15; migration 0088): guides, terms, contacts,
 * client questions and template files, which every member of the organisation reads and adds and no
 * guest ever reads. An item's keeper and the organisation's owners and admins change it, hand it on,
 * mark it still right and retire it. A link shows its target only to those who read the target under
 * its own rules, and "You are not on this project" to everyone else. Every write runs as the person
 * under row-level security, so a link is checked against what its writer reads. Nothing here is
 * drafted by Deputy.
 */
import {
  addYear,
  checkKnowledge,
  defaultReviewOn,
  dueForCheck,
  editsKnowledge,
  firstParagraph,
  KNOWLEDGE_KINDS,
  KnowledgeInputSchema,
  REVIEWED_KINDS,
  type KnowledgeKind,
  type KnowledgeStatus,
  type KnowledgeTarget,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated } from '../access';
import { orgProcedure, router } from '../trpc';
import { clockIn, dayOrNone } from '../plan/clock';
import { todayIn } from '../plan/snapshot';
import { signLink } from '../transfer/links';
import { requireMember } from './lessons';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });

/** Where a template file is downloaded from, with a link signed for one member (knowledge.fileLink). */
export const knowledgeFilePath = (itemId: string) => `/api/knowledge/${itemId}/file`;

type ItemRow = {
  id: string;
  kind: KnowledgeKind;
  title: string;
  body: string;
  fields: Record<string, unknown>;
  tags: string[];
  keeper_id: string;
  keeper_name: string;
  keeper_left: boolean;
  review_on: string | null;
  last_checked_on: string | null;
  status: KnowledgeStatus;
  updated_at: Date;
  version: number;
  check_asked_by: string | null;
  check_asked_by_name: string | null;
  check_asked_at: string | null;
};

const ITEM_COLUMNS = sql`k.id, k.kind, k.title, k.body, k.fields, k.tags, k.keeper_id, u.name as keeper_name,
  not exists (select 1 from membership m where m.org_id = k.org_id and m.user_id = k.keeper_id and m.role <> 'guest') as keeper_left, k.review_on::text, k.last_checked_on::text,
  k.status, k.updated_at, k.version, k.check_asked_by, (select a.name from app_user a where a.id = k.check_asked_by) as check_asked_by_name, k.check_asked_at::text`;

/** What an item answers first with: a guide's first paragraph, a term's meaning, what to ask a contact about, a client question's answer, a template file's description. */
function answerFirst(r: ItemRow): string {
  switch (r.kind) {
    case 'guide':
      return firstParagraph(r.body);
    case 'contact':
      return String(r.fields.askAbout ?? '');
    default:
      return r.body;
  }
}

/** Who asked the keeper to check an item, and on which day of the Library's calendar, while the ask stands. */
function asked(r: ItemRow, pinned: string | undefined, me: string) {
  return r.check_asked_by ? { by: r.check_asked_by_name ?? '', byMe: r.check_asked_by === me, on: dayOrNone(clockIn('UTC', pinned), r.check_asked_at)! } : null;
}

function itemView(r: ItemRow, today: string, pinned: string | undefined, me: { userId: string; orgRole: string }) {
  const { fileKey: _key, sha256: _sha, ...fields } = r.fields;
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    answer: answerFirst(r),
    fields: r.kind === 'template_file' ? fields : r.fields,
    tags: r.tags,
    keeper: { id: r.keeper_id, name: r.keeper_name },
    /** They are no member any more: it can still be changed by an owner or admin, who hands it on, and nobody can be asked about it. */
    keeperLeft: r.keeper_left,
    reviewOn: r.review_on,
    lastCheckedOn: r.last_checked_on,
    status: r.status,
    due: dueForCheck({ kind: r.kind, reviewOn: r.review_on, status: r.status }, today),
    /** Asked of its keeper, "Is it still right?" (docs/ui/pages/paper.md), until they answer. */
    asked: asked(r, pinned, me.userId),
    canEdit: editsKnowledge({ keeperId: r.keeper_id }, me),
    version: r.version,
  };
}

async function readItem(tx: Tx, id: string): Promise<ItemRow> {
  const row = (await tx.execute<ItemRow>(sql`select ${ITEM_COLUMNS} from knowledge_item k join app_user u on u.id = k.keeper_id where k.id = ${id}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** The label of a link's target, read as the caller: only for someone who reads it. */
async function targetLabel(tx: Tx, type: KnowledgeTarget, id: string): Promise<string | null> {
  const q = {
    register_entry: sql`select title as label from register_entry where id = ${id}`,
    decision: sql`select question as label from decision where id = ${id}`,
    change_request: sql`select 'CR-' || number || ' ' || left(request, 160) as label from change_request where id = ${id}`,
    plan_task: sql`select name as label from plan_task where id = ${id}`,
    source_document: sql`select title as label from source_document where id = ${id}`,
    passage: sql`select coalesce(p.clause_ref || ' · ', '') || d.title as label from passage p join source_document d on d.id = p.document_id where p.id = ${id}`,
    outgoing: sql`select title as label from outgoing where id = ${id}`,
  }[type];
  return (await tx.execute<{ label: string }>(q)).rows[0]?.label ?? null;
}

/** The item, for someone who may change it: its keeper, or an owner or admin. */
async function mustEdit(tx: Tx, id: string, me: { userId: string; orgRole: string }): Promise<ItemRow> {
  const row = await readItem(tx, id);
  if (!editsKnowledge({ keeperId: row.keeper_id }, me)) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  return row;
}

/**
 * A template file the person uploaded: a key of this organisation's, named by its fingerprint, that this
 * person's own upload recorded (knowledge/routes.ts), or the one the item already keeps. A key and a
 * SHA-256 known some other way (the archive export's index lists them) open nothing.
 */
async function checkFileKey(tx: Tx, orgId: string, fields: Record<string, unknown>, current: Record<string, unknown> | null): Promise<void> {
  const key = String(fields.fileKey ?? '');
  const sha = String(fields.sha256 ?? '');
  if (!key.startsWith(`${orgId}/`) || !key.endsWith(`/${sha}`)) throw bad('invalid');
  if (current && current.fileKey === key) return;
  const mine = (await tx.execute<{ ok: boolean }>(sql`select exists (select 1 from knowledge_upload where file_key = ${key} and uploaded_by = app.user_id()) as ok`)).rows[0]?.ok;
  if (!mine) throw bad('invalid');
}

export const knowledgeRouter = router({
  /**
   * Knowledge → Library (section 3.2): each kind's published items, with what each answers first, its
   * keeper and whether it is due for a check, and the counts the answer reads.
   */
  library: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
      const rows = (
        await tx.execute<ItemRow>(
          sql`select ${ITEM_COLUMNS} from knowledge_item k join app_user u on u.id = k.keeper_id
              where k.status = 'published' order by k.kind, lower(k.title), k.id`,
        )
      ).rows;
      const items = rows.map((r) => itemView(r, today, ctx.config.ALMODEER_TODAY, { userId: ctx.userId, orgRole: ctx.orgRole }));
      const counts = Object.fromEntries(KNOWLEDGE_KINDS.map((k) => [k, items.filter((i) => i.kind === k).length])) as Record<KnowledgeKind, number>;
      return { today, counts: { ...counts, due: items.filter((i) => i.due).length }, items };
    }),
  ),

  /** One item, with its links: each target's label for someone who reads it, and only that it exists for anyone else. */
  item: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
      const row = await readItem(tx, input.id);
      const links = (
        await tx.execute<{ id: string; target_type: KnowledgeTarget; target_id: string; target_project_id: string; reads: boolean }>(
          sql`select l.id, l.target_type, l.target_id, l.target_project_id, app.reads_knowledge_target(l.target_type, l.target_id) as reads
              from knowledge_link l where l.item_id = ${input.id} and app.knowledge_target_project(l.target_type, l.target_id) is not null
              order by l.created_at, l.id`,
        )
      ).rows;
      const out = [];
      for (const l of links) {
        const label = l.reads ? await targetLabel(tx, l.target_type, l.target_id) : null;
        const project = l.reads ? (await tx.execute<{ name: string }>(sql`select name from project where id = ${l.target_project_id}`)).rows[0]?.name ?? null : null;
        out.push({ id: l.id, type: l.target_type, targetId: l.reads ? l.target_id : null, projectId: l.reads ? l.target_project_id : null, project, label, reads: l.reads && label !== null });
      }
      return { item: itemView(row, today, ctx.config.ALMODEER_TODAY, { userId: ctx.userId, orgRole: ctx.orgRole }), links: out };
    }),
  ),

  /** What others asked this person to check, as the keeper, the longest asked first: their line on Today. */
  askedOfMe: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      if (ctx.orgRole === 'guest') return [];
      const rows = (
        await tx.execute<ItemRow>(
          sql`select ${ITEM_COLUMNS} from knowledge_item k join app_user u on u.id = k.keeper_id
              where k.keeper_id = app.user_id() and k.check_asked_at is not null and k.status = 'published' order by k.check_asked_at, k.id`,
        )
      ).rows;
      // A term is called by its own name in the reader's language, so both of its names go with it.
      return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, fields: r.kind === 'term' ? r.fields : null, version: r.version, asked: asked(r, ctx.config.ALMODEER_TODAY, ctx.userId)! }));
    }),
  ),

  /** "Ask Hana to check it": any member asks an item's keeper to look at it, unless the keeper has left; `on: false` takes the ask back. */
  askKeeper: orgProcedure.input(z.object({ id: z.uuid(), on: z.boolean() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      await tx.execute(sql`select app.ask_keeper(${input.id}, ${input.on})`);
      return { asked: asked(await readItem(tx, input.id), ctx.config.ALMODEER_TODAY, ctx.userId) };
    }),
  ),

  /** The files a person may link an item to: the documents whose text they read, in their projects, newest first, and how many there are. */
  linkable: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const rows = (
        await tx.execute<{ id: string; title: string; project: string; total: number }>(
          sql`select d.id, d.title, p.name as project, (count(*) over ())::int as total from source_document d join project p on p.id = d.project_id
              where app.document_access(d.id) = 'content' order by d.created_at desc, d.id limit 100`,
        )
      ).rows;
      return { files: rows.map(({ total: _total, ...file }) => file), count: rows[0]?.total ?? 0 };
    }),
  ),

  /** The members an item can be handed on to: the organisation's members, never a guest. */
  keepers: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      return (
        await tx.execute<{ id: string; name: string }>(
          sql`select u.id, u.name from membership m join app_user u on u.id = m.user_id where m.org_id = app.org_id() and m.role <> 'guest' order by lower(u.name), u.id`,
        )
      ).rows;
    }),
  ),

  /**
   * Adds an item, kept by its author, or changes one at the version read. Of its links, those the writer
   * reads are replaced by those given, each added only if its writer reads its target; the others stay.
   * A review date left out takes a year.
   */
  save: orgProcedure.input(z.object({ id: z.uuid().nullable(), version: z.number().int().nullable(), item: KnowledgeInputSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
      const i = input.item;
      const current =
        i.kind === 'template_file' && input.id !== null
          ? ((await tx.execute<{ fields: Record<string, unknown> }>(sql`select fields from knowledge_item where id = ${input.id} and kind = 'template_file'`)).rows[0]?.fields ?? null)
          : null;
      // Nobody is told where a template's file is kept, so whoever changes only its words names none: it keeps the one it has.
      const checked = checkKnowledge(i.kind, i.body, current && !('fileKey' in i.fields) ? current : i.fields);
      if (!checked) throw bad('invalid');
      if (i.kind === 'template_file') {
        // The file the item keeps now passes as it is; any other key must be one the saver uploaded.
        await checkFileKey(tx, ctx.orgId, checked.fields as Record<string, unknown>, current);
      }
      const reviewOn = i.reviewOn ?? defaultReviewOn(i.kind, today);
      if (reviewOn !== null && i.kind !== 'guide' && i.kind !== 'contact' && i.kind !== 'client_question') throw bad('invalid');
      let id: string;
      let version: number;
      if (input.id === null) {
        const row = (
          await tx.execute<{ id: string; version: number }>(
            sql`insert into knowledge_item (id, org_id, kind, title, body, fields, tags, keeper_id, review_on, created_by, updated_by)
                values (app.uuidv7(), app.org_id(), ${i.kind}, ${i.title}, ${checked.body}, ${JSON.stringify(checked.fields)}::jsonb, ${sql.param(i.tags)}::text[],
                        app.user_id(), ${reviewOn}::date, app.user_id(), app.user_id())
                returning id, version`,
          )
        ).rows[0]!;
        ({ id, version } = row);
      } else {
        const current = await mustEdit(tx, input.id, ctx);
        if (current.kind !== i.kind) throw bad('invalid');
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update knowledge_item set title = ${i.title}, body = ${checked.body}, fields = ${JSON.stringify(checked.fields)}::jsonb, tags = ${sql.param(i.tags)}::text[],
                  review_on = ${reviewOn}::date, updated_by = app.user_id()
                where id = ${input.id} and version = ${input.version ?? -1} and status = 'published' returning version`,
          )
        ).rows;
        version = await expectUpdated(tx, rows, 'knowledge_item', input.id);
        id = input.id;
        // Links the writer does not read are kept as they were: only the writer's own reading of a target decides it.
        await tx.execute(
          sql`delete from knowledge_link where item_id = ${id} and app.reads_knowledge_target(target_type, target_id)
                and not (target_id = any(${sql.param(i.links.map((l) => l.id))}::uuid[]))`,
        );
      }
      for (const l of i.links) {
        const reads = (await tx.execute<{ r: boolean }>(sql`select app.reads_knowledge_target(${l.type}, ${l.id}) as r`)).rows[0]?.r ?? false;
        if (!reads) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        await tx.execute(
          sql`insert into knowledge_link (id, org_id, item_id, target_type, target_id, target_project_id, created_by)
              values (app.uuidv7(), app.org_id(), ${id}, ${l.type}, ${l.id}, app.knowledge_target_project(${l.type}, ${l.id}), app.user_id())
              on conflict (item_id, target_type, target_id) do nothing`,
        );
      }
      return { id, version };
    }),
  ),

  /** "Still right": the review date moves on a year from today, where the kind keeps one, and an ask to check it is answered. */
  stillRight: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const item = await mustEdit(tx, input.id, ctx);
      if (!REVIEWED_KINDS.includes(item.kind)) {
        const same = item.version === input.version;
        if (same) await tx.execute(sql`select app.ask_keeper(${item.id}, false)`);
        return { version: await expectUpdated(tx, same ? [{ version: item.version }] : [], 'knowledge_item', item.id) };
      }
      const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update knowledge_item set review_on = ${addYear(today)}::date, last_checked_on = ${today}::date, updated_by = app.user_id()
              where id = ${input.id} and version = ${input.version} and status = 'published' and kind in ('guide', 'contact', 'client_question') returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'knowledge_item', input.id) };
    }),
  ),

  /** Hands an item on to another member, who keeps it true from then on. */
  handOn: orgProcedure.input(rowInput.extend({ keeperId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      await mustEdit(tx, input.id, ctx);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update knowledge_item set keeper_id = ${input.keeperId}, updated_by = app.user_id() where id = ${input.id} and version = ${input.version} and status = 'published' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'knowledge_item', input.id) };
    }),
  ),

  /** Retires an item: it leaves the Library for everyone, and is kept. */
  retire: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      await mustEdit(tx, input.id, ctx);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update knowledge_item set status = 'retired', updated_by = app.user_id() where id = ${input.id} and version = ${input.version} and status = 'published' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'knowledge_item', input.id) };
    }),
  ),

  /** A five-minute link to a template file, for a member who reads the item. */
  fileLink: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const row = await readItem(tx, input.id);
      if (row.kind !== 'template_file') throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { url: signLink(ctx.config.FILE_SIGNING_SECRET, knowledgeFilePath(row.id), {}, { userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),
});
