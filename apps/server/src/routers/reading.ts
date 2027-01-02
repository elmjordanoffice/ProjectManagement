/**
 * Reading the documents and reviewing what was read: facts the PM confirms, corrects or rejects,
 * findings to resolve, and questions to answer. Only the project's manager and co-manager reach
 * any of it; row-level security enforces that, and these procedures say so clearly first.
 */
import { sql, type Tx } from '@almodeer/db';
import { canonicalJson } from '@almodeer/ai';
import {
  CONTRACT_ITEM_KINDS,
  fieldsAreValid,
  gaveWay,
  ITEM_FIELDS,
  projectDayOf,
  REVIEW_REJECTION_REASONS,
  SIDES,
  type AnyItem,
  type ConfirmationReason,
  type ContractItemKind,
  type FindingKind,
  type FindingStatus,
  type ItemOrigin,
  type QuestionStatus,
  type ReviewStatus,
  type Severity,
  isoDay,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { deputyHasTime } from '../deputyDay';
import { expectUpdated, requireManager } from '../access';
import { lookThrough } from '../apart';
import { issuesOf, todayOf } from '../living/load';
import { dayOrNone, projectClock } from '../plan/clock';
import { answerQuestion, requireLatestReading, setFinding } from '../reading/answer';
import { addFact, changeClauses, giveBack, LONGEST_FIELD, takeBack, takeIn, typedItem, type Stood } from '../reading/byHand';
import { citationsFor, latestRun, queueReading, shownRun } from '../reading/shared';
import { answerDate, dateAnswer, factsInFigures, requireAsked } from '../reading/openDates';
import { keepDate, KEEP_AS, wordsOf, type DatesWritten, type ProjectWords } from '../reading/written';

const projectInput = z.object({ projectId: z.uuid() });

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type RunStep = 'extract' | 'issues' | 'questions' | 'done';

const clauseInput = z.object({ passageId: z.uuid(), quote: z.string().min(1).max(2000) });
const versionOf = z.object({ id: z.uuid(), version: z.number().int() });

const reviewInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('confirm'), itemId: z.uuid(), version: z.number().int(), note: z.string().trim().max(2000).optional() }),
  // `clauses` is for a fact added by hand: the ones it names from now on. What was read keeps the words it was read from.
  z.object({ action: z.literal('correct'), itemId: z.uuid(), version: z.number().int(), fields: z.unknown(), clauses: z.array(clauseInput).max(20).optional(), note: z.string().trim().max(2000).optional() }),
  z.object({ action: z.literal('reject'), itemId: z.uuid(), version: z.number().int(), reason: z.enum(REVIEW_REJECTION_REASONS), note: z.string().trim().max(2000).optional() }),
  z.object({ action: z.literal('reopen'), itemId: z.uuid(), version: z.number().int() }),
]);

async function managersWords(tx: Tx, projectId: string): Promise<ProjectWords> {
  await requireManager(tx, projectId);
  return wordsOf(tx, projectId);
}

/** The dates that these words write. Asked once the database has given them: a long contract takes a while, and nobody else waits for it. */
const datesOf = (words: ProjectWords): Promise<DatesWritten> => lookThrough('dates', words.passages.reduce((sum, p) => sum + p.text.length, 0), words);

export const readingRouter = router({
  /** What the Sources and review screens need to show where the reading stands. */
  state: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const ai = ctx.ai();
      const aiState = ai.available ? { available: true as const, reason: null } : { available: false as const, reason: ai.reason };
      const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      if (!manages) return { canManage: false, ai: aiState, documents: { parsed: 0, pending: 0 }, run: null, stands: false, stopped: null, counts: null };
      const docs = (
        await tx.execute<{ parsed: number; pending: number }>(
          sql`select count(*) filter (where status = 'parsed')::int as parsed, count(*) filter (where status in ('uploaded', 'parsing'))::int as pending
              from source_document where project_id = ${input.projectId} and purpose = 'source'`,
        )
      ).rows[0]!;
      const run = (
        await tx.execute<{ id: string; status: RunStatus; step: RunStep; error_code: string | null; created_at: Date; finished_at: Date | null; documents: number; whole: boolean }>(
          sql`select id, status, step, error_code, created_at, finished_at, cardinality(document_ids) as documents,
                     not exists (select 1 from source_document d where d.project_id = r.project_id and d.purpose = 'source' and d.status = 'parsed' and d.id <> all (r.document_ids)) as whole
              from extraction_run r where project_id = ${input.projectId} order by created_at desc limit 1`,
        )
      ).rows[0];
      const reviewed = await shownRun(tx, input.projectId);
      const byHand = (await tx.execute(sql`select 1 from contract_item where project_id = ${input.projectId} and origin = 'manual' limit 1`)).rows.length > 0;
      const counts = reviewed || byHand
        ? (
            await tx.execute<{
              proposed: number; confirmed: number; corrected: number; rejected: number; needs_confirmation: number; findings_open: number; questions_open: number;
            }>(sql`select count(*) filter (where review_status = 'proposed')::int as proposed,
                          count(*) filter (where review_status = 'confirmed')::int as confirmed,
                          count(*) filter (where review_status = 'corrected')::int as corrected,
                          count(*) filter (where review_status = 'rejected')::int as rejected,
                          count(*) filter (where review_status = 'proposed' and needs_confirmation is not null)::int as needs_confirmation,
                          (select count(*)::int from finding where run_id = ${reviewed} and status = 'open') as findings_open,
                          (select count(*)::int from question where run_id = ${reviewed} and status = 'open') as questions_open
                   from contract_item where run_id = ${reviewed} or (project_id = ${input.projectId} and origin = 'manual')`)
          ).rows[0]!
        : null;
      // Whether a reading has finished, and where that one stopped before it had looked at everything, the step it never finished.
      const standing = (await tx.execute<{ step: RunStep }>(sql`select step from extraction_run where id = ${reviewed} and status = 'succeeded'`)).rows[0];
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return {
        canManage: true,
        ai: aiState,
        documents: docs,
        run: run
          ? { id: run.id, status: run.status, step: run.step, errorCode: run.error_code, readOn: projectDayOf(clock, run.finished_at ?? run.created_at), documentCount: run.documents, /** Nothing came after it that it hasn't been given. */ whole: run.whole }
          : null,
        stands: !!standing,
        stopped: standing && standing.step !== 'done' ? standing.step : null,
        counts: counts
          ? {
              proposed: counts.proposed, confirmed: counts.confirmed, corrected: counts.corrected, rejected: counts.rejected,
              needsConfirmation: counts.needs_confirmation, findingsOpen: counts.findings_open, questionsOpen: counts.questions_open,
            }
          : null,
      };
    }),
  ),

  /** The dates that the contract and its annexes write, each with its own sentence and clause: there as soon as the files' words are, with or without Deputy. */
  written: orgProcedure.input(projectInput).query(async ({ ctx, input }) => datesOf(await ctx.run((tx) => managersWords(tx, input.projectId)))),

  /** Says what a date is that the contract leaves open: "05/06/2027" is 5 June or 6 May, and one answer settles all that are written so. */
  sayDate: orgProcedure.input(projectInput.extend({ answer: dateAnswer, was: z.string().nullable() })).mutation(async ({ ctx, input }) => {
    requireAsked((await datesOf(await ctx.run((tx) => managersWords(tx, input.projectId)))).open, input.answer);
    return datesOf(
      await ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        await answerDate(tx, input.projectId, input.answer, input.was);
        return wordsOf(tx, input.projectId);
      }),
    );
  }),

  /** Keeps a date the contract writes as a fact of the project, checked by whoever keeps it, or says that it is none of the project's. */
  keepDate: orgProcedure
    .input(z.object({ projectId: z.uuid(), passageId: z.uuid(), on: isoDay, as: z.enum(KEEP_AS), name: z.string().trim().max(300), owedBy: z.enum(SIDES).optional() }))
    .mutation(async ({ ctx, input }) => {
      const words = await ctx.run((tx) => managersWords(tx, input.projectId));
      const written = await datesOf(words);
      return ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        return keepDate(tx, ctx.orgId, words, written, input, await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY));
      });
    }),

  /** Asks Deputy to read every parsed document of the project, answers included. */
  start: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      if (!ctx.ai().available) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'aiNotConfigured' });
      await deputyHasTime(tx, ctx.config);
      const queued = await queueReading(tx, ctx.orgId, input.projectId);
      if ('refused' in queued) {
        throw new TRPCError(queued.refused === 'readingInProgress' ? { code: 'CONFLICT', message: 'readingInProgress' } : { code: 'PRECONDITION_FAILED', message: 'noDocuments' });
      }
      return queued;
    }),
  ),

  /**
   * Adds a fact by hand, of any kind, checked by whoever adds it: a deliverable with how it is accepted, if they know it, and the clause
   * it stands in, if they name one.
   */
  add: orgProcedure
    .input(
      projectInput.extend({
        kind: z.enum(CONTRACT_ITEM_KINDS),
        fields: z.unknown(),
        clause: clauseInput.nullable().default(null),
        acceptedWhen: z.string().trim().min(1).max(LONGEST_FIELD).nullable().default(null),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        return addFact(tx, ctx.orgId, input, await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY));
      }),
    ),

  /** Undoes one addition, with the test and the check that came with it. */
  takeBack: orgProcedure
    .input(projectInput.extend({ facts: z.array(versionOf).min(1).max(4), check: versionOf.nullable(), reason: z.string().trim().min(1).max(500) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        await takeBack(tx, input);
        return { ok: true };
      }),
    ),

  /** The facts of the reading that stands (shownRun), and those someone added by hand, each with the passages it cites. */
  items: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await shownRun(tx, input.projectId);
      const rows = (
        await tx.execute<{
          id: string; kind: ContractItemKind; fields: AnyItem['fields']; extracted_fields: AnyItem['fields'] | null; origin: ItemOrigin;
          review_status: ReviewStatus; needs_confirmation: ConfirmationReason | null; rejection_reason: string | null; review_note: string | null;
          reviewed_at: Date | null; created_at: Date; adder: string | null; same_as: string | null; version: number;
        }>(sql`select i.id, i.kind, i.fields, i.extracted_fields, i.origin, i.review_status, i.needs_confirmation, i.rejection_reason, i.review_note, i.reviewed_at, i.created_at, i.version,
                      u.name as adder, t.id as same_as
               from contract_item i left join app_user u on u.id = i.added_by
                 left join contract_item t on t.id = i.same_as and t.review_status in ('confirmed', 'corrected')
               where i.run_id = ${run} or (i.project_id = ${input.projectId} and i.origin = 'manual')
               order by array_position(${sql.param(CONTRACT_ITEM_KINDS)}::text[], i.kind::text), i.origin = 'manual', i.ordinal`)
      ).rows;
      const citations = await citationsFor(tx, 'contract_item', rows.map((r) => r.id));
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const inFigures = await factsInFigures(
        tx,
        input.projectId,
        rows
          .filter((r) => r.review_status === 'proposed')
          .map((r) => ({ id: r.id, item: { kind: r.kind, fields: r.fields } as AnyItem, reason: r.needs_confirmation, quotes: (citations.get(r.id) ?? []).map((c) => ({ document_id: c.documentId, text: c.quote })) })),
      );
      const { settled } = await issuesOf(tx, input.projectId);
      /** The date that holds where the contract gave two, and not the one this fact gives, with the day that was answered. */
      const gaveWayTo = (r: (typeof rows)[number]) => {
        const given = r.fields as { date?: string | null; dueDate?: string | null };
        const date = r.review_status !== 'confirmed' && r.review_status !== 'corrected' ? null : r.kind === 'milestone' ? given.date : r.kind === 'deliverable' ? given.dueDate : null;
        const to = date ? gaveWay({ date, spans: (citations.get(r.id) ?? []).map((c) => ({ passageId: c.passageId, clause: c.clauseRef })) }, settled) : null;
        return to && { on: to.holds.date, answeredOn: projectDayOf(clock, to.answeredAt) };
      };
      return rows.map((r) => ({
        id: r.id, kind: r.kind, fields: inFigures.get(r.id)?.fields ?? r.fields, extractedFields: r.extracted_fields, origin: r.origin, reviewStatus: r.review_status,
        needsConfirmation: inFigures.has(r.id) ? inFigures.get(r.id)!.look : r.needs_confirmation, rejectionReason: r.rejection_reason, note: r.review_note,
        reviewedOn: dayOrNone(clock, r.reviewed_at), version: r.version, citations: citations.get(r.id) ?? [],
        /** Who added it by hand, and the day; null for what was read. The name is null where the reader may not know it. */
        added: r.origin === 'manual' ? { by: r.adder, on: projectDayOf(clock, r.created_at) } : null,
        /** The fact added by hand that it says again: confirmed, its words take that one's place. */
        sameAs: r.same_as,
        gaveWayTo: gaveWayTo(r),
      }));
    }),
  ),

  /**
   * Confirms, corrects, rejects or reopens one fact. A correction keeps what was read beside it, or what was first typed. A fact that
   * was typed is never waiting: opened again, it is what it was before it was taken back.
   */
  review: orgProcedure.input(reviewInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // Locked first, so a reading finishing now waits for this decision and carries it into the new
      // reading; once that reading has replaced this one, the check below refuses the decision.
      const item = (
        await tx.execute<{ project_id: string; run_id: string | null; kind: ContractItemKind; fields: unknown; extracted_fields: unknown; origin: ItemOrigin; review_status: ReviewStatus; same_as: string | null; stood: Stood | null }>(
          sql`select project_id, run_id, kind, fields, extracted_fields, origin, review_status, same_as, stood from contract_item where id = ${input.itemId} for update`,
        )
      ).rows[0];
      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireLatestReading(tx, item.project_id, item.run_id);
      const typed = item.origin === 'manual';
      const first = item.extracted_fields ?? item.fields;
      const read = JSON.stringify(first);
      const base = sql`version = version + 1, updated_at = now()`;
      const mine = sql`reviewed_by = app.user_id(), reviewed_at = now()`;
      const say = async (change: ReturnType<typeof sql>) => {
        const rows = (await tx.execute<{ version: number }>(sql`update contract_item set ${change}, ${base} where id = ${input.itemId} and version = ${input.version} returning version`)).rows;
        return { version: await expectUpdated(tx, rows, 'contract_item', input.itemId) };
      };
      if (input.action === 'reopen') {
        if (typed) return say(sql`review_status = ${item.extracted_fields ? 'corrected' : 'confirmed'}, rejection_reason = null, review_note = null, ${mine}`);
        const opened = await say(sql`review_status = 'proposed', fields = ${read}::jsonb, extracted_fields = null, rejection_reason = null, review_note = null, reviewed_by = null, reviewed_at = null, stood = null`);
        if (item.same_as && item.stood) await giveBack(tx, item.same_as, item.stood);
        return opened;
      }
      const note = input.note ?? null;
      if (input.action === 'confirm' && item.review_status === 'proposed' && !typed) {
        // A day that nobody has chosen between two isn't confirmed with the rest of the fact. The page shows it with no such button.
        const quotes = (await citationsFor(tx, 'contract_item', [input.itemId])).get(input.itemId) ?? [];
        const stands = await factsInFigures(tx, item.project_id, [{ id: input.itemId, item: { kind: item.kind, fields: item.fields } as AnyItem, reason: null, quotes: quotes.map((c) => ({ document_id: c.documentId, text: c.quote })) }]);
        if (stands.get(input.itemId)?.look === 'date_two_ways') throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      }
      if (input.action === 'reject') {
        // What was typed keeps its changes while it is away, so that putting it back finds the same fact.
        const fields = typed ? sql`` : sql`fields = ${read}::jsonb, extracted_fields = null, `;
        return say(sql`${fields}review_status = 'rejected', rejection_reason = ${input.reason}, review_note = ${note}, ${mine}`);
      }
      let corrected: unknown = null;
      if (input.action === 'correct') {
        const parsed = ITEM_FIELDS[item.kind].safeParse(input.fields);
        if (!parsed.success || !fieldsAreValid({ kind: item.kind, fields: parsed.data } as AnyItem)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidFields' });
        const fields = typed ? typedItem(item.kind, parsed.data).fields : parsed.data;
        // Saving what was read, unchanged, is a confirmation.
        if (canonicalJson(fields) !== canonicalJson(first)) corrected = fields;
      }
      // It says again what somebody added by hand: once it is confirmed, that one says it, and this one is put away.
      const stood = item.same_as && item.review_status === 'proposed' ? await takeIn(tx, { id: input.itemId, fields: corrected ?? first }, item.same_as) : null;
      if (stood) return say(sql`review_status = 'rejected', rejection_reason = 'duplicate', review_note = ${note}, stood = ${JSON.stringify(stood)}::jsonb, ${mine}`);
      const said = await say(
        corrected
          ? sql`review_status = 'corrected', fields = ${JSON.stringify(corrected)}::jsonb, extracted_fields = ${read}::jsonb, rejection_reason = null, review_note = ${note}, ${mine}`
          : sql`review_status = 'confirmed', fields = ${read}::jsonb, extracted_fields = null, rejection_reason = null, review_note = ${note}, ${mine}`,
      );
      if (typed && input.action === 'correct' && input.clauses) await changeClauses(tx, ctx.orgId, item.project_id, input.itemId, input.clauses);
      return said;
    }),
  ),

  findings: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId);
      if (!run) return [];
      const rows = (
        await tx.execute<{ id: string; kind: FindingKind; severity: Severity; title: string; explanation: string; status: FindingStatus; resolution_note: string | null; by: string | null; resolved_at: Date | null; asked_by: string | null; version: number }>(
          sql`select f.id, f.kind, f.severity, f.title, f.explanation, f.status, f.resolution_note, u.name as by, f.resolved_at, f.version,
                     (select q.id from question q where q.run_id = f.run_id and q.status = 'answered' and q.answered_at = f.resolved_at limit 1) as asked_by
              from finding f left join app_user u on u.id = f.resolved_by where f.run_id = ${run}
              order by array_position(array['high','medium','low']::severity[], f.severity), f.ordinal`,
        )
      ).rows;
      const citations = await citationsFor(tx, 'finding', rows.map((r) => r.id));
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return rows.map((r) => ({
        id: r.id, kind: r.kind, severity: r.severity, title: r.title, explanation: r.explanation, status: r.status,
        /** What settled it, who did and when. */
        note: r.resolution_note, settledBy: r.by, settledOn: dayOrNone(clock, r.resolved_at),
        /** The question whose answer settled it: one answer does both in the same moment. */
        answeredIn: r.asked_by, version: r.version, citations: citations.get(r.id) ?? [],
      }));
    }),
  ),

  setFinding: orgProcedure
    .input(z.object({ findingId: z.uuid(), version: z.number().int(), status: z.enum(['open', 'resolved', 'dismissed']), note: z.string().trim().max(2000).optional() }))
    .mutation(({ ctx, input }) => ctx.run((tx) => setFinding(tx, input))),

  questions: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId);
      if (!run) return [];
      const rows = (
        await tx.execute<{ id: string; text: string; why: string; status: QuestionStatus; answer: string | null; by: string | null; answered_at: Date | null; version: number }>(
          sql`select q.id, q.text, q.why, q.status, q.answer, u.name as by, q.answered_at, q.version
              from question q left join app_user u on u.id = q.answered_by where q.run_id = ${run} order by q.ordinal`,
        )
      ).rows;
      const citations = await citationsFor(tx, 'question', rows.map((r) => r.id));
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return rows.map((r) => ({
        id: r.id, text: r.text, why: r.why, status: r.status,
        /** Its answer. Of one that is open, what was said of it last: that there is none yet, or the answer that was opened again. */
        answer: r.answer, answeredBy: r.by, answeredOn: dayOrNone(clock, r.answered_at),
        version: r.version, citations: citations.get(r.id) ?? [],
      }));
    }),
  ),

  /** Stores the PM's answer as a source document of its own, so the next reading can cite it. */
  answer: orgProcedure
    .input(z.object({ questionId: z.uuid(), version: z.number().int(), answer: z.string().trim().min(1).max(5000) }))
    .mutation(({ ctx, input }) => ctx.run((tx) => answerQuestion(tx, ctx.orgId, input))),

  /** Sets a question aside, or brings a set-aside question back. An answered one is opened again with what its answer settled (`matters.openAgain`). */
  setQuestion: orgProcedure
    .input(z.object({ questionId: z.uuid(), version: z.number().int(), status: z.enum(['open', 'dismissed']) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const question = (await tx.execute<{ project_id: string; run_id: string }>(sql`select project_id, run_id from question where id = ${input.questionId}`)).rows[0];
        if (question) await requireLatestReading(tx, question.project_id, question.run_id);
        const from = input.status === 'open' ? 'dismissed' : 'open';
        const rows = (
          await tx.execute<{ version: number }>(sql`update question set status = ${input.status}, version = version + 1, updated_at = now()
                                                     where id = ${input.questionId} and version = ${input.version} and status = ${from} returning version`)
        ).rows;
        return { version: await expectUpdated(tx, rows, 'question', input.questionId) };
      }),
    ),
});
