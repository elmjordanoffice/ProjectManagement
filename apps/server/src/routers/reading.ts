/**
 * Reading the documents and reviewing what was read: facts the PM confirms, corrects or rejects,
 * findings to resolve, and questions to answer. Only the project's manager and co-manager reach
 * any of it; row-level security enforces that, and these procedures say so clearly first.
 */
import { sql, type Tx } from '@almodeer/db';
import { canonicalJson, PROMPT_VERSIONS } from '@almodeer/ai';
import { detectLanguage } from '@almodeer/documents';
import {
  CONTRACT_ITEM_KINDS,
  fieldsAreValid,
  ITEM_FIELDS,
  REVIEW_REJECTION_REASONS,
  type AnyItem,
  type ConfirmationReason,
  type ContractItemKind,
  type DocumentKind,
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

const projectInput = z.object({ projectId: z.uuid() });

export interface CitationView {
  passageId: string;
  documentId: string;
  documentTitle: string;
  documentKind: DocumentKind;
  /** The language of the passage's document, so the app marks the quote's language for screen readers. */
  language: 'en' | 'ar';
  clauseRef: string | null;
  heading: string | null;
  page: number;
  quote: string;
  /** Where the quote sits in the passage text, so the app can highlight it. */
  start: number;
  end: number;
  passageText: string;
}

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type RunStep = 'extract' | 'issues' | 'questions' | 'done';

async function latestRun(tx: Tx, projectId: string, succeeded: boolean): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(
    succeeded
      ? sql`select id from extraction_run where project_id = ${projectId} and status = 'succeeded' order by finished_at desc nulls last limit 1`
      : sql`select id from extraction_run where project_id = ${projectId} order by created_at desc limit 1`,
  );
  return rows.rows[0]?.id ?? null;
}

/**
 * Refuses a decision on a fact, issue or question of a reading that a newer one has replaced. The
 * screen that shows it is out of date, and nothing reads a replaced reading, so the decision would
 * be lost. A fact the PM added by hand belongs to no reading.
 */
async function requireLatestReading(tx: Tx, projectId: string, runId: string | null): Promise<void> {
  if (runId === null) return;
  if ((await latestRun(tx, projectId, true)) !== runId) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
}

async function citationsFor(tx: Tx, type: 'contract_item' | 'finding' | 'question', ids: string[]): Promise<Map<string, CitationView[]>> {
  const out = new Map<string, CitationView[]>();
  if (ids.length === 0) return out;
  const rows = (
    await tx.execute<{
      subject_id: string; passage_id: string; document_id: string; title: string; kind: DocumentKind; language: 'en' | 'ar'; clause_ref: string | null;
      heading: string | null; page_start: number; quote: string; start_offset: number; end_offset: number; text: string;
    }>(sql`select c.subject_id, c.passage_id, p.document_id, d.title, d.kind, d.language, p.clause_ref, p.heading, p.page_start, c.quote, c.start_offset, c.end_offset, p.text
           from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
           where c.subject_type = ${type} and c.subject_id = any(${sql.param(ids)}::uuid[])
           order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], d.kind), d.created_at, p.ordinal, c.start_offset`)
  ).rows;
  for (const r of rows) {
    const list = out.get(r.subject_id) ?? [];
    list.push({
      passageId: r.passage_id, documentId: r.document_id, documentTitle: r.title, documentKind: r.kind, language: r.language, clauseRef: r.clause_ref,
      heading: r.heading, page: r.page_start, quote: r.quote, start: r.start_offset, end: r.end_offset, passageText: r.text,
    });
    out.set(r.subject_id, list);
  }
  return out;
}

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
      if (!manages) return { canManage: false, ai: aiState, documents: { parsed: 0, pending: 0 }, run: null, counts: null };
      const docs = (
        await tx.execute<{ parsed: number; pending: number }>(
          sql`select count(*) filter (where status = 'parsed')::int as parsed, count(*) filter (where status in ('uploaded', 'parsing'))::int as pending
              from source_document where project_id = ${input.projectId}`,
        )
      ).rows[0]!;
      const run = (
        await tx.execute<{ id: string; status: RunStatus; step: RunStep; error_code: string | null; created_at: Date; finished_at: Date | null; documents: number }>(
          sql`select id, status, step, error_code, created_at, finished_at, cardinality(document_ids) as documents
              from extraction_run where project_id = ${input.projectId} order by created_at desc limit 1`,
        )
      ).rows[0];
      const reviewed = await latestRun(tx, input.projectId, true);
      const counts = reviewed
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
                   from contract_item where run_id = ${reviewed}`)
          ).rows[0]!
        : null;
      return {
        canManage: true,
        ai: aiState,
        documents: docs,
        run: run
          ? { id: run.id, status: run.status, step: run.step, errorCode: run.error_code, createdAt: new Date(run.created_at), finishedAt: run.finished_at ? new Date(run.finished_at) : null, documentCount: run.documents }
          : null,
        counts: counts
          ? {
              proposed: counts.proposed, confirmed: counts.confirmed, corrected: counts.corrected, rejected: counts.rejected,
              needsConfirmation: counts.needs_confirmation, findingsOpen: counts.findings_open, questionsOpen: counts.questions_open,
            }
          : null,
      };
    }),
  ),

  /** Asks Deputy to read every parsed document of the project, answers included. */
  start: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      if (!ctx.ai().available) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'aiNotConfigured' });
      const busy = (await tx.execute(sql`select 1 from extraction_run where project_id = ${input.projectId} and status in ('queued', 'running')`)).rows.length > 0;
      if (busy) throw new TRPCError({ code: 'CONFLICT', message: 'readingInProgress' });
      const docs = (
        await tx.execute<{ id: string }>(
          sql`select id from source_document where project_id = ${input.projectId} and status = 'parsed'
              order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], kind), created_at`,
        )
      ).rows.map((r) => r.id);
      if (docs.length === 0) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'noDocuments' });
      const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
      await tx.execute(sql`insert into extraction_run (id, org_id, project_id, document_ids, language, prompt_versions, requested_by)
                           values (${id}, ${ctx.orgId}, ${input.projectId}, ${sql.param(docs)}::uuid[], (select locale from app_user where id = app.user_id()),
                                   ${JSON.stringify(PROMPT_VERSIONS)}::jsonb, app.user_id())`);
      await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'read_documents', ${id}, app.user_id())`);
      return { runId: id };
    }),
  ),

  /** The facts from the latest completed reading, each with the passages it cites. */
  items: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId, true);
      if (!run) return [];
      const rows = (
        await tx.execute<{
          id: string; kind: ContractItemKind; fields: AnyItem['fields']; extracted_fields: AnyItem['fields'] | null; origin: ItemOrigin;
          review_status: ReviewStatus; needs_confirmation: ConfirmationReason | null; rejection_reason: string | null; review_note: string | null;
          reviewed_at: Date | null; version: number;
        }>(sql`select id, kind, fields, extracted_fields, origin, review_status, needs_confirmation, rejection_reason, review_note, reviewed_at, version
               from contract_item where run_id = ${run} or (project_id = ${input.projectId} and origin = 'manual')
               order by array_position(${sql.param(CONTRACT_ITEM_KINDS)}::text[], kind::text), ordinal`)
      ).rows;
      const citations = await citationsFor(tx, 'contract_item', rows.map((r) => r.id));
      return rows.map((r) => ({
        id: r.id, kind: r.kind, fields: r.fields, extractedFields: r.extracted_fields, origin: r.origin, reviewStatus: r.review_status,
        needsConfirmation: r.needs_confirmation, rejectionReason: r.rejection_reason, note: r.review_note,
        reviewedAt: r.reviewed_at ? new Date(r.reviewed_at) : null, version: r.version, citations: citations.get(r.id) ?? [],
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
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const finding = (await tx.execute<{ project_id: string; run_id: string }>(sql`select project_id, run_id from finding where id = ${input.findingId}`)).rows[0];
        if (finding) await requireLatestReading(tx, finding.project_id, finding.run_id);
        const closing = input.status !== 'open';
        const rows = (
          await tx.execute<{ version: number }>(sql`update finding set status = ${input.status}, resolution_note = ${closing ? (input.note ?? null) : null},
                                                       resolved_by = ${closing ? sql`app.user_id()` : null}, resolved_at = ${closing ? sql`now()` : null},
                                                       version = version + 1, updated_at = now()
                                                     where id = ${input.findingId} and version = ${input.version} returning version`)
        ).rows;
        return { version: await expectUpdated(tx, rows, 'finding', input.findingId) };
      }),
    ),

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
      return rows.map((r) => ({
        id: r.id, text: r.text, why: r.why, status: r.status, answer: r.answer, answeredAt: r.answered_at ? new Date(r.answered_at) : null,
        version: r.version, citations: citations.get(r.id) ?? [],
      }));
    }),
  ),

  /** Stores the PM's answer as a source document of its own, so the next reading can cite it. */
  answer: orgProcedure
    .input(z.object({ questionId: z.uuid(), version: z.number().int(), answer: z.string().trim().min(1).max(5000) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const q = (await tx.execute<{ project_id: string; run_id: string; text: string; status: QuestionStatus; version: number }>(
          sql`select project_id, run_id, text, status, version from question where id = ${input.questionId}`,
        )).rows[0];
        if (!q) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireLatestReading(tx, q.project_id, q.run_id);
        if (q.version !== input.version || q.status !== 'open') throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        const language = detectLanguage(input.answer);
        const doc = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
        await tx.execute(sql`insert into source_document (id, org_id, project_id, kind, title, language, status, page_count, parsed_at, uploaded_by)
                             values (${doc}, ${ctx.orgId}, ${q.project_id}, 'answer', ${q.text.slice(0, 200)}, ${language}, 'parsed', 1, now(), app.user_id())`);
        await tx.execute(sql`insert into document_text (document_id, org_id, text, page_starts) values (${doc}, ${ctx.orgId}, ${input.answer}, '{0}')`);
        await tx.execute(sql`insert into passage (id, org_id, document_id, ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset)
                             values (app.uuidv7(), ${ctx.orgId}, ${doc}, 1, 1, 1, null, ${q.text.slice(0, 300)}, ${input.answer}, 0, ${input.answer.length})`);
        const rows = (
          await tx.execute<{ version: number }>(sql`update question set status = 'answered', answer = ${input.answer}, answer_document_id = ${doc},
                                                       answered_by = app.user_id(), answered_at = now(), version = version + 1, updated_at = now()
                                                     where id = ${input.questionId} and version = ${input.version} returning version`)
        ).rows;
        return { version: await expectUpdated(tx, rows, 'question', input.questionId), documentId: doc };
      }),
    ),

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
