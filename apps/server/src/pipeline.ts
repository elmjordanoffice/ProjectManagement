/**
 * Background work on documents (docs/architecture.md section 6). Each job acts as the person who
 * asked for it, under row-level security, and each step commits its results with the step it
 * reached, so a job that stops resumes from the last completed step.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { parseDocument } from '@almodeer/documents';
import {
  AiError,
  askQuestions,
  extractContract,
  findIssues,
  itemKey,
  renderDocuments,
  type AiSetup,
  type Rejection,
  type SourceDocument,
  type Usage,
  type VerifiedCitation,
  type VerifiedFinding,
  type VerifiedItem,
} from '@almodeer/ai';
import type { AnyItem, ConfirmationReason, ContractItemKind, DocumentKind, ReviewStatus } from '@almodeer/domain';
import type { schema } from '@almodeer/db';
import type { FileStore } from './files';
import { recordAction, supersedeEarlier } from './living/actions';

export type ClaimedJob = {
  id: string;
  org_id: string;
  kind: schema.JobKind;
  subject_id: string;
  requested_by: string;
  attempts: number;
};

export type JobOutcome = { outcome: 'done' } | { outcome: 'retry'; error: string; delaySeconds: number } | { outcome: 'failed'; error: string };

/** Attempts before a job that keeps failing is given up. */
export const MAX_ATTEMPTS = 4;

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

/** Waits longer after each failed attempt: 30 s, 60 s, 120 s. */
export const backoff = (attempts: number) => 30 * 2 ** Math.max(0, attempts - 1);

// ---------------------------------------------------------------------------------------------
// Parsing an upload into text and passages.

export async function runParse(db: Db, files: FileStore, job: ClaimedJob): Promise<JobOutcome> {
  const doc = await withContext(db, asJob(job), async (tx) => {
    const rows = await tx.execute<{ file_key: string | null; status: string }>(sql`select file_key, status from source_document where id = ${job.subject_id}`);
    return rows.rows[0];
  });
  if (!doc) return { outcome: 'failed', error: 'document.not_found' };
  if (doc.status === 'parsed' || doc.status === 'refused') return DONE;
  if (!doc.file_key) return { outcome: 'failed', error: 'document.no_file' };

  await withContext(db, asJob(job), (tx) => tx.execute(sql`update source_document set status = 'parsing', updated_at = now() where id = ${job.subject_id}`));
  const result = await parseDocument(await files.get(doc.file_key));

  await withContext(db, asJob(job), async (tx) => {
    if (!result.ok) {
      await tx.execute(sql`update source_document set status = 'refused', refusal_reason = ${result.refused},
                             refusal_pages = ${sql.param(result.pages ?? [])}::int[], parsed_at = now(), updated_at = now(), version = version + 1
                           where id = ${job.subject_id}`);
      return;
    }
    await tx.execute(sql`insert into document_text (document_id, org_id, text, page_starts)
                         values (${job.subject_id}, ${job.org_id}, ${result.text}, ${sql.param(result.pageStarts)}::int[])`);
    const p = result.passages;
    for (let i = 0; i < p.length; i += 500) {
      const batch = p.slice(i, i + 500);
      await tx.execute(sql`insert into passage (id, org_id, document_id, ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset)
        select app.uuidv7(), ${job.org_id}, ${job.subject_id}, x.* from unnest(
          ${sql.param(batch.map((x) => x.ordinal))}::int[], ${sql.param(batch.map((x) => x.pageStart))}::int[], ${sql.param(batch.map((x) => x.pageEnd))}::int[],
          ${sql.param(batch.map((x) => x.clauseRef))}::text[], ${sql.param(batch.map((x) => x.heading))}::text[], ${sql.param(batch.map((x) => x.text))}::text[],
          ${sql.param(batch.map((x) => x.start))}::int[], ${sql.param(batch.map((x) => x.end))}::int[]) as x`);
    }
    await tx.execute(sql`update source_document set status = 'parsed', page_count = ${result.pageCount}, language = ${result.language},
                           parsed_at = now(), updated_at = now(), version = version + 1
                         where id = ${job.subject_id}`);
  });
  return DONE;
}

/** After the last attempt, the document is marked as failed so the PM sees it and can upload it again. */
export async function markParseFailed(db: Db, job: ClaimedJob): Promise<void> {
  await withContext(db, asJob(job), (tx) =>
    tx.execute(sql`update source_document set status = 'failed', updated_at = now(), version = version + 1 where id = ${job.subject_id} and status in ('uploaded', 'parsing')`),
  );
}

// ---------------------------------------------------------------------------------------------
// Reading documents into facts, findings and questions.

type Step = 'extract' | 'issues' | 'questions' | 'done';

type RunRow = {
  project_id: string;
  status: string;
  step: Step;
  document_ids: string[];
  language: 'en' | 'ar';
};

/** The documents of a reading with their passages, in the run's order. */
async function loadDocuments(tx: Tx, ids: string[]): Promise<{ documents: SourceDocument[]; ready: boolean }> {
  const docs = (
    await tx.execute<{ id: string; title: string; kind: DocumentKind; language: 'en' | 'ar'; status: string }>(
      sql`select id, title, kind, language, status from source_document where id = any(${sql.param(ids)}::uuid[])`,
    )
  ).rows;
  const passages = (
    await tx.execute<{ id: string; document_id: string; clause_ref: string | null; heading: string | null; page_start: number; text: string }>(
      sql`select id, document_id, clause_ref, heading, page_start, text from passage where document_id = any(${sql.param(ids)}::uuid[]) order by document_id, ordinal`,
    )
  ).rows;
  const byId = new Map(docs.map((d) => [d.id, d]));
  const ready = ids.every((id) => byId.get(id)?.status === 'parsed');
  // The run's order, so the same documents always render the same way and steps agree on passage ids.
  const documents = ids.flatMap((id) => {
    const d = byId.get(id);
    if (!d) return [];
    return [
      {
        id: d.id,
        title: d.title,
        kind: d.kind,
        language: d.language,
        passages: passages.filter((p) => p.document_id === id).map((p) => ({ id: p.id, clauseRef: p.clause_ref, heading: p.heading, pageStart: p.page_start, text: p.text })),
      },
    ];
  });
  return { documents, ready };
}

interface StoredCitation {
  passageId: string;
  documentId: string;
  quote: string;
  start: number;
  end: number;
}

/** What the extraction step stored, as the later steps describe it to the model. */
async function loadItems(tx: Tx, runId: string): Promise<VerifiedItem[]> {
  const rows = (
    await tx.execute<{ kind: ContractItemKind; fields: unknown; needs_confirmation: ConfirmationReason | null; citations: StoredCitation[] }>(
      sql`select ci.kind, coalesce(ci.extracted_fields, ci.fields) as fields, ci.needs_confirmation,
                 coalesce(json_agg(json_build_object('passageId', c.passage_id, 'documentId', p.document_id, 'quote', c.quote, 'start', c.start_offset, 'end', c.end_offset)
                                   order by c.start_offset) filter (where c.id is not null), '[]') as citations
          from contract_item ci
          left join citation c on c.subject_type = 'contract_item' and c.subject_id = ci.id
          left join passage p on p.id = c.passage_id
          where ci.run_id = ${runId} group by ci.id order by ci.ordinal`,
    )
  ).rows;
  return rows.map((r) => ({ kind: r.kind, fields: r.fields, citations: r.citations, needsConfirmation: r.needs_confirmation }) as VerifiedItem);
}

async function loadFindings(tx: Tx, runId: string): Promise<VerifiedFinding[]> {
  const rows = (
    await tx.execute<{ kind: VerifiedFinding['kind']; severity: VerifiedFinding['severity']; title: string; explanation: string }>(
      sql`select kind, severity, title, explanation from finding where run_id = ${runId} order by ordinal`,
    )
  ).rows;
  return rows.map((r) => ({ ...r, citations: [] }));
}

async function insertCitations(tx: Tx, job: ClaimedJob, projectId: string, type: 'contract_item' | 'finding' | 'question', subjectId: string, citations: VerifiedCitation[]) {
  for (const c of citations) {
    await tx.execute(sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
                         values (app.uuidv7(), ${job.org_id}, ${projectId}, ${type}, ${subjectId}, ${c.passageId}, ${c.quote}, ${c.start}, ${c.end})`);
  }
}

async function insertRejections(tx: Tx, job: ClaimedJob, projectId: string, rejected: Rejection[]) {
  for (const r of rejected) {
    await tx.execute(sql`insert into extraction_rejection (id, org_id, project_id, run_id, subject, reason, raw)
                         values (app.uuidv7(), ${job.org_id}, ${projectId}, ${job.subject_id}, ${r.subject}, ${r.reason}, ${JSON.stringify(r.raw ?? null)}::jsonb)`);
  }
}

/**
 * Logs the reading in what Deputy did, with its totals over every step: what it kept (facts,
 * issues and questions) and what failed verification. `input` is the documents as rendered for
 * Deputy, fingerprinted and never stored; undefined when Deputy was never asked.
 */
async function logReading(tx: Tx, job: ClaimedJob, input: string | undefined, status: 'succeeded' | 'failed', error: string | null) {
  const run = (
    await tx.execute<{
      project_id: string; model: string | null; prompt_versions: Record<string, string>; input_tokens: number; output_tokens: number;
      cache_read_tokens: number; cache_write_tokens: number; kept: number; dropped: number;
    }>(sql`select r.project_id, r.model, r.prompt_versions, r.input_tokens, r.output_tokens, r.cache_read_tokens, r.cache_write_tokens,
                  (select count(*)::int from contract_item i where i.run_id = r.id) + (select count(*)::int from finding f where f.run_id = r.id)
                    + (select count(*)::int from question q where q.run_id = r.id) as kept,
                  (select count(*)::int from extraction_rejection x where x.run_id = r.id) as dropped
           from extraction_run r where r.id = ${job.subject_id}`)
  ).rows[0]!;
  await recordAction(tx, {
    jobId: job.id,
    projectId: run.project_id,
    task: 'read_documents',
    subjectType: 'extraction_run',
    subjectId: job.subject_id,
    model: run.model,
    promptVersion: Object.values(run.prompt_versions ?? {}).join('+') || null,
    input,
    status,
    error,
    kept: run.kept,
    dropped: run.dropped,
    usage: { inputTokens: run.input_tokens, outputTokens: run.output_tokens, cacheReadTokens: run.cache_read_tokens, cacheWriteTokens: run.cache_write_tokens },
  });
  // The facts are read from the latest reading, so a reading that succeeds replaces the earlier ones.
  if (status === 'succeeded') await supersedeEarlier(tx, job.id, 'project');
}

async function recordStep(tx: Tx, runId: string, next: Step, model: string, effort: string, usage: Usage) {
  await tx.execute(sql`update extraction_run set step = ${next}, model = ${model}, effort = ${effort},
                         input_tokens = input_tokens + ${usage.inputTokens}, output_tokens = output_tokens + ${usage.outputTokens},
                         cache_read_tokens = cache_read_tokens + ${usage.cacheReadTokens}, cache_write_tokens = cache_write_tokens + ${usage.cacheWriteTokens},
                         status = ${next === 'done' ? 'succeeded' : 'running'}, finished_at = ${next === 'done' ? sql`now()` : null},
                         updated_at = now(), version = version + 1
                       where id = ${runId}`);
}

interface PriorReview {
  status: ReviewStatus;
  fields: unknown;
  rejectionReason: string | null;
  note: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
}

/**
 * The PM's decisions on the project's previous reading, by what was read. Reading again (after
 * answering questions, say) keeps every decision whose item is read the same way again.
 */
async function priorReviews(tx: Tx, projectId: string, runId: string): Promise<Map<string, PriorReview>> {
  const rows = (
    await tx.execute<{
      kind: ContractItemKind; read: unknown; fields: unknown; review_status: ReviewStatus; rejection_reason: string | null;
      review_note: string | null; reviewed_by: string | null; reviewed_at: Date | null;
    }>(sql`select ci.kind, coalesce(ci.extracted_fields, ci.fields) as read, ci.fields, ci.review_status, ci.rejection_reason, ci.review_note, ci.reviewed_by, ci.reviewed_at
           from contract_item ci
           where ci.review_status <> 'proposed' and ci.run_id = (
             select r.id from extraction_run r where r.project_id = ${projectId} and r.status = 'succeeded' and r.id <> ${runId}
             order by r.finished_at desc nulls last limit 1)`)
  ).rows;
  return new Map(
    rows.map((r) => [
      itemKey({ kind: r.kind, fields: r.read } as AnyItem),
      { status: r.review_status, fields: r.fields, rejectionReason: r.rejection_reason, note: r.review_note, reviewedBy: r.reviewed_by, reviewedAt: r.reviewed_at },
    ]),
  );
}

async function storeItems(tx: Tx, job: ClaimedJob, run: RunRow, items: VerifiedItem[], answerDocs: Set<string>) {
  const prior = await priorReviews(tx, run.project_id, job.subject_id);
  for (const [i, item] of items.entries()) {
    const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
    const origin = item.citations.some((c) => answerDocs.has(c.documentId)) ? 'answered' : 'extracted';
    const p = prior.get(itemKey(item));
    const corrected = p?.status === 'corrected';
    await tx.execute(sql`insert into contract_item (id, org_id, project_id, run_id, kind, ordinal, fields, extracted_fields, origin, review_status,
                           needs_confirmation, rejection_reason, review_note, reviewed_by, reviewed_at)
                         values (${id}, ${job.org_id}, ${run.project_id}, ${job.subject_id}, ${item.kind}, ${i},
                           ${JSON.stringify(corrected ? p.fields : item.fields)}::jsonb, ${corrected ? JSON.stringify(item.fields) : null}::jsonb,
                           ${origin}, ${p?.status ?? 'proposed'}, ${item.needsConfirmation}, ${p?.rejectionReason ?? null}, ${p?.note ?? null},
                           ${p?.reviewedBy ?? null}, ${p?.reviewedAt ?? null})`);
    await insertCitations(tx, job, run.project_id, 'contract_item', id, item.citations);
  }
}

/** Runs the reading's remaining steps. Each step's results and the step reached are committed together. */
export async function runReading(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const run = await withContext(db, asJob(job), async (tx) => {
    const rows = await tx.execute<RunRow>(sql`select project_id, status, step, document_ids, language from extraction_run where id = ${job.subject_id}`);
    return rows.rows[0];
  });
  if (!run) return { outcome: 'failed', error: 'run.not_found' };
  if (run.status === 'succeeded' || run.status === 'failed') return DONE;
  if (!ai.available) {
    await failRun(db, job, 'not_configured');
    return { outcome: 'failed', error: 'ai.not_configured' };
  }

  const loaded = await withContext(db, asJob(job), async (tx) => {
    await tx.execute(sql`update extraction_run set status = 'running', started_at = coalesce(started_at, now()), updated_at = now() where id = ${job.subject_id}`);
    return loadDocuments(tx, run.document_ids);
  });
  if (!loaded.ready) {
    await failRun(db, job, 'document_not_ready');
    return { outcome: 'failed', error: 'run.document_not_ready' };
  }
  const rendered = renderDocuments(loaded.documents);
  const answerDocs = new Set(loaded.documents.filter((d) => d.kind === 'answer').map((d) => d.id));
  const settings = { effort: ai.effort };
  const projectId = run.project_id;

  try {
    let step = run.step;
    while (step !== 'done') {
      if (step === 'extract') {
        const result = await extractContract(ai.provider, rendered, settings);
        await withContext(db, asJob(job), async (tx) => {
          await storeItems(tx, job, run, result.results, answerDocs);
          await insertRejections(tx, job, projectId, result.rejected);
          await recordStep(tx, job.subject_id, 'issues', result.model, ai.effort, result.usage);
        });
        step = 'issues';
      } else if (step === 'issues') {
        const items = await withContext(db, asJob(job), (tx) => loadItems(tx, job.subject_id));
        const result = await findIssues(ai.provider, rendered, items, run.language, settings);
        await withContext(db, asJob(job), async (tx) => {
          for (const [i, f] of result.results.entries()) {
            const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
            await tx.execute(sql`insert into finding (id, org_id, project_id, run_id, ordinal, kind, severity, title, explanation)
                                 values (${id}, ${job.org_id}, ${projectId}, ${job.subject_id}, ${i}, ${f.kind}, ${f.severity}, ${f.title.slice(0, 300)}, ${f.explanation.slice(0, 2000)})`);
            await insertCitations(tx, job, projectId, 'finding', id, f.citations);
          }
          await insertRejections(tx, job, projectId, result.rejected);
          await recordStep(tx, job.subject_id, 'questions', result.model, ai.effort, result.usage);
        });
        step = 'questions';
      } else {
        const [items, findings] = await withContext(db, asJob(job), async (tx) => [await loadItems(tx, job.subject_id), await loadFindings(tx, job.subject_id)] as const);
        const result = await askQuestions(ai.provider, rendered, items, findings, run.language, settings);
        await withContext(db, asJob(job), async (tx) => {
          for (const [i, q] of result.results.entries()) {
            const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
            await tx.execute(sql`insert into question (id, org_id, project_id, run_id, ordinal, text, why)
                                 values (${id}, ${job.org_id}, ${projectId}, ${job.subject_id}, ${i}, ${q.question.slice(0, 1000)}, ${q.why.slice(0, 1000)})`);
            await insertCitations(tx, job, projectId, 'question', id, q.citations);
          }
          await insertRejections(tx, job, projectId, result.rejected);
          await recordStep(tx, job.subject_id, 'done', result.model, ai.effort, result.usage);
          await logReading(tx, job, rendered.text, 'succeeded', null);
        });
        step = 'done';
      }
    }
    return DONE;
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failRun(db, job, error.code, rendered.text);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

/**
 * Records why a reading stopped: a short code the app explains, never the model's text. `asked` is
 * the documents as sent, when Deputy was asked and failed. Otherwise the documents count as sent only
 * when an earlier step was answered; a reading that never reached Deputy logs no fingerprint.
 */
export async function failRun(db: Db, job: ClaimedJob, code: string, asked?: string): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const stopped = (
      await tx.execute<{ document_ids: string[]; model: string | null }>(sql`update extraction_run set status = 'failed', error_code = ${code}, finished_at = now(),
                                                                              updated_at = now(), version = version + 1
                                                                            where id = ${job.subject_id} and status in ('queued', 'running') returning document_ids, model`)
    ).rows[0];
    if (!stopped) return;
    const input = asked ?? (stopped.model ? renderDocuments((await loadDocuments(tx, stopped.document_ids)).documents).text : undefined);
    await logReading(tx, job, input, 'failed', code);
  });
}
