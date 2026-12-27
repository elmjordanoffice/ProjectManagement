/**
 * Not heard yet (docs/foresight.md section 8; decisions E100 to E103): for the project's manager and
 * co-manager only, the records we expected word on by now, and their answers. Every route runs as the
 * person asking; anyone else is refused. Lines name records, never people: no response carries a
 * person's id or name, or a count by person, but a message its sender's own name, which stands under it.
 */
import { sql, type Tx } from '@almodeer/db';
import { wordRequest, type Locale } from '@almodeer/i18n';
import { canBeAsked, notHeardGroup, notHeardMessageRecords } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { requireManager, requireProjectManager } from '../access';
import { loadNotHeard } from '../foresight/notHeard';
import type { WordRequestContent } from '../foresight/wordRequestExport';
import { myPerson } from '../commitments/load';
import { askForDate, standingAsks } from '../foresight/askForDate';

const projectInput = z.object({ projectId: z.uuid() });
const messageInput = z.object({ id: z.uuid(), version: z.number().int() });
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const keyInput = projectInput.extend({ key: z.string().regex(/^(commitment|party|review|reply|dependency|duty|risk):[0-9a-f-]{36}(:\d{4}-\d{2}-\d{2})?$/) });

const answerInput = keyInput.extend({ note: z.string().trim().max(500).optional(), replaces: z.array(z.uuid()).min(1).max(100).optional() });

export const notHeardRouter = router({
  /** The lines, the soonest needed first, a party's own beneath it; which party is the client; and what others owe us next. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadNotHeard(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      return { today: data.today, lines: data.result.lines, clientId: data.clientId, next: data.next };
    }),
  ),

  /** The last day anything was recorded from each party outside our own organisation: null where nothing ever was. */
  lastWords: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadNotHeard(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      return { today: data.today, parties: [...data.lastWords].map(([id, on]) => ({ id, on })) };
    }),
  ),

  /**
   * "We heard", with how, the day it came and what was said, or "Not needed", with the reason where one is given. A party's
   * line stands for everything beneath it, so one answer settles them all: each keeps its own, with its own date. One that says
   * more than an answer just given takes its place (`replaces`). Gives the answers' ids, for taking them back.
   */
  answer: orgProcedure
    .input(
      z.discriminatedUnion('answer', [
        answerInput.extend({ answer: z.literal('heard'), how: z.enum(['phone', 'message', 'meeting']), on: isoDate.optional() }),
        answerInput.extend({ answer: z.literal('not_needed') }),
      ]),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        if (input.replaces) await tx.execute(sql`select app.take_back_not_heard(${sql.param(input.replaces)}::uuid[])`);
        const data = await loadNotHeard(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
        const lines = notHeardGroup(data.result, input.key);
        if (lines.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const how = input.answer === 'heard' ? input.how : null;
        const on = input.answer === 'heard' ? (input.on ?? null) : null;
        const answerIds: string[] = [];
        for (const l of lines) {
          const kept = await tx.execute<{ id: string }>(
            sql`select app.answer_not_heard(${input.projectId}, ${l.key}, ${input.answer}, ${input.note ?? null}, ${input.answer === 'not_needed' ? l.neededOn : null}::date, ${how}, ${on}::date) as id`,
          );
          answerIds.push(kept.rows[0]!.id);
        }
        return { answerIds };
      }),
    ),

  /**
   * Takes back answers and asks of the reader's own, on the day they were given: as if they never were. Of several, one that
   * is already gone is passed over, those that something stands on by then stay as they are, and it is refused when none goes.
   */
  takeBack: orgProcedure.input(projectInput.extend({ answerIds: z.array(z.uuid()).min(1).max(100) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (await tx.execute<{ id: string }>(sql`select app.take_back_not_heard(${sql.param(input.answerIds)}::uuid[]) as id`)).rows;
      return { takenBack: rows.map((r) => r.id) };
    }),
  ),

  /**
   * "Ask for word": a note to the owners on our side, or, for another party, a draft message naming
   * the records and their dates in the contract's language, which reaches no one until the project
   * manager approves it and marks it sent. Gives the ask's id, and the draft's when one was prepared.
   */
  askForWord: orgProcedure.input(keyInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadNotHeard(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const line = data.result.lines.find((l) => l.key === input.key);
      if (!line || !line.ask) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (line.ask === 'owner') {
        const people = (data.owners.get(line.recordId) ?? []).filter((o) => canBeAsked({ ours: o.ourSide, account: o.hasAccount }) && o.personId !== data.readerPersonId).map((o) => o.personId);
        const asked = await tx.execute<{ id: string }>(sql`select app.ask_for_word(${input.projectId}, ${input.key}, ${sql.param(people)}::uuid[], null, null, null, null) as id`);
        return { outgoingId: null, answerId: asked.rows[0]!.id };
      }
      const party = line.party;
      if (!party) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const language = ((await tx.execute<{ language: Locale }>(
        sql`select language from source_document where project_id = ${input.projectId} and kind = 'contract' and language in ('en', 'ar') order by created_at, id limit 1`,
      )).rows[0]?.language ?? 'en') as Locale;
      const records = notHeardMessageRecords(data.result, input.key).map((l) => ({ kind: l.kind, id: l.recordId, name: l.name, on: l.neededOn, lastWordOn: l.lastWordOn, clause: l.clause }));
      const project = (await tx.execute<{ name: string }>(sql`select name from project where id = ${input.projectId}`)).rows[0]!.name;
      const content = { project, party, records };
      const title = wordRequest(language, content, null).subject.slice(0, 300);
      const answer = (
        await tx.execute<{ id: string }>(
          sql`select app.ask_for_word(${input.projectId}, ${input.key}, null, ${party.id}, ${title}, ${language}::locale, ${JSON.stringify(content)}::jsonb) as id`,
        )
      ).rows[0]!.id;
      const id = (await tx.execute<{ id: string }>(sql`select outgoing_id as id from not_heard_answer where id = ${answer}`)).rows[0]?.id;
      return { outgoingId: id ?? null, answerId: answer };
    }),
  ),

  /** The late work the managers have asked about, while each ask stands, with the day it was asked and what `takeBack` needs. */
  askedForDate: orgProcedure.input(projectInput).query(({ ctx, input }) => ctx.run((tx) => standingAsks(tx, input.projectId, ctx.config.ALMODEER_TODAY))),

  /**
   * "Ask for a date": asks the owners of late work that can move for the day it will land, whether or
   * not something was heard from them. Gives back the work whose owners the app cannot reach, for the
   * manager to ask; `inPerson` then keeps that they were asked.
   */
  askForDate: orgProcedure
    .input(projectInput.extend({ taskIds: z.array(z.uuid()).min(1).max(50), inPerson: z.boolean().default(false) }))
    .mutation(({ ctx, input }) => ctx.run((tx) => askForDate(tx, { projectId: input.projectId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, taskIds: input.taskIds, inPerson: input.inPerson }))),

  /** The asks for word on the caller's own commitments, while they stand: their note, read once beside the commitment. */
  mine: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await myPerson(tx, input.projectId))) return [];
      const rows = (
        await tx.execute<{ answer_id: string; task_id: string; asked_by: string; asked_on: string }>(
          sql`select answer_id, task_id, asked_by, asked_on::text from app.my_word_requests(${input.projectId})`,
        )
      ).rows;
      return rows.map((r) => ({ id: r.answer_id, taskId: r.task_id, askedBy: r.asked_by, askedOn: r.asked_on }));
    }),
  ),

  /** A message asking a party for word, as prepared: what it says is composed in its language by the app from the records it names. */
  message: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{
          id: string;
          project_id: string;
          title: string;
          language: Locale;
          status: 'draft' | 'approved' | 'sent' | 'cancelled';
          content: WordRequestContent;
          sent_on: string | null;
          sender: string | null;
          version: number;
          matches: boolean;
        }>(
          sql`select o.id, o.project_id, o.title, o.language, o.status, o.content, o.sent_on::text, o.version,
                     (select coalesce(pe.name, u.name) from project_member pm join app_user u on u.id = pm.user_id left join person pe on pe.id = pm.person_id
                       where pm.project_id = o.project_id and case when o.approved_by is null then pm.role = 'manager' else pm.user_id = o.approved_by end order by pm.created_at limit 1) as sender,
                     coalesce((select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) = o.content_hash, false) as matches
              from outgoing o where o.id = ${input.id} and o.kind::text = 'word_request'`,
        )
      ).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, row.project_id);
      const pm = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${row.project_id}) as ok`)).rows[0]?.ok === true;
      return {
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        language: row.language,
        status: row.status,
        project: row.content.project,
        party: row.content.party,
        records: row.content.records,
        /** The project manager, whose name stands under it. */
        from: row.sender,
        sentOn: row.sent_on,
        version: row.version,
        canApprove: pm && row.status === 'draft',
        canMarkSent: pm && row.status === 'approved' && row.matches,
        canCancel: pm && (row.status === 'draft' || row.status === 'approved'),
      };
    }),
  ),

  /** The project manager approves the message, as every outgoing document. */
  approveMessage: orgProcedure.input(messageInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const project = await messageProject(tx, input.id);
      await requireProjectManager(tx, project);
      return { version: (await tx.execute<{ v: number }>(sql`select app.approve_outgoing(${input.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  /** The project manager sent it from their own mail. The product sends nothing. */
  markMessageSent: orgProcedure.input(messageInput.extend({ sentOn: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const project = await messageProject(tx, input.id);
      await requireProjectManager(tx, project);
      return {
        version: (await tx.execute<{ v: number }>(sql`select app.mark_outgoing_sent(${input.id}, ${input.version}, ${input.sentOn}::date, '{}'::project_role[], null, null) as v`)).rows[0]!.v,
      };
    }),
  ),

  /** Not sent after all: the line is no longer asked about. */
  cancelMessage: orgProcedure.input(messageInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const project = await messageProject(tx, input.id);
      await requireProjectManager(tx, project);
      return { version: (await tx.execute<{ v: number }>(sql`select app.cancel_outgoing(${input.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),
});

async function messageProject(tx: Tx, id: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from outgoing where id = ${id} and kind::text = 'word_request'`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row.project_id;
}
