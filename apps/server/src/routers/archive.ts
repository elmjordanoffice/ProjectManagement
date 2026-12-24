/**
 * The archive (docs/knowledge-and-archive.md sections 4 to 12): Plan → Documents as one index over
 * every record of the project, read under each record's own rules (`app.archive_items`); a file's page
 * with its versions and preview links; the managers' lifecycle, tags, details and sharing; the archive
 * check; archiving and restoring; and the export. Every write is a database function that checks the
 * caller's role again, and every file is read through a five-minute link signed after a permission check.
 *
 * Files sent in the project's conversation join the index for the people who read it, listed beside the
 * archive's own (`conversationFiles`): each opens at its message, and none says who sent it
 * (docs/conversation.md section 7.2).
 */
import { createHash } from 'node:crypto';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sql, type Tx } from '@almodeer/db';
import { classifyArchiveFile } from '@almodeer/documents';
import {
  ARCHIVE_CHECKS,
  ARCHIVE_FILE_KINDS,
  FILE_LIFECYCLES_SET,
  MAX_DESCRIPTION,
  ReasonSchema,
  STAGES,
  FileTagsSchema,
  archiveCheckLines,
  archiveCheckSummary,
  filesOrder,
  gapCounts,
  projectDayOf,
  runArchiveChecks,
  type ArchiveAnswer,
  type ArchiveCheck,
  type ArchiveEvidence,
  type FileLifecycle,
  type Stage,
} from '@almodeer/domain';
import { requireManager } from '../access';
import { archiveItems, type ArchiveItemRow } from '../archive/items';
import { archivePaths, signArchiveLink } from '../archive/routes';
import { packsHolding } from '../closure/store';
import { keptFrom } from '../conversation/archive';
import { conversationPaths } from '../conversation/paths';
import { waitingCount } from '../conversationRecords/load';
import { currentFacts } from '../living/load';
import { dayOrNone, projectClock } from '../plan/clock';
import { signLink } from '../transfer/links';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const fileInput = z.object({ id: z.uuid(), version: z.number().int() });

/** What the managers' Files view puts first (section 4.2): a document not yet sent, a signed one without its copy, a file someone else added since they last looked. */
async function waitingIds(tx: Tx, projectId: string, rows: ArchiveItemRow[], userId: string): Promise<Set<string>> {
  const seen = (
    await tx.execute<{ seen_at: Date | null }>(sql`select max(seen_at) as seen_at from last_seen where project_id = ${projectId} and user_id = app.user_id()`)
  ).rows[0]?.seen_at;
  const copies = new Set(
    (await tx.execute<{ id: string }>(sql`select signed_copy_of as id from source_document where project_id = ${projectId} and signed_copy_of is not null`)).rows.map((r) => r.id),
  );
  const uploaders = new Map(
    (await tx.execute<{ id: string; by: string | null }>(sql`select id, uploaded_by as by from source_document where project_id = ${projectId} and purpose = 'archive'`)).rows.map((r) => [r.id, r.by]),
  );
  const out = new Set<string>();
  for (const r of rows) {
    if (r.item_type === 'outgoing' && (r.lifecycle === 'draft' || r.lifecycle === 'approved')) out.add(r.id);
    if (r.item_type === 'outgoing' && r.lifecycle === 'signed' && !copies.has(r.id)) out.add(r.id);
    if (r.item_type === 'file' && seen && uploaders.get(r.id) !== userId && new Date(r.created_at) > new Date(seen)) out.add(r.id);
  }
  return out;
}

/** The archive check's evidence, read under a manager's own access (section 9). */
async function evidenceOf(tx: Tx, projectId: string): Promise<ArchiveEvidence> {
  const one = async <T>(q: ReturnType<typeof sql>) => (await tx.execute<T & Record<string, unknown>>(q)).rows;
  const contracts = (await one<{ n: number }>(sql`select count(*)::int as n from source_document where project_id = ${projectId} and purpose = 'source' and kind = 'contract' and status not in ('refused', 'failed')`))[0]!.n;
  const plans = await one<{ id: string; kind: string; approved: boolean }>(
    sql`select d.id, d.kind::text as kind, exists (select 1 from plan_version v where v.document_id = d.id and v.status in ('approved', 'superseded')) as approved
        from plan_document d where d.project_id = ${projectId} and exists (select 1 from plan_version v where v.document_id = d.id) order by d.kind`,
  );
  const milestones = await one<{ id: string; name: string; accepted: boolean }>(
    sql`select t.id, t.name, exists (select 1 from acceptance a where a.task_id = t.id and a.status in ('accepted', 'deemed')) as accepted
        from plan_task t where t.project_id = ${projectId} and t.owed_to_party_id is not null and t.duration = 0 order by t.position, t.id`,
  );
  const facts = (await currentFacts(tx, projectId)).filter((f) => {
    if (f.kind !== 'payment_term') return false;
    const fields = f.item.fields as { percentage?: number | null; amount?: number | null };
    return (fields.percentage ?? null) !== null || (fields.amount ?? null) !== null;
  });
  const instalments: ArchiveEvidence['instalments'] = [];
  for (const f of facts) {
    const requested = (
      await one<{ n: number }>(
        sql`select count(*)::int as n from outgoing o where o.project_id = ${projectId} and o.kind = 'payment_request' and o.status <> 'cancelled'
              and (o.trigger_fact_key = ${f.link.key} or o.trigger_fact_id = ${f.link.id}
                   or o.acceptance_id in (select a.id from acceptance a where a.project_id = ${projectId} and (a.pay_fact_key = ${f.link.key} or a.pay_fact_id = ${f.link.id})))`,
      )
    )[0]!.n;
    instalments.push({ id: f.link.id, label: (f.item.fields as { trigger?: string }).trigger ?? f.link.label, requested: requested > 0 });
  }
  const outgoing = await one<{ id: string; kind: string; sequence: number; title: string; status: 'draft' | 'approved' | 'sent'; signed: boolean; copy: boolean }>(
    // A closure pack the party accepted in the app has the app's record as its evidence, and needs no signed copy (docs/closure-and-portfolio.md section 4.8).
    sql`select o.id, o.kind::text as kind, app.paper_number(o.kind, o.content, o.sequence) as sequence, o.title, o.status::text as status,
               o.outcome = 'signed' and not exists (select 1 from closure_pack c where c.outgoing_id = o.id and c.answer_via = 'app') as signed,
               exists (select 1 from source_document d where d.signed_copy_of = o.id) as copy
        from outgoing o where o.project_id = ${projectId} and o.status <> 'cancelled' order by o.created_at`,
  );
  const closure = (
    await one<{ n: number }>(sql`select count(*)::int as n from report r join outgoing o on o.id = r.outgoing_id where r.project_id = ${projectId} and r.kind = 'milestone_closure' and o.status = 'sent'`)
  )[0]!.n;
  const entries = await one<{ id: string; kind: string; title: string; state: string; status: string }>(
    sql`select id, kind::text as kind, title, state::text as state, status from register_entry where project_id = ${projectId} and state <> 'set_aside'`,
  );
  const proposals = await one<{ id: string }>(sql`select id from register_proposal where project_id = ${projectId} and state = 'open'`);
  const commitments = await one<{ id: string; name: string }>(
    sql`select id, name from plan_task where project_id = ${projectId} and deadline is not null and status <> 'done' order by position, id`,
  );
  const label = (o: { kind: string; sequence: number; title: string }) => (o.kind === 'change_request' ? `CR-${o.sequence}` : o.title);
  return {
    contracts,
    plans,
    milestones,
    instalments,
    outgoing: outgoing.map((o) => ({ id: o.id, label: label(o), status: o.status, signed: o.signed, signedCopy: o.copy })),
    closureReportSent: closure > 0,
    lessons: entries.filter((e) => e.kind === 'lesson').length,
    lessonDrafts: entries.filter((e) => e.kind === 'lesson' && e.state === 'draft').map((e) => ({ id: e.id, label: e.title })),
    drafts: [
      ...entries.filter((e) => e.kind !== 'lesson' && e.state === 'draft').map((e) => ({ id: e.id, label: e.title, kind: 'entry' as const })),
      ...proposals.map((p) => ({ id: p.id, label: '', kind: 'proposal' as const })),
    ],
    open: [
      ...entries.filter((e) => e.state === 'confirmed' && ['risk', 'issue', 'dependency'].includes(e.kind) && e.status === 'open').map((e) => ({ id: e.id, label: e.title, kind: 'entry' as const })),
      // A milestone its party has accepted is done, before anyone marks it in the plan (docs/architecture.md section 3.19).
      ...commitments.filter((c) => !milestones.some((m) => m.id === c.id && m.accepted)).map((c) => ({ id: c.id, label: c.name, kind: 'commitment' as const })),
    ],
  };
}

const fingerprint = (seen: string) => createHash('sha256').update(seen).digest('hex');

/** The ten checks with their answers, for the managers. */
async function checkLines(tx: Tx, projectId: string, pinned: string | undefined) {
  const results = runArchiveChecks(await evidenceOf(tx, projectId));
  const answers = (
    await tx.execute<{ check_code: ArchiveCheck; fingerprint: string; reason: string; by: string; at: Date }>(
      sql`select a.check_code, a.fingerprint, a.reason, u.name as by, a.answered_at as at from gap_check_answer a join app_user u on u.id = a.answered_by
          where a.project_id = ${projectId} and a.subject_key = 'archive' and a.check_code = any(${sql.param([...ARCHIVE_CHECKS])}::text[])`,
    )
  ).rows;
  const clock = await projectClock(tx, projectId, pinned);
  // A dismissal holds while what the check sees keeps its fingerprint.
  const byCheck: ArchiveAnswer[] = answers.map((a) => {
    const now = results.find((r) => r.check === a.check_code);
    return { check: a.check_code, seen: now && fingerprint(now.seen) === a.fingerprint ? now.seen : `answered:${a.fingerprint}`, reason: a.reason, by: a.by, on: projectDayOf(clock, a.at) };
  });
  return archiveCheckLines(results, byCheck);
}

/** One row of the index, as the Files view shows it. */
const itemOf = (r: ArchiveItemRow, waits: boolean) => ({
  type: r.item_type,
  id: r.id,
  title: r.title ?? '',
  subKind: r.sub_kind,
  label: r.label,
  stage: r.stage,
  lifecycle: r.lifecycle,
  datedOn: r.dated_on,
  addedOn: r.added_on,
  version: r.version_number,
  versions: r.version_count,
  tags: r.tags,
  addedBy: r.added_by_name,
  access: r.access,
  textState: r.text_state,
  contentType: r.content_type,
  size: r.size_bytes === null ? null : Number(r.size_bytes),
  taskId: r.task_id,
  taskName: r.task_name,
  linkedId: r.linked_id,
  hasThumbnail: r.has_thumbnail,
  description: r.description,
  fileName: r.file_name,
  waits,
});

export const archiveRouter = router({
  /**
   * The Files view (section 4.2): every item the reader may read, ordered, with what waits for a manager first; and
   * beside them, for the readers of the project's conversation, the files sent in it, each with its message as `linkedId`.
   */
  items: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const head = (
        await tx.execute<{ manages: boolean; is_pm: boolean; archived: boolean; role: string | null }>(
          sql`select app.manages_project(${input.projectId}) as manages, app.is_project_manager(${input.projectId}) as is_pm,
                     app.project_archived(${input.projectId}) as archived, app.project_role(${input.projectId}) as role`,
        )
      ).rows[0];
      if (!head) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const rows = await archiveItems(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const waits = head.manages ? await waitingIds(tx, input.projectId, rows, ctx.userId) : new Set<string>();
      const sent = (r: ArchiveItemRow) => r.item_type === 'conversation_file';
      const items = filesOrder(rows.filter((r) => !sent(r)).map((r) => itemOf(r, waits.has(r.id))));
      const parties = head.manages
        ? (await tx.execute<{ id: string; name: string; kind: string }>(sql`select id, name, kind::text as kind from party where project_id = ${input.projectId} and kind <> 'internal' order by name`)).rows
        : [];
      const orgTags = (
        await tx.execute<{ tag: string }>(sql`select distinct unnest(d.tags) as tag from source_document d where d.org_id = app.org_id() and d.project_id <> ${input.projectId} limit 200`)
      ).rows.map((r) => r.tag);
      return {
        items,
        conversationFiles: filesOrder(rows.filter(sent).map((r) => itemOf(r, false))),
        manages: head.manages,
        isProjectManager: head.is_pm,
        archived: head.archived,
        waiting: items.filter((i) => i.waits).length,
        latestOn: items.reduce<string | null>((max, i) => (!max || i.addedOn > max ? i.addedOn : max), null),
        parties,
        orgTags,
      };
    }),
  ),

  /** Short-lived links to the thumbnails the grid shows: files' first pages and pictures, and pictures on tasks and in the conversation. */
  thumbnails: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await archiveItems(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const grant = { userId: ctx.userId, orgId: ctx.orgId };
      const out: Record<string, string> = {};
      for (const r of rows) {
        if (r.access !== 'content') continue;
        if ((r.item_type === 'file' || r.item_type === 'source') && r.has_thumbnail) out[r.id] = signArchiveLink(ctx.config, archivePaths.thumbnail(r.id), grant);
        if (r.item_type === 'task_file' && /\.(png|jpe?g)$/i.test(r.file_name ?? '')) out[r.id] = signArchiveLink(ctx.config, archivePaths.attachmentThumbnail(r.id), grant);
        if (r.item_type === 'conversation_file' && r.has_thumbnail) out[r.id] = signLink(ctx.config.FILE_SIGNING_SECRET, conversationPaths.thumbnail(r.id), {}, grant);
      }
      return out;
    }),
  ),

  /** A file in the archive, or a source: what it is, its versions, and how it is previewed (section 7). */
  file: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const d = (
        await tx.execute<{
          id: string; project_id: string; purpose: 'source' | 'archive'; kind: string; file_kind: string | null; title: string; lifecycle: FileLifecycle | null;
          lifecycle_on: string | null; lifecycle_by: string | null; dated_on: string | null; added_on: string | null; stage: Stage | null; tags: string[];
          description: string | null; content_type: string | null; text_state: string | null; status: string; page_count: number | null; file_size: number | null;
          file_name: string | null; roles: string[]; parties: string[]; signed_copy_of: string | null; from_attachment_id: string | null; task_id: string | null;
          task_name: string | null; uploaded_by_name: string | null; access: 'content' | 'metadata' | 'none'; version: number; page_keys: number; has_file: boolean;
          signed_label: string | null; refusal_reason: string | null; language: 'en' | 'ar';
        }>(
          sql`select d.id, d.project_id, d.purpose, d.kind::text as kind, d.file_kind::text as file_kind, d.title, d.lifecycle, d.lifecycle_on::text as lifecycle_on,
                     (select u.name from app_user u where u.id = d.lifecycle_set_by) as lifecycle_by, d.dated_on::text as dated_on, d.added_on::text as added_on,
                     d.stage, d.tags, d.description, d.content_type, d.text_state::text as text_state, d.status::text as status, d.page_count, d.file_size, d.file_name,
                     d.shared_with_roles::text[] as roles, d.shared_with_parties::text[] as parties, d.signed_copy_of, d.from_attachment_id,
                     a.task_id, t.name as task_name, (select u.name from app_user u where u.id = d.uploaded_by) as uploaded_by_name,
                     app.document_access(d.id) as access, d.version, cardinality(d.page_keys) as page_keys, d.file_key is not null as has_file,
                     (select case when o.kind = 'change_request' then 'CR-' || app.paper_number(o.kind, o.content, o.sequence) else o.title end from outgoing o where o.id = d.signed_copy_of) as signed_label,
                     d.refusal_reason, d.language
              from source_document d left join task_attachment a on a.id = d.from_attachment_id left join plan_task t on t.id = a.task_id
              where d.id = ${input.id}`,
        )
      ).rows[0];
      if (!d || d.access === 'none') throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const chain = (
        await tx.execute<{ id: string; lifecycle: FileLifecycle | null; added_on: string | null; supersedes_id: string | null }>(
          sql`with recursive back as (select id, supersedes_id from source_document where id = ${input.id}
                                      union all select s.id, s.supersedes_id from source_document s join back b on s.id = b.supersedes_id),
                    fwd as (select id from source_document where id = ${input.id}
                            union all select s.id from source_document s join fwd f on s.supersedes_id = f.id)
              select s.id, s.lifecycle, s.added_on::text as added_on, s.supersedes_id from source_document s where s.id in (select id from back union select id from fwd)`,
        )
      ).rows;
      // In order from the first: each one's predecessor comes before it.
      const ordered: typeof chain = [];
      let next = chain.find((c) => !c.supersedes_id || !chain.some((x) => x.id === c.supersedes_id));
      while (next) {
        ordered.push(next);
        const id: string = next.id;
        next = chain.find((c) => c.supersedes_id === id);
      }
      const meta = (
        await tx.execute<{ manages: boolean; archived: boolean }>(sql`select app.manages_project(${d.project_id}) as manages, app.project_archived(${d.project_id}) as archived`)
      ).rows[0]!;
      const grant = { userId: ctx.userId, orgId: ctx.orgId };
      const content = d.access === 'content';
      const image = d.content_type === 'image/png' || d.content_type === 'image/jpeg';
      return {
        id: d.id,
        projectId: d.project_id,
        purpose: d.purpose,
        kind: d.purpose === 'archive' ? d.file_kind : d.kind,
        title: d.title,
        lifecycle: (d.lifecycle ?? 'received') as FileLifecycle,
        lifecycleOn: d.lifecycle_on ?? d.dated_on ?? d.added_on,
        lifecycleBy: d.lifecycle_by,
        datedOn: d.dated_on,
        addedOn: d.added_on,
        addedBy: d.uploaded_by_name,
        stage: d.stage,
        tags: d.tags,
        description: d.description,
        contentType: d.content_type,
        textState: d.text_state ?? (d.status === 'parsed' ? 'text' : 'none'),
        status: d.status,
        refusalReason: d.refusal_reason,
        language: d.language,
        pageCount: d.page_count,
        size: d.file_size === null ? null : Number(d.file_size),
        fileName: d.file_name,
        access: d.access,
        version: d.version,
        versions: ordered.map((v, i) => ({ id: v.id, number: i + 1, lifecycle: (v.lifecycle ?? 'received') as FileLifecycle, addedOn: v.added_on })),
        sharing: meta.manages ? { roles: d.roles, parties: d.parties } : null,
        signedCopyOf: d.signed_copy_of ? { id: d.signed_copy_of, label: d.signed_label ?? '' } : null,
        fromTask: d.task_id ? { id: d.task_id, name: d.task_name ?? '' } : null,
        /** The closure packs that hold it, for the managers; empty for anyone else. */
        packs: await packsHolding(tx, d.id),
        // The message it was sent in, for the people who read the conversation and for nobody else.
        fromConversation: await keptFrom(tx, d.id),
        manages: meta.manages,
        archived: meta.archived,
        // The preview's pictures and the download, each a link signed for five minutes.
        links: content
          ? {
              download: d.has_file ? signArchiveLink(ctx.config, archivePaths.file(d.id), grant) : null,
              view: image ? signArchiveLink(ctx.config, archivePaths.view(d.id), grant) : null,
              pages: Array.from({ length: d.page_keys }, (_, i) => signArchiveLink(ctx.config, archivePaths.page(d.id, i + 1), grant)),
            }
          : null,
        // A Word file's text preview, as the reader read it.
        passages:
          content && d.content_type?.includes('wordprocessingml')
            ? (
                await tx.execute<{ id: string; clause_ref: string | null; heading: string | null; text: string }>(
                  sql`select id, clause_ref, heading, text from passage where document_id = ${d.id} order by ordinal`,
                )
              ).rows.map((p) => ({ id: p.id, clauseRef: p.clause_ref, heading: p.heading, text: p.text }))
            : [],
      };
    }),
  ),

  /** A file's lifecycle, by a manager (section 6). */
  setLifecycle: orgProcedure.input(fileInput.extend({ lifecycle: z.enum(FILE_LIFECYCLES_SET) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({
      version: (await tx.execute<{ v: number }>(sql`select app.set_lifecycle(${input.id}, ${input.version}, ${input.lifecycle}::file_lifecycle) as v`)).rows[0]!.v,
    })),
  ),

  /** A file's tags: up to ten, each up to 40 characters, none twice (section 5.4). */
  setTags: orgProcedure.input(fileInput.extend({ tags: FileTagsSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({
      version: (await tx.execute<{ v: number }>(sql`select app.set_file_tags(${input.id}, ${input.version}, ${sql.param(input.tags)}::text[]) as v`)).rows[0]!.v,
    })),
  ),

  /** Who a file is shared with: roles and parties, none by default. */
  setSharing: orgProcedure.input(fileInput.extend({ roles: z.array(z.enum(['team', 'sponsor', 'observer'])).max(3), parties: z.array(z.uuid()).max(20) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({
      version: (
        await tx.execute<{ v: number }>(sql`select app.set_file_sharing(${input.id}, ${input.version}, ${sql.param(input.roles)}::project_role[], ${sql.param(input.parties)}::uuid[]) as v`)
      ).rows[0]!.v,
    })),
  ),

  /** A file's title, kind, date, description and stage. */
  setDetails: orgProcedure
    .input(
      fileInput.extend({
        title: z.string().trim().min(1).max(200),
        kind: z.enum(ARCHIVE_FILE_KINDS),
        datedOn: z.iso.date().nullable(),
        description: z.string().trim().max(MAX_DESCRIPTION).nullable(),
        stage: z.enum(STAGES),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => ({
        version: (
          await tx.execute<{ v: number }>(
            sql`select app.set_file_details(${input.id}, ${input.version}, ${input.title}, ${input.kind}::archive_file_kind, ${input.datedOn}::date, ${input.description}, ${input.stage}::stage) as v`,
          )
        ).rows[0]!.v,
      })),
    ),

  /**
   * What a task's file is, for the keep sheet: a scan or a picture is found by its description alone, so
   * the sheet asks for one before it is kept. Read from the bytes, as keeping it reads them; the managers only.
   */
  taskFileKind: orgProcedure.input(z.object({ attachmentId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = (await tx.execute<{ project_id: string; file_key: string }>(sql`select project_id, file_key from task_attachment where id = ${input.attachmentId}`)).rows[0];
      if (!a) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, a.project_id);
      const sniffed = await classifyArchiveFile(await ctx.files.get(a.file_key));
      return { textState: sniffed.ok ? sniffed.textState : ('none' as const) };
    }),
  ),

  /** A task's file kept in the archive: the same stored file, with a kind, lifecycle, description and sharing of its own (section 5.3). */
  keepTaskFile: orgProcedure
    .input(
      z.object({
        attachmentId: z.uuid(),
        kind: z.enum(ARCHIVE_FILE_KINDS),
        title: z.string().trim().min(1).max(200),
        lifecycle: z.enum(FILE_LIFECYCLES_SET),
        /** The day the file itself bears. Without one it is dated by the day it was added. */
        datedOn: z.iso.date().nullable().default(null),
        description: z.string().trim().max(MAX_DESCRIPTION).nullable(),
        tags: FileTagsSchema,
        roles: z.array(z.enum(['team', 'sponsor', 'observer'])).max(3),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const a = (
          await tx.execute<{ project_id: string; file_key: string; sha256: string; file_name: string; file_size: number }>(
            sql`select project_id, file_key, sha256, file_name, file_size from task_attachment where id = ${input.attachmentId}`,
          )
        ).rows[0];
        if (!a) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, a.project_id);
        // What the bytes are, never what the name says: a file named .pdf that is no PDF never reaches the PDF reader or the preview.
        const sniffed = await classifyArchiveFile(await ctx.files.get(a.file_key));
        const contentType = sniffed.ok ? sniffed.contentType : null;
        const textState = sniffed.ok ? sniffed.textState : 'none';
        if ((textState === 'image' || textState === 'scan') && !input.description) throw new TRPCError({ code: 'BAD_REQUEST', message: 'descriptionNeeded' });
        const id = (
          await tx.execute<{ id: string }>(
            sql`select app.add_archive_file(${a.project_id}, ${JSON.stringify({
              fileKey: a.file_key,
              sha256: a.sha256,
              fileName: a.file_name,
              size: a.file_size,
              contentType,
              textState,
              kind: input.kind,
              title: input.title,
              datedOn: input.datedOn,
              lifecycle: input.lifecycle,
              description: input.description,
              tags: input.tags,
              roles: input.roles,
              parties: [],
              fromAttachment: input.attachmentId,
            })}::jsonb) as id`,
          )
        ).rows[0]!.id;
        // A digital PDF or a Word file is read for search, as adding it to the archive reads it (archive/routes.ts).
        if (textState === 'text') await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'read_archive_text', ${id}, app.user_id())`);
        if (contentType === 'image/png' || contentType === 'image/jpeg' || contentType === 'application/pdf') {
          await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'make_thumbnail', ${id}, app.user_id())`);
        }
        return { id };
      }),
    ),

  /** A scanned contract refused as a source, kept in the archive instead (section 5.2). */
  keepRefusedSource: orgProcedure
    .input(fileInput.extend({ kind: z.enum(['correspondence', 'other']), description: z.string().trim().min(1).max(MAX_DESCRIPTION) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const version = (await tx.execute<{ v: number }>(sql`select app.keep_refused_source(${input.id}, ${input.version}, ${input.kind}::archive_file_kind, ${input.description}) as v`)).rows[0]!.v;
        await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'make_thumbnail', ${input.id}, app.user_id())`);
        return { version };
      }),
    ),

  /** The archive check (section 9), with the live links still open beneath it, and what was said and not recorded. */
  check: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const lines = await checkLines(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const head = (
        await tx.execute<{ phase: Stage; is_pm: boolean; archived: boolean }>(
          sql`select p.phase, app.is_project_manager(p.id) as is_pm, app.project_archived(p.id) as archived from project p where p.id = ${input.projectId}`,
        )
      ).rows[0]!;
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const links = (
        await tx.execute<{ id: string; title: string; expires_at: Date }>(
          sql`select l.id, o.title, l.expires_at
              from report_link l join outgoing o on o.id = l.report_id
              where l.project_id = ${input.projectId} and l.revoked_at is null and l.expires_at > now() order by l.expires_at`,
        )
      ).rows;
      // Closure packs (docs/closure-and-portfolio.md section 4.9): each sent with no answer, beneath the checks, as a line
      // and not an eleventh check; and the pack links still open, beside the report links.
      const packs = (
        await tx.execute<{ id: string; number: number; party: string; sent_on: string }>(
          sql`select o.id, c.number, pa.name as party, o.sent_on::text from closure_pack c join outgoing o on o.id = c.outgoing_id join party pa on pa.id = c.party_id
              where c.project_id = ${input.projectId} and o.status = 'sent' and o.outcome is null order by o.sent_on, c.number`,
        )
      ).rows;
      const packLinks = (
        await tx.execute<{ id: string; number: number; party: string; expires_at: Date }>(
          sql`select l.id, c.number, pa.name as party, l.expires_at
              from closure_pack_link l join closure_pack c on c.outgoing_id = l.pack_id join party pa on pa.id = c.party_id
              where l.project_id = ${input.projectId} and l.revoked_at is null and l.expires_at > now() order by l.expires_at`,
        )
      ).rows;
      const guests = (
        await tx.execute<{ name: string; party: string | null }>(
          sql`select u.name, pa.name as party from project_member pm join app_user u on u.id = pm.user_id left join party pa on pa.id = pm.party_id
              join membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
              where pm.project_id = ${input.projectId} and pm.access_ended_at is null and (pm.role in ('client_rep', 'vendor_rep') or m.role = 'guest')
              order by pa.name, u.name`,
        )
      ).rows;
      // Archiving withdraws them, as it ends the guests' access (migration 0186).
      const invitations = (
        await tx.execute<{ n: number }>(sql`select count(*)::int as n from invitation where project_id = ${input.projectId} and accepted_at is null and revoked_at is null and expires_at > now()`)
      ).rows[0]!.n;
      // What was said in the conversation and is not recorded yet, beneath the checks too: nought for a manager who does not read it.
      const thingsSaid = await waitingCount(tx, input.projectId);
      return {
        lines: lines.map((l) => ({ check: l.check, state: l.state, items: l.items, answer: l.answer ? { reason: l.answer.reason, by: l.answer.by, on: l.answer.on } : null })),
        summary: archiveCheckSummary(lines),
        stage: head.phase,
        canArchive: head.is_pm && head.phase === 'closing' && !head.archived,
        archived: head.archived,
        links: links.map((l) => ({ id: l.id, title: l.title, expiresOn: projectDayOf(clock, l.expires_at) })),
        thingsSaid,
        packs: packs.map((p) => ({ id: p.id, number: p.number, party: p.party, sentOn: p.sent_on })),
        packLinks: packLinks.map((l) => ({ id: l.id, number: l.number, party: l.party, expiresOn: projectDayOf(clock, l.expires_at) })),
        guests,
        invitations,
      };
    }),
  ),

  /** A gap answered with a reason, kept, and back when what the check sees changes. */
  dismissCheck: orgProcedure.input(projectInput.extend({ check: z.enum(ARCHIVE_CHECKS), reason: ReasonSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const line = (await checkLines(tx, input.projectId, ctx.config.ALMODEER_TODAY)).find((l) => l.check === input.check);
      if (!line || line.items.length === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noLongerValid' });
      await tx.execute(sql`insert into gap_check_answer (id, org_id, project_id, check_code, subject_key, fingerprint, reason, answered_by)
                           values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.check}, 'archive', ${fingerprint(line.seen)}, ${input.reason}, app.user_id())
                           on conflict (project_id, check_code, subject_key) do update
                             set fingerprint = excluded.fingerprint, reason = excluded.reason, answered_by = excluded.answered_by, answered_at = now()`);
      return { ok: true };
    }),
  ),

  /** Stops every live link of the project's reports (section 9), and of its closure packs. */
  stopLinks: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const ids = (await tx.execute<{ id: string }>(sql`select id from report_link where project_id = ${input.projectId} and revoked_at is null and expires_at > now()`)).rows;
      for (const l of ids) await tx.execute(sql`select app.revoke_report_link(${l.id})`);
      const packs = (await tx.execute<{ id: string }>(sql`select id from closure_pack_link where project_id = ${input.projectId} and revoked_at is null and expires_at > now()`)).rows;
      for (const l of packs) await tx.execute(sql`select app.revoke_pack_link(${l.id})`);
      return { stopped: ids.length + packs.length };
    }),
  ),

  /** The project manager archives the project, from Closing; the gaps' counts are worked out again here and kept with the reason (section 10.1). */
  archive: orgProcedure.input(projectInput.extend({ note: z.string().trim().max(500).nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const gaps = gapCounts(await checkLines(tx, input.projectId, ctx.config.ALMODEER_TODAY));
      const event = (await tx.execute<{ id: string }>(sql`select app.archive_project(${input.projectId}, ${input.note || null}, ${JSON.stringify(gaps)}::jsonb) as id`)).rows[0]!.id;
      return { event, gaps };
    }),
  ),

  /** The restore sheet: the guests whose access ended at archiving, and for an owner or admin the people who may manage it. */
  restoreSheet: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const guests = (await tx.execute<{ user_id: string; name: string; party_name: string | null }>(sql`select user_id, name, party_name from app.archived_guests(${input.projectId})`)).rows;
      const head = (await tx.execute<{ is_pm: boolean; org_role: string }>(sql`select app.is_project_manager(${input.projectId}) as is_pm, app.org_role()::text as org_role`)).rows[0]!;
      const managers =
        !head.is_pm && (head.org_role === 'owner' || head.org_role === 'admin')
          ? (
              await tx.execute<{ user_id: string; name: string; role: string }>(
                sql`select pm.user_id, u.name, pm.role::text as role from project_member pm join app_user u on u.id = pm.user_id
                    join membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
                    where pm.project_id = ${input.projectId} and pm.access_ended_at is null and m.role <> 'guest' and pm.role not in ('client_rep', 'vendor_rep')
                    order by pm.role = 'manager' desc, u.name`,
              )
            ).rows
          : [];
      return { guests: guests.map((g) => ({ userId: g.user_id, name: g.name, party: g.party_name })), namesManager: managers.length > 0, managers: managers.map((m) => ({ userId: m.user_id, name: m.name, role: m.role })) };
    }),
  ),

  restore: orgProcedure.input(projectInput.extend({ note: ReasonSchema, guests: z.array(z.uuid()).max(50), managerId: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({
      event: (
        await tx.execute<{ id: string }>(sql`select app.restore_project(${input.projectId}, ${input.note}, ${sql.param(input.guests)}::uuid[], ${input.managerId}::uuid) as id`)
      ).rows[0]!.id,
    })),
  ),

  /** The project's archiving history, for our side. */
  history: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) =>
      (
        await tx.execute<{ event: string; on_day: string; by: string; note: string | null; gaps: Record<string, number>; guests: number; delete_after: string | null }>(
          sql`select e.event::text as event, e.on_day::text as on_day, u.name as by, e.note, e.gaps, cardinality(e.guests) as guests, e.delete_after::text as delete_after
              from project_archive_event e join app_user u on u.id = e.by_user where e.project_id = ${input.projectId} order by e.at, e.id`,
        )
      ).rows.map((r) => ({ event: r.event as 'archived' | 'restored' | 'deletion_requested' | 'deletion_cancelled', on: r.on_day, by: r.by, note: r.note, gaps: Object.values(r.gaps).reduce((a, b) => a + b, 0), guests: r.guests, deleteAfter: r.delete_after })),
    ),
  ),

  /** Asks for the archive's export (section 12); the managers only. */
  requestExport: orgProcedure.input(projectInput.extend({ language: z.enum(['en', 'ar', 'both']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({ id: (await tx.execute<{ id: string }>(sql`select app.request_archive_export(${input.projectId}, ${input.language}::archive_export_language) as id`)).rows[0]!.id })),
  ),

  /** The exports this person asked for, with a download link for each that is ready and kept. */
  exports: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${input.projectId}) as ok`)).rows[0]?.ok;
      if (!manages) return { allowed: false, exports: [] };
      const rows = (
        await tx.execute<{ id: string; language: 'en' | 'ar' | 'both'; state: string; item_count: number | null; made_at: Date | null; expires_at: Date | null; expired: boolean; error: string | null }>(
          sql`select x.id, x.language::text as language, x.state::text as state, x.item_count, x.error, x.made_at, x.expires_at, coalesce(x.expires_at <= now(), false) as expired
              from archive_export x where x.project_id = ${input.projectId} order by x.created_at desc limit 10`,
        )
      ).rows;
      const grant = { userId: ctx.userId, orgId: ctx.orgId };
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return {
        allowed: true,
        exports: rows.map((r) => ({
          id: r.id,
          language: r.language,
          state: (r.state === 'ready' && r.expired ? 'expired' : r.state) as 'queued' | 'ready' | 'failed' | 'expired',
          items: r.item_count,
          // Refused for its size (archive/export.ts MAX_EXPORT_BYTES), which the list says as it is.
          tooLarge: r.state === 'failed' && r.error === 'tooLarge',
          madeOn: dayOrNone(clock, r.made_at),
          until: dayOrNone(clock, r.expires_at),
          download: r.state === 'ready' && !r.expired ? signArchiveLink(ctx.config, archivePaths.export(r.id), grant) : null,
        })),
      };
    }),
  ),
});
