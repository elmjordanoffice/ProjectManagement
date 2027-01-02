/**
 * Answering a question and closing an issue of the reading: the two acts Questions and issues does one
 * by one (../routers/reading.ts) and a matter does together (../routers/matters.ts), so both keep the
 * same records in the same way.
 */
import { sql, type Tx } from '@almodeer/db';
import { detectLanguage } from '@almodeer/documents';
import type { FindingStatus, QuestionStatus } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { expectUpdated } from '../access';
import { shownRun } from './shared';

/**
 * Refuses a decision on a fact, issue or question of a reading that a newer one has replaced. The
 * screen that shows it is out of date, and nothing reads a replaced reading, so the decision would
 * be lost. A fact the PM added by hand belongs to no reading.
 */
export async function requireLatestReading(tx: Tx, projectId: string, runId: string | null): Promise<void> {
  if (runId === null) return;
  if ((await shownRun(tx, projectId)) !== runId) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
}

/** Stores the answer as a source document of its own, so the next reading can cite it, and marks the question answered. */
export async function answerQuestion(tx: Tx, orgId: string, input: { questionId: string; version: number; answer: string }): Promise<{ version: number; documentId: string }> {
  const q = (
    await tx.execute<{ project_id: string; run_id: string; text: string; status: QuestionStatus; version: number }>(
      sql`select project_id, run_id, text, status, version from question where id = ${input.questionId}`,
    )
  ).rows[0];
  if (!q) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  await requireLatestReading(tx, q.project_id, q.run_id);
  if (q.version !== input.version || q.status !== 'open') throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  const language = detectLanguage(input.answer);
  const doc = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into source_document (id, org_id, project_id, kind, title, language, status, page_count, parsed_at, uploaded_by)
                       values (${doc}, ${orgId}, ${q.project_id}, 'answer', ${q.text.slice(0, 200)}, ${language}, 'parsed', 1, now(), app.user_id())`);
  await tx.execute(sql`insert into document_text (document_id, org_id, text, page_starts) values (${doc}, ${orgId}, ${input.answer}, '{0}')`);
  await tx.execute(sql`insert into passage (id, org_id, document_id, ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset)
                       values (app.uuidv7(), ${orgId}, ${doc}, 1, 1, 1, null, ${q.text.slice(0, 300)}, ${input.answer}, 0, ${input.answer.length})`);
  const rows = (
    await tx.execute<{ version: number }>(sql`update question set status = 'answered', answer = ${input.answer}, answer_document_id = ${doc},
                                                 answered_by = app.user_id(), answered_at = now(), version = version + 1, updated_at = now()
                                               where id = ${input.questionId} and version = ${input.version} returning version`)
  ).rows;
  return { version: await expectUpdated(tx, rows, 'question', input.questionId), documentId: doc };
}

/** Keeps what was said of a question that has no answer yet, with who said it and when. It stays open, and nothing joins the sources. */
export async function sayOfQuestion(tx: Tx, input: { questionId: string; version: number; said: string }): Promise<void> {
  const q = (await tx.execute<{ project_id: string; run_id: string }>(sql`select project_id, run_id from question where id = ${input.questionId}`)).rows[0];
  if (q) await requireLatestReading(tx, q.project_id, q.run_id);
  const rows = (
    await tx.execute<{ version: number }>(sql`update question set answer = ${input.said}, answered_by = app.user_id(), answered_at = now(), version = version + 1, updated_at = now()
                                               where id = ${input.questionId} and version = ${input.version} and status = 'open' returning version`)
  ).rows;
  await expectUpdated(tx, rows, 'question', input.questionId);
}

/**
 * Opens an answered question again. What was said stays beside it, with who said it and when, until there is another answer; the
 * document that held the answer stays among the project's papers and is no source of the next reading (`queueReading`).
 */
export async function reopenQuestion(tx: Tx, input: { questionId: string; version: number }): Promise<void> {
  const q = (await tx.execute<{ project_id: string; run_id: string }>(sql`select project_id, run_id from question where id = ${input.questionId}`)).rows[0];
  if (q) await requireLatestReading(tx, q.project_id, q.run_id);
  const rows = (
    await tx.execute<{ version: number }>(sql`update question set status = 'open', answer_document_id = null, version = version + 1, updated_at = now()
                                               where id = ${input.questionId} and version = ${input.version} and status = 'answered' returning version`)
  ).rows;
  await expectUpdated(tx, rows, 'question', input.questionId);
}

/** Resolves an issue or sets it aside with a note, or opens it again. */
export async function setFinding(tx: Tx, input: { findingId: string; version: number; status: FindingStatus; note?: string | undefined }): Promise<{ version: number }> {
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
}
