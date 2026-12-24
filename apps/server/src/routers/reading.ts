/**
 * Reading the documents and reviewing what was read: facts the PM confirms, corrects or rejects,
 * findings to resolve, and questions to answer. Only the project's manager and co-manager reach
 * any of it; row-level security enforces that, and these procedures say so clearly first.
 */
import { sql } from '@almodeer/db';
import { canonicalJson } from '@almodeer/ai';
import {
  CONTRACT_ITEM_KINDS,
  fieldsAreValid,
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
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { expectUpdated, requireManager } from '../access';
import { dayOrNone, projectClock } from '../plan/clock';
import { answerQuestion, requireLatestReading, setFinding } from '../reading/answer';
import { citationsFor, latestRun, queueReading, shownRun } from '../reading/shared';
import { keepDate, KEEP_AS, writtenIn } from '../reading/written';

const projectInput = z.object({ projectId: z.uuid() });

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type RunStep = 'extract' | 'issues' | 'questions' | 'done';

const reviewInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('confirm'), itemId: z.uuid(), version: z.number().int(), note: z.string().trim().max(2000).optional() }),
  z.object({ action: z.literal('correct'), itemId: z.uuid(), version: z.number().int(), fields: z.unknown(), note: z.string().trim().max(2000).optional() }),
  z.object({ action: z.literal('reject'), itemId: z.uuid(), version: z.number().int(), reason: z.enum(REVIEW_REJECTION_REASONS), note: z.string().trim().max(2000).optional() }),
  z.object({ action: z.literal('reopen'), itemId: z.uuid(), version: z.number().int() }),
]);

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
        await tx.execute<{ id: string; status: RunStatus; step: RunStep; error_code: string | null; created_at: Date; finished_at: Date | null; documents: number }>(
          sql`select id, status, step, error_code, created_at, finished_at, cardinality(document_ids) as documents
              from extraction_run where project_id = ${input.projectId} order by created_at desc limit 1`,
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
          ? { id: run.id, status: run.status, step: run.step, errorCode: run.error_code, readOn: projectDayOf(clock, run.finished_at ?? run.created_at), documentCount: run.documents }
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
  written: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return writtenIn(tx, input.projectId);
    }),
  ),

  /** Keeps a date the contract writes as a fact of the project, checked by whoever keeps it, or says that it is none of the project's. */
  keepDate: orgProcedure
    .input(z.object({ projectId: z.uuid(), passageId: z.uuid(), on: z.iso.date(), as: z.enum(KEEP_AS), name: z.string().trim().max(300), owedBy: z.enum(SIDES).optional() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        return keepDate(tx, ctx.orgId, input);
      }),
    ),

  /** Asks Deputy to read every parsed document of the project, answers included. */
  start: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      if (!ctx.ai().available) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'aiNotConfigured' });
      const queued = await queueReading(tx, ctx.orgId, input.projectId);
      if ('refused' in queued) {
        throw new TRPCError(queued.refused === 'readingInProgress' ? { code: 'CONFLICT', message: 'readingInProgress' } : { code: 'PRECONDITION_FAILED', message: 'noDocuments' });
      }
      return queued;
    }),
  ),

  /** The facts of the reading that stands (shownRun), and those someone kept from the contract themselves, each with the passages it cites. */
  items: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await shownRun(tx, input.projectId);
      const rows = (
        await tx.execute<{
          id: string; kind: ContractItemKind; fields: AnyItem['fields']; extracted_fields: AnyItem['fields'] | null; origin: ItemOrigin;
          review_status: ReviewStatus; needs_confirmation: ConfirmationReason | null; rejection_reason: string | null; review_note: string | null;
          reviewed_at: Date | null; version: number;
        }>(sql`select id, kind, fields, extracted_fields, origin, review_status, needs_confirmation, rejection_reason, review_note, reviewed_at, version
               from contract_item where run_id = ${run} or (project_id = ${input.projectId} and origin = 'manual')
               order by array_position(${sql.param(CONTRACT_ITEM_KINDS)}::text[], kind::text), origin = 'manual', ordinal`)
      ).rows;
      const citations = await citationsFor(tx, 'contract_item', rows.map((r) => r.id));
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return rows.map((r) => ({
        id: r.id, kind: r.kind, fields: r.fields, extractedFields: r.extracted_fields, origin: r.origin, reviewStatus: r.review_status,
        needsConfirmation: r.needs_confirmation, rejectionReason: r.rejection_reason, note: r.review_note,
        reviewedOn: dayOrNone(clock, r.reviewed_at), version: r.version, citations: citations.get(r.id) ?? [],
      }));
    }),
  ),

  /** Confirms, corrects, rejects or reopens one fact. A correction keeps what was read beside it. */
  review: orgProcedure.input(reviewInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // Locked first, so a reading finishing now waits for this decision and carries it into the new
      // reading; once that reading has replaced this one, the check below refuses the decision.
      const item = (
        await tx.execute<{ project_id: string; run_id: string | null; kind: ContractItemKind; fields: unknown; extracted_fields: unknown }>(
          sql`select project_id, run_id, kind, fields, extracted_fields from contract_item where id = ${input.itemId} for update`,
        )
      ).rows[0];
      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireLatestReading(tx, item.project_id, item.run_id);
      const read = JSON.stringify(item.extracted_fields ?? item.fields);
      const base = sql`version = version + 1, updated_at = now()`;
      let change;
      if (input.action === 'reopen') {
        change = sql`review_status = 'proposed', fields = ${read}::jsonb, extracted_fields = null, rejection_reason = null, review_note = null, reviewed_by = null, reviewed_at = null`;
      } else if (input.action === 'reject') {
        change = sql`review_status = 'rejected', fields = ${read}::jsonb, extracted_fields = null, rejection_reason = ${input.reason}, review_note = ${input.note ?? null}, reviewed_by = app.user_id(), reviewed_at = now()`;
      } else {
        let corrected: unknown = null;
        if (input.action === 'correct') {
          const parsed = ITEM_FIELDS[item.kind].safeParse(input.fields);
          if (!parsed.success || !fieldsAreValid({ kind: item.kind, fields: parsed.data } as AnyItem)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidFields' });
          // Saving what was read, unchanged, is a confirmation.
          if (canonicalJson(parsed.data) !== canonicalJson(item.extracted_fields ?? item.fields)) corrected = parsed.data;
        }
        change = corrected
          ? sql`review_status = 'corrected', fields = ${JSON.stringify(corrected)}::jsonb, extracted_fields = ${read}::jsonb, rejection_reason = null, review_note = ${input.note ?? null}, reviewed_by = app.user_id(), reviewed_at = now()`
          : sql`review_status = 'confirmed', fields = ${read}::jsonb, extracted_fields = null, rejection_reason = null, review_note = ${input.note ?? null}, reviewed_by = app.user_id(), reviewed_at = now()`;
      }
      const rows = (await tx.execute<{ version: number }>(sql`update contract_item set ${change}, ${base} where id = ${input.itemId} and version = ${input.version} returning version`)).rows;
      return { version: await expectUpdated(tx, rows, 'contract_item', input.itemId) };
    }),
  ),

  findings: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId, true);
      if (!run) return [];
      const rows = (
        await tx.execute<{ id: string; kind: FindingKind; severity: Severity; title: string; explanation: string; status: FindingStatus; resolution_note: string | null; version: number }>(
          sql`select id, kind, severity, title, explanation, status, resolution_note, version from finding where run_id = ${run}
              order by array_position(array['high','medium','low']::severity[], severity), ordinal`,
        )
      ).rows;
      const citations = await citationsFor(tx, 'finding', rows.map((r) => r.id));
      return rows.map((r) => ({
        id: r.id, kind: r.kind, severity: r.severity, title: r.title, explanation: r.explanation, status: r.status,
        note: r.resolution_note, version: r.version, citations: citations.get(r.id) ?? [],
      }));
    }),
  ),

  setFinding: orgProcedure
    .input(z.object({ findingId: z.uuid(), version: z.number().int(), status: z.enum(['open', 'resolved', 'dismissed']), note: z.string().trim().max(2000).optional() }))
    .mutation(({ ctx, input }) => ctx.run((tx) => setFinding(tx, input))),

  questions: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId, true);
      if (!run) return [];
      const rows = (
        await tx.execute<{ id: string; text: string; why: string; status: QuestionStatus; answer: string | null; answered_at: Date | null; version: number }>(
          sql`select id, text, why, status, answer, answered_at, version from question where run_id = ${run} order by ordinal`,
        )
      ).rows;
      const citations = await citationsFor(tx, 'question', rows.map((r) => r.id));
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return rows.map((r) => ({
        id: r.id, text: r.text, why: r.why, status: r.status, answer: r.answer, answeredOn: dayOrNone(clock, r.answered_at),
        version: r.version, citations: citations.get(r.id) ?? [],
      }));
    }),
  ),

  /** Stores the PM's answer as a source document of its own, so the next reading can cite it. */
  answer: orgProcedure
    .input(z.object({ questionId: z.uuid(), version: z.number().int(), answer: z.string().trim().min(1).max(5000) }))
    .mutation(({ ctx, input }) => ctx.run((tx) => answerQuestion(tx, ctx.orgId, input))),

  /** Sets a question aside, or brings a set-aside question back. An answered question stays answered: its answer is a source. */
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
