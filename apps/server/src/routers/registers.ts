/**
 * The registers of risks, assumptions, issues, dependencies, lessons and benefits, and what every
 * register row shares (docs/spaces-and-registers.md sections 5, 6 and 8; migration 0021): each list
 * as a query over the one table of entries, an entry with its sources and links, a manager's own
 * entry confirmed when saved, confirming, correcting and setting aside a draft or a confirmed row,
 * the owner's one tap on its status, the changes proposed to confirmed rows, and the links between
 * records. Row-level security decides what each person reads; the checks here make a refusal read
 * clearly before the database refuses it anyway. Drafting by code and Deputy, gap checks, budget
 * totals and the decision and change flows are built on these by later parts of step 3b.
 */
import {
  ENTRY_STATUSES_3B,
  ENTRY_VIEWS,
  EntryInputSchema,
  EntryNoteSchema,
  isIsoDate,
  itemTitle,
  LESSON_SCOPES,
  LINK_RELATIONS,
  REGISTER_KINDS,
  REGISTER_TABLES,
  SHARINGS,
  ReasonSchema,
  TagsSchema,
  type EntryView,
  type FactLink,
  type ProposalView,
  type RegisterKind,
  type RegisterRef,
  type RegisterTable,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { citationsFor } from '../reading/shared';
import { clauseOf, currentFacts, factById, todayOf } from '../living/load';
import { addTask } from '../plan/addTask';
import { addEntry, checkedFields } from '../registers/addEntry';
import { entryView, mustReadEntry, myPerson, peopleOf, readEntries, registerRole } from '../registers/load';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const projectInput = z.object({ projectId: z.uuid() });
const rowInput = z.object({ table: z.enum(REGISTER_TABLES), id: z.uuid(), version: z.number().int() });

/** The project a row of a register table belongs to, read under the caller's row-level security. */
async function projectOfRow(tx: Tx, table: RegisterTable, id: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from ${sql.identifier(table)} where id = ${id}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row.project_id;
}

/** One end of a link: a record by its id, or a deliverable by its fact. */
interface LinkEnd {
  type: string;
  id: string | null;
  fact: FactLink | null;
}

async function insertLink(tx: Tx, orgId: string, projectId: string, from: LinkEnd, to: LinkEnd, relation: (typeof LINK_RELATIONS)[number]): Promise<string> {
  return (
    await tx.execute<{ id: string }>(
      sql`insert into record_link (id, org_id, project_id, from_type, from_id, from_fact_id, from_fact_key, from_fact_hash, from_fact_label,
            to_type, to_id, to_fact_id, to_fact_key, to_fact_hash, to_fact_label, relation, created_by)
          values (app.uuidv7(), ${orgId}, ${projectId}, ${from.type}, ${from.id}, ${from.fact?.id ?? null}, ${from.fact?.key ?? null},
            ${from.fact?.hash ?? null}, ${from.fact?.label ?? null}, ${to.type}, ${to.id}, ${to.fact?.id ?? null}, ${to.fact?.key ?? null},
            ${to.fact?.hash ?? null}, ${to.fact?.label ?? null}, ${relation}, app.user_id())
          returning id`,
    )
  ).rows[0]!.id;
}

type EntryRow = Awaited<ReturnType<typeof mustReadEntry>>;
interface Rewrite {
  version: number;
  entry: z.output<typeof EntryInputSchema>;
  fields: Record<string, unknown>;
  status: string;
  closedOn: string | null;
  tags?: string[] | undefined;
}

/** An entry as a manager leaves it, at the version they saw. One Deputy drafted is the manager's from here, without Deputy's reason. */
async function rewritten(tx: Tx, row: EntryRow, { version, entry: e, fields, status, closedOn, tags }: Rewrite): Promise<{ version: number }> {
  if (!(ENTRY_STATUSES_3B[row.kind] as readonly string[]).includes(status)) throw bad('invalid');
  const checked = checkedFields(row.kind, fields);
  const rows = (
    await tx.execute<{ version: number }>(
      sql`update register_entry
          set title = ${e.title}, description = ${e.description}, owner_person_id = ${e.ownerPersonId}, named_person_ids = ${sql.param(e.namedPersonIds)}::uuid[],
              review_on = ${e.reviewOn}, sharing = ${e.sharing}, fields = ${JSON.stringify(checked)}::jsonb, status = ${status},
              tags = coalesce(${tags ? sql`${sql.param(tags)}::text[]` : null}, tags),
              closed_on = ${closedOn}, origin = case when origin = 'deputy' then 'manager'::register_origin else origin end
          where id = ${row.id} and version = ${version} returning version`,
    )
  ).rows;
  return { version: await expectUpdated(tx, rows, 'register_entry', row.id) };
}

type Subject = Pick<ProposalView, 'now'> & { label: string; version: number; of_reader?: boolean };

/** How a proposal's row reads now, for the managers' list: its name and, but for an entry, the columns a change can be to (app.proposable_columns). Nobody is told where they themself are placed. */
async function subjectsOf(tx: Tx, proposals: { subject_table: RegisterTable; subject_id: string }[]): Promise<Map<string, Subject>> {
  const out = new Map<string, Subject>();
  const ids = (table: RegisterTable) => proposals.filter((p) => p.subject_table === table).map((p) => p.subject_id);
  const queries: Record<RegisterTable, ReturnType<typeof sql>> = {
    register_entry: sql`select id, title as label, version, null as now from register_entry where id = any(${sql.param(ids('register_entry'))}::uuid[])`,
    stakeholder: sql`select s.id, coalesce(pe.name, s.group_name) as label, s.version, app.is_me(s.person_id) as of_reader,
                       jsonb_build_object('role', s.role, 'relationship_owner_id', s.relationship_owner_id)
                         || case when app.is_me(s.person_id) then '{}' else jsonb_build_object('influence', s.influence, 'interest', s.interest) end as now
                     from stakeholder s left join person pe on pe.id = s.person_id
                     where s.id = any(${sql.param(ids('stakeholder'))}::uuid[])`,
    raci_assignment: sql`select r.id, coalesce(r.deliverable_fact_label, t.name, r.activity) || ' · ' || pe.name as label, r.version, jsonb_build_object('letter', r.letter) as now
                         from raci_assignment r join person pe on pe.id = r.person_id left join plan_task t on t.id = r.task_id
                         where r.id = any(${sql.param(ids('raci_assignment'))}::uuid[])`,
    communication_item: sql`select id, what as label, version,
                              jsonb_build_object('what', what, 'audience_party_id', audience_party_id, 'audience_group', audience_group, 'purpose', purpose, 'frequency', frequency,
                                'channel', channel, 'owner_person_id', owner_person_id, 'named_person_ids', named_person_ids, 'kind', kind, 'language', language) as now
                            from communication_item where id = any(${sql.param(ids('communication_item'))}::uuid[])`,
    quality_check: sql`select id, check_text as label, version,
                         jsonb_build_object('check_text', check_text, 'status', status, 'evidence_acceptance_id', evidence_acceptance_id, 'evidence_document_id', evidence_document_id,
                           'evidence_note', evidence_note, 'checked_on', checked_on) as now
                       from quality_check where id = any(${sql.param(ids('quality_check'))}::uuid[])`,
  };
  for (const table of REGISTER_TABLES) {
    if (ids(table).length === 0) continue;
    for (const { id, ...subject } of (await tx.execute<Subject & { id: string }>(queries[table])).rows) out.set(id, subject);
  }
  return out;
}

/** What a proposal would change, but for the columns that the reader isn't told of. */
const told = (changes: ProposalView['changes'], now: Subject['now'] | undefined) => (changes && now ? Object.fromEntries(Object.entries(changes).filter(([column]) => column in now)) : changes);

const linkEnd = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task']), id: z.uuid() }),
  z.object({ type: z.literal('deliverable'), factId: z.uuid() }),
]);

export const registersRouter = router({
  /**
   * One register or view of the entries (the risk register, the RAID log, the issue, assumption and
   * dependency logs, lessons learned, the benefits tracker): the confirmed entries the reader may
   * read and, for the managers, the drafts waiting for them. Anyone who reads no entry gets none.
   */
  entries: orgProcedure.input(projectInput.extend({ view: z.enum(Object.keys(ENTRY_VIEWS) as [EntryView, ...EntryView[]]) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      const kinds = ENTRY_VIEWS[input.view];
      if (!role) return { view: input.view, canManage: false, today: null, entries: [], drafts: [] };
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const people = await peopleOf(tx, input.projectId);
      const me = await myPerson(tx, input.projectId);
      const confirmed = await readEntries(tx, input.projectId, { kinds, state: 'confirmed' });
      const drafts = role === 'manager' ? await readEntries(tx, input.projectId, { kinds, state: 'draft' }) : [];
      return {
        view: input.view,
        canManage: role === 'manager',
        today,
        entries: confirmed.map((r) => entryView(r, people, role, me, today)),
        drafts: drafts.map((r) => entryView(r, people, role, me, today)),
      };
    }),
  ),

  /** Every draft of an entry that waits for the managers, in its own words, the newest first: what Deputy's panel lists. */
  drafts: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = await tx.execute<{ id: string; kind: RegisterKind; title: string }>(
        sql`select id, kind, title from register_entry where project_id = ${input.projectId} and state = 'draft'
            order by created_at desc, array_position(array['issue', 'dependency', 'risk', 'assumption', 'lesson', 'benefit']::register_kind[], kind), id`,
      );
      return { today: await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY), drafts: rows.rows };
    }),
  ),

  /**
   * One entry: its fields, its links that the reader may read both ends of, and for the managers its
   * contract quotes, the comment it was drafted from and the changes proposed to it. The check-in an
   * issue was drafted from comes through app.entry_checkin_source, to the managers and the person who
   * checked in alone.
   */
  entry: orgProcedure.input(z.object({ entryId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadEntry(tx, input.entryId);
      const role = await registerRole(tx, row.project_id);
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const people = await peopleOf(tx, row.project_id);
      const me = await myPerson(tx, row.project_id);
      const links = (
        await tx.execute<{ id: string; relation: string; from_type: string; from_id: string | null; from_fact_label: string | null; to_type: string; to_id: string | null; to_fact_label: string | null }>(
          sql`select id, relation, from_type, from_id, from_fact_label, to_type, to_id, to_fact_label from record_link
              where ((from_type = 'register_entry' and from_id = ${row.id}) or (to_type = 'register_entry' and to_id = ${row.id}))
                -- A message it came from is shown by conversationRecords.fromChannel, with its day.
                and from_type <> 'message' order by created_at`,
        )
      ).rows;
      const source = (
        await tx.execute<{ checkin_id: string; task_id: string; task: string; person_id: string; note: string | null; checked_on: string }>(
          sql`select s.checkin_id, s.task_id, t.name as task, s.person_id, s.note, s.checked_on::text from app.entry_checkin_source(${row.id}) s join plan_task t on t.id = s.task_id`,
        )
      ).rows[0];
      const manages = role === 'manager';
      const remark = manages ? row.refs.find((r) => r.kind === 'comment') : undefined;
      const comment = remark
        ? (
            await tx.execute<{ task_id: string; task: string; author: string | null; body: string; said_on: string }>(
              sql`select c.task_id, t.name as task, u.name as author, c.body, (c.created_at at time zone p.time_zone)::date::text as said_on
                  from task_comment c join plan_task t on t.id = c.task_id join project p on p.id = c.project_id left join app_user u on u.id = c.author_id
                  where c.id = ${remark.id}`,
            )
          ).rows[0]
        : undefined;
      return {
        entry: entryView(row, people, role, me, today),
        links: links.map((l) => {
          const outgoing = l.from_type === 'register_entry' && l.from_id === row.id;
          return outgoing
            ? { id: l.id, relation: l.relation, direction: 'to' as const, type: l.to_type, recordId: l.to_id, label: l.to_fact_label }
            : { id: l.id, relation: l.relation, direction: 'from' as const, type: l.from_type, recordId: l.from_id, label: l.from_fact_label };
        }),
        quotes: manages ? ((await citationsFor(tx, 'register_entry', [row.id])).get(row.id) ?? []) : [],
        checkin: source ? { id: source.checkin_id, taskId: source.task_id, task: source.task, person: people.get(source.person_id)?.name ?? null, note: source.note, checkedOn: source.checked_on } : null,
        comment: comment ? { taskId: comment.task_id, task: comment.task, person: comment.author, body: comment.body, saidOn: comment.said_on } : null,
        proposals: manages
          ? (
              await tx.execute<{ id: string; state: string }>(
                sql`select id, state from register_proposal where subject_table = 'register_entry' and subject_id = ${row.id} and state = 'open' order by created_at`,
              )
            ).rows.map((p) => p.id)
          : [],
      };
    }),
  ),

  /** A manager adds an entry by hand: confirmed when saved, numbered by the database, raised on the project's today. */
  create: orgProcedure
    .input(
      projectInput.extend({
        kind: z.enum(REGISTER_KINDS),
        entry: EntryInputSchema,
        fields: z.record(z.string(), z.unknown()),
        tags: TagsSchema.default([]),
        /** For a lesson, who may learn from it (docs/knowledge-and-archive.md section 13.2). */
        scope: z.enum(LESSON_SCOPES).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run((tx) => addEntry(tx, { orgId: ctx.orgId, pinned: ctx.config.ALMODEER_TODAY }, input)),
    ),

  /**
   * A manager corrects an entry, a draft or a confirmed one: every field, its status and when it
   * closed. An entry Deputy drafted becomes the manager's and loses Deputy's reason.
   */
  correct: orgProcedure
    .input(
      z.object({
        entryId: z.uuid(),
        version: z.number().int(),
        entry: EntryInputSchema,
        fields: z.record(z.string(), z.unknown()),
        status: z.string().min(1).max(40),
        closedOn: isoDate.nullable(),
        tags: TagsSchema.optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadEntry(tx, input.entryId);
        await requireManager(tx, row.project_id);
        return rewritten(tx, row, input);
      }),
    ),

  /**
   * What a manager changed of an entry, and that alone, in a table or in the panel that corrects it: what isn't named stays
   * as it is here, so two people who change two things of one entry, one after the other, both keep theirs.
   */
  change: orgProcedure
    .input(
      z
        .object({
          entryId: z.uuid(),
          version: z.number().int(),
          entry: EntryInputSchema.partial().default({}),
          fields: z.record(z.string(), z.unknown()).default({}),
          status: z.string().min(1).max(40).optional(),
          closedOn: isoDate.nullable().optional(),
          tags: TagsSchema.optional(),
        })
        .refine(({ entry, fields, status, closedOn, tags }) => Object.keys({ ...entry, ...fields }).length > 0 || [status, closedOn, tags].some((x) => x !== undefined)),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadEntry(tx, input.entryId);
        await requireManager(tx, row.project_id);
        const { title, description, owner_person_id: ownerPersonId, named_person_ids: namedPersonIds, review_on: reviewOn, sharing } = row;
        return rewritten(tx, row, {
          version: input.version,
          entry: { title, description, ownerPersonId, namedPersonIds, reviewOn, sharing, ...input.entry },
          fields: { ...row.fields, ...input.fields },
          status: input.status ?? row.status,
          closedOn: input.closedOn === undefined ? row.closed_on : input.closedOn,
          tags: input.tags,
        });
      }),
    ),

  /**
   * Who can see the entries someone chose: the team, or anyone they are shared with. Every one of them at the
   * version the manager saw, or none; nothing else about them changes.
   */
  setSharing: orgProcedure
    .input(z.object({ sharing: z.enum(SHARINGS), rows: z.array(z.object({ id: z.uuid(), version: z.number().int() })).min(1).max(200) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const projects = new Set<string>();
        for (const r of input.rows) projects.add(await projectOfRow(tx, 'register_entry', r.id));
        for (const p of projects) await requireManager(tx, p);
        const entries: { id: string; version: number }[] = [];
        for (const r of input.rows) {
          const rows = (
            await tx.execute<{ version: number }>(
              sql`update register_entry set sharing = ${input.sharing} where id = ${r.id} and version = ${r.version} and state <> 'set_aside' returning version`,
            )
          ).rows;
          entries.push({ id: r.id, version: await expectUpdated(tx, rows, 'register_entry', r.id) });
        }
        return { entries };
      }),
    ),

  /**
   * The project manager or co-manager confirms a draft of any register table, as themselves, now. A
   * lesson is confirmed with who may learn from it (docs/knowledge-and-archive.md section 13.2); one
   * confirmed without that answer stays in its project.
   */
  confirm: orgProcedure.input(rowInput.extend({ scope: z.enum(LESSON_SCOPES).optional() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await projectOfRow(tx, input.table, input.id));
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update ${sql.identifier(input.table)} set state = 'confirmed' where id = ${input.id} and version = ${input.version} and state = 'draft' returning version`,
        )
      ).rows;
      const version = await expectUpdated(tx, rows, input.table, input.id);
      if (!input.scope || input.table !== 'register_entry') return { version };
      const kind = (await tx.execute<{ kind: RegisterKind }>(sql`select kind from register_entry where id = ${input.id}`)).rows[0]?.kind;
      if (kind !== 'lesson') return { version };
      const scoped = (await tx.execute<{ v: number | null }>(sql`select app.set_lesson_scope(${input.id}, ${version}, ${input.scope}) as v`)).rows[0]?.v ?? null;
      return { version: scoped ?? version };
    }),
  ),

  /** "Confirm all", after the sheet that listed each draft: each at the version the manager saw, or none. */
  confirmAll: orgProcedure
    .input(z.object({ table: z.enum(REGISTER_TABLES), rows: z.array(z.object({ id: z.uuid(), version: z.number().int() })).min(1).max(200) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const projects = new Set<string>();
        for (const r of input.rows) projects.add(await projectOfRow(tx, input.table, r.id));
        for (const p of projects) await requireManager(tx, p);
        for (const r of input.rows) {
          const rows = (
            await tx.execute<{ version: number }>(
              sql`update ${sql.identifier(input.table)} set state = 'confirmed' where id = ${r.id} and version = ${r.version} and state = 'draft' returning version`,
            )
          ).rows;
          await expectUpdated(tx, rows, input.table, r.id);
        }
        return { confirmed: input.rows.length };
      }),
    ),

  /**
   * Sets a draft or a confirmed row aside. A confirmed row needs a reason of 1 to 500 characters; it
   * then leaves every view, sentence, figure and export, and stays in the audit trail.
   */
  setAside: orgProcedure.input(rowInput.extend({ reason: ReasonSchema.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await projectOfRow(tx, input.table, input.id));
      const state = (await tx.execute<{ state: string }>(sql`select state from ${sql.identifier(input.table)} where id = ${input.id}`)).rows[0]?.state;
      if (state === 'confirmed' && input.reason === null) throw bad('invalid');
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update ${sql.identifier(input.table)} set state = 'set_aside', set_aside_reason = ${input.reason}
              where id = ${input.id} and version = ${input.version} and state <> 'set_aside' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, input.table, input.id) };
    }),
  ),

  /** Puts a draft that was set aside back among the drafts, by whoever set it aside, within a day. */
  putBack: orgProcedure.input(z.object({ entryId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const version = (await tx.execute<{ version: number }>(sql`select app.put_back_draft(${input.entryId}) as version`)).rows[0]!.version;
      return { version };
    }),
  ),

  /**
   * The owner's one tap (app.set_entry_status): "Still likely" records a review on the project's
   * today and the next review date, "Happened" or "Closed" set the status, with an optional note.
   * Nothing else about the entry changes. Its owner who is a team member, or a manager.
   */
  setStatus: orgProcedure
    .input(
      z.object({
        entryId: z.uuid(),
        version: z.number().int(),
        status: z.string().min(1).max(40).nullable(),
        reviewed: z.boolean(),
        reviewOn: isoDate.nullable(),
        note: EntryNoteSchema.nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadEntry(tx, input.entryId);
        if (input.status !== null && !(ENTRY_STATUSES_3B[row.kind] as readonly string[]).includes(input.status)) throw bad('invalid');
        const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        const version = (
          await tx.execute<{ version: number }>(
            sql`select app.set_entry_status(${row.id}, ${input.version}, ${input.status}, ${input.reviewOn}, ${input.reviewed ? today : null}, ${input.note}, ${today}) as version`,
          )
        ).rows[0]!.version;
        return { version };
      }),
    ),

  /** The changes proposed to confirmed rows, waiting for the managers, each with its row as it reads now and whether it is out of date. */
  proposals: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (
        await tx.execute<{
          id: string; subject_table: RegisterTable; subject_id: string; read_version: number; action: 'change' | 'set_aside'; changes: Record<string, unknown> | null;
          reason: string | null; refs: RegisterRef[]; origin: 'deputy' | 'code' | 'plan'; created_at: Date;
        }>(
          sql`select id, subject_table, subject_id, read_version, action, changes, reason, refs, origin, created_at from register_proposal
              where project_id = ${input.projectId} and state = 'open' order by created_at, id`,
        )
      ).rows;
      const subjects = await subjectsOf(tx, rows);
      const all = rows.map((r): ProposalView => {
        const subject = subjects.get(r.subject_id);
        return {
          id: r.id,
          subjectTable: r.subject_table,
          subjectId: r.subject_id,
          subject: subject?.label ?? '',
          ofReader: subject?.of_reader === true,
          readVersion: r.read_version,
          outOfDate: subject?.version !== r.read_version,
          action: r.action,
          now: subject?.now ?? null,
          changes: told(r.changes, subject?.now),
          reason: subject?.of_reader ? null : r.reason,
          refs: r.refs,
          origin: r.origin,
          createdAt: new Date(r.created_at).toISOString(),
        };
      });
      // One that would only move the reader themself isn't theirs to be told of.
      return { proposals: all.filter(({ changes }) => !changes || Object.keys(changes).length > 0) };
    }),
  ),

  /**
   * Applies a proposed change (app.apply_proposal), only while its row is still at the version the
   * proposal read; otherwise the proposal turns stale and the row is left as it is. A proposal to
   * set a row aside needs the manager's reason. A change of status closes or reopens the entry on the
   * project's today, as the owner's own status does.
   */
  applyProposal: orgProcedure.input(z.object({ proposalId: z.uuid(), reason: ReasonSchema.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const proposal = (await tx.execute<{ project_id: string }>(sql`select project_id from register_proposal where id = ${input.proposalId}`)).rows[0];
      if (!proposal) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const today = await todayOf(tx, proposal.project_id, ctx.config.ALMODEER_TODAY);
      const outcome = (await tx.execute<{ outcome: 'applied' | 'stale' }>(sql`select app.apply_proposal(${input.proposalId}, ${input.reason}, ${today}::date) as outcome`)).rows[0]!.outcome;
      return { outcome };
    }),
  ),

  /** Sets a proposed change aside: it leaves every list, recorded with who and when. */
  setAsideProposal: orgProcedure.input(z.object({ proposalId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (
        await tx.execute(
          sql`update register_proposal set state = 'set_aside', decided_by = app.user_id(), decided_at = now() where id = ${input.proposalId} and state = 'open' returning id`,
        )
      ).rows;
      if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),

  /**
   * Links two records of the project, a manager's act. A deliverable is linked by its confirmed fact, whose key and fingerprint the
   * server computes. `instead`: the link that this one takes the place of, which goes as this one is made, or stays where this one is refused.
   */
  link: orgProcedure
    .input(projectInput.extend({ from: linkEnd, to: linkEnd, relation: z.enum(LINK_RELATIONS), instead: z.uuid().optional() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        if (input.instead) {
          const gone = (await tx.execute(sql`delete from record_link where id = ${input.instead} and project_id = ${input.projectId} returning id`)).rows;
          if (!gone[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        }
        const facts = input.from.type === 'deliverable' || input.to.type === 'deliverable' ? await currentFacts(tx, input.projectId) : [];
        const end = (e: z.infer<typeof linkEnd>) => {
          if (e.type !== 'deliverable') return { type: e.type, id: e.id, fact: null };
          return { type: e.type, id: null, fact: factById(facts, e.factId, ['deliverable']).link };
        };
        return { id: await insertLink(tx, ctx.orgId, input.projectId, end(input.from), end(input.to), input.relation) };
      }),
    ),

  /**
   * Makes the milestone that a deliverable is handed over with, for one that has none, and ties the two together in one step: named
   * after it, on its own day, owed to the client. Its delivery and its acceptance are then recorded there. Deleting it undoes both.
   */
  milestoneFor: orgProcedure.input(projectInput.extend({ factId: z.uuid() })).mutation(({ ctx, input: { projectId, factId } }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, projectId);
      const fact = factById(await currentFacts(tx, projectId), factId, ['deliverable']);
      // Two presses at once take turns, and the second finds the first one's.
      await tx.execute(sql`select 1 from project where id = ${projectId} for no key update`);
      const has = await tx.execute(sql`select 1 from record_link where project_id = ${projectId} and ((from_type = 'deliverable' and from_fact_key = ${fact.key} and to_type = 'plan_task')
                                                                                                   or (to_type = 'deliverable' and to_fact_key = ${fact.key} and from_type = 'plan_task')) limit 1`);
      if (has.rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      const client = (await tx.execute<{ id: string }>(sql`select id from party where project_id = ${projectId} and kind = 'client' order by created_at limit 1`)).rows[0];
      const clause = fact.date ? clauseOf(fact) : null;
      const { id, version } = await addTask(tx, ctx, {
        projectId, name: itemTitle(fact.item).trim().slice(0, 300), milestone: true, deadline: fact.date ?? undefined, deadlineSource: clause ? `Clause ${clause}`.slice(0, 80) : undefined, owedToPartyId: client?.id,
      });
      return { task: { id, version }, linkId: await insertLink(tx, ctx.orgId, projectId, { type: 'deliverable', id: null, fact: fact.link }, { type: 'plan_task', id, fact: null }, 'related') };
    }),
  ),

  /** Removes a link, a manager's act. */
  unlink: orgProcedure.input(z.object({ linkId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (await tx.execute(sql`delete from record_link where id = ${input.linkId} returning id`)).rows;
      if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),
});
