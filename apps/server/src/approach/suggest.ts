/**
 * Deputy suggests how the work will run (docs/delivery-and-agile.md sections 4.4 and 18): once the
 * contract is read, with Deputy on, a `suggest_approach` job runs as the project manager. Deputy
 * reads the contract's passages and the reading's proposed facts and suggests Step by step, Sprints
 * or Mixed in at most two sentences, each citing passages; packages/ai checks every quote word for
 * word and drops a sentence that fails. The answer waits for the project manager, who chooses; Deputy
 * never does. The job records usage and outcome only, and writes its row to What Deputy did with the
 * checked answer as it was shown: the sentences, and their quotes as passage ids with offsets.
 *
 * It runs again only when a new contract or annex is read, and not once the approach is chosen. A
 * project made before the approach had any effect, with no one recorded as creating it, reads as Step
 * by step and is asked nothing (decision E42).
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { AiError, APPROACH_PROMPT_VERSION, NO_USAGE, renderDocuments, suggestApproach, type AiSetup } from '@almodeer/ai';
import { itemTitle, parseItem, type ContractItemKind } from '@almodeer/domain';
import { approachLine, approachName, type Locale } from '@almodeer/i18n';
import { recordAction, type Sent } from '../living/actions';
import { backoff, loadDocuments, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

/** The facts the suggestion is given, by reference: what the contract says is delivered, when, and how it is accepted and paid. */
const FACT_KINDS: readonly ContractItemKind[] = ['milestone', 'deliverable', 'acceptance_criterion', 'payment_term'];

/** What a suggestion keeps in its job's payload: the reading it follows and the contract and annexes it read, by id only. */
interface SuggestPayload {
  run: string;
  documents: string[];
  language: Locale;
}

/** A quote a kept sentence rests on: its passage and where the quote sits in it. Never the words of the passage. */
export interface StoredQuote {
  passageId: string;
  start: number;
  end: number;
}

/**
 * The checked answer as What Deputy did keeps it, and the card shows it: each sentence in the language
 * the job ran in, and in both, so each manager reads it in their own. A suggestion made before both
 * were asked for has the first alone.
 */
export interface ApproachProposal {
  approach: 'predictive' | 'agile' | 'hybrid';
  sentences: { text: string; texts?: { en: string; ar: string }; quotes: StoredQuote[] }[];
  kept: number;
  dropped: number;
}

/**
 * After a reading succeeds: queues a suggestion as the project's project manager, with Deputy on,
 * while the approach is not chosen, and only when the reading holds a contract or annex the last
 * suggestion did not read. Safe to repeat: one suggestion is queued or running at a time.
 */
export async function queueSuggestion(db: Db, ai: AiSetup, readingJob: ClaimedJob): Promise<boolean> {
  if (!ai.available) return false;
  const found = await withContext(db, asJob(readingJob), async (tx) => {
    const run = (
      await tx.execute<{ project_id: string; status: string }>(sql`select project_id, status from extraction_run where id = ${readingJob.subject_id}`)
    ).rows[0];
    if (run?.status !== 'succeeded') return null;
    const project = (
      await tx.execute<{ chosen: boolean; manager: string | null }>(
        sql`select p.approach_chosen_at is not null or p.created_by is null as chosen,
                   (select pm.user_id from project_member pm where pm.project_id = p.id and pm.role = 'manager' order by pm.created_at limit 1) as manager
            from project p where p.id = ${run.project_id}`,
      )
    ).rows[0];
    if (!project || project.chosen || !project.manager) return null;
    const documents = (
      await tx.execute<{ id: string }>(
        sql`select d.id from extraction_run r join source_document d on d.id = any(r.document_ids)
            where r.id = ${readingJob.subject_id} and d.kind in ('contract', 'annex') order by d.id`,
      )
    ).rows.map((r) => r.id);
    if (documents.length === 0) return null;
    return { projectId: run.project_id, manager: project.manager, documents };
  });
  if (!found) return false;
  return withContext(db, { userId: found.manager, orgId: readingJob.org_id }, async (tx) => {
    // The suggestion runs as the project manager, so it is queued as them and reads as they read.
    const last = (
      await tx.execute<{ documents: string[] | null }>(
        sql`select array(select jsonb_array_elements_text(payload->'documents') order by 1) as documents from job
            where kind = 'suggest_approach' and subject_id = ${found.projectId} and status <> 'failed' order by created_at desc limit 1`,
      )
    ).rows[0];
    if (last && found.documents.every((id) => last.documents?.includes(id))) return false;
    const language = (await tx.execute<{ locale: Locale }>(sql`select locale from app_user where id = app.user_id()`)).rows[0]?.locale ?? 'en';
    const payload: SuggestPayload = { run: readingJob.subject_id, documents: found.documents, language };
    const queued = await tx.execute(
      sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
          values (app.uuidv7(), ${readingJob.org_id}, 'suggest_approach', ${found.projectId}, app.user_id(), ${JSON.stringify(payload)}::jsonb)
          on conflict (subject_id) where kind = 'suggest_approach' and status in ('queued', 'running') do nothing returning id`,
    );
    return queued.rows.length > 0;
  });
}

async function log(
  tx: Tx,
  job: ClaimedJob,
  r: { model: string | null; input: unknown; ok: boolean; error: string | null; kept: number; dropped: number; usage: Sent['usage']; proposal?: ApproachProposal },
) {
  await recordAction(tx, {
    jobId: job.id,
    projectId: job.subject_id,
    task: 'suggest_approach',
    subjectType: 'project',
    subjectId: job.subject_id,
    model: r.model,
    promptVersion: APPROACH_PROMPT_VERSION,
    input: r.input,
    status: r.ok ? 'succeeded' : 'failed',
    error: r.error,
    kept: r.kept,
    dropped: r.dropped,
    usage: r.usage ?? NO_USAGE,
    proposal: r.proposal,
  });
}

/** Records a suggestion that stopped, with what it sent if it had asked. */
export async function failApproachJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), (tx) => log(tx, job, { model: sent.model ?? null, input: sent.input, ok: false, error: code, kept: 0, dropped: 0, usage: sent.usage }));
}

/** What the suggestion is given: the reading's documents with their passages, its proposed facts by reference, and the approaches in words. */
async function loadInput(tx: Tx, job: ClaimedJob) {
  const payload = (await tx.execute<{ payload: SuggestPayload }>(sql`select payload from job where id = ${job.id}`)).rows[0]?.payload;
  const project = (await tx.execute<{ chosen: boolean }>(sql`select approach_chosen_at is not null as chosen from project where id = ${job.subject_id}`)).rows[0];
  if (!payload || !project || project.chosen) return null;
  const run = (
    await tx.execute<{ document_ids: string[] }>(sql`select document_ids::text[] from extraction_run where id = ${payload.run} and status = 'succeeded'`)
  ).rows[0];
  if (!run) return null;
  const { documents, ready } = await loadDocuments(tx, run.document_ids);
  if (!ready) return null;
  const facts = (
    await tx.execute<{ kind: ContractItemKind; fields: unknown }>(
      sql`select kind, fields from contract_item where run_id = ${payload.run} and kind::text = any(${sql.param(FACT_KINDS)}::text[]) and review_status <> 'rejected'
          order by array_position(${sql.param(FACT_KINDS)}::text[], kind::text), ordinal`,
    )
  ).rows;
  const language = payload.language === 'ar' ? 'ar' : 'en';
  return {
    documents,
    language,
    input: {
      facts: facts.map((f, i) => ({ ref: `F${i + 1}`, kind: f.kind, text: itemTitle(parseItem(f.kind, f.fields)) })),
      approaches: (['predictive', 'agile', 'hybrid'] as const).map((approach) => {
        const word = approach === 'predictive' ? 'step_by_step' : approach === 'agile' ? 'sprints' : 'mixed';
        return { approach, name: approachName(language, word), line: approachLine(language, word) };
      }),
    },
  } as const;
}

export async function runApproachJob(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failApproachJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const loaded = await withContext(db, asJob(job), (tx) => loadInput(tx, job));
    // Chosen meanwhile, or its reading replaced: nothing is asked, so nothing is logged.
    if (!loaded) return DONE;
    const rendered = renderDocuments(loaded.documents);
    Object.assign(sent, { input: { documents: rendered.text, ...loaded.input }, model: ai.provider.model });
    const out = await suggestApproach(ai.provider, rendered, loaded.input, loaded.language, { effort: ai.effort });
    Object.assign(sent, { usage: out.usage, model: out.model });
    await withContext(db, asJob(job), async (tx) => {
      if (!out.result.ok) {
        await log(tx, job, { model: out.model, input: sent.input, ok: false, error: out.result.code, kept: 0, dropped: out.result.dropped, usage: out.usage });
        return;
      }
      const v = out.result.value;
      const proposal: ApproachProposal = {
        approach: v.approach,
        sentences: v.sentences.map((s) => ({ text: s.text, texts: s.texts, quotes: s.quotes.map((q) => ({ passageId: q.passageId, start: q.start, end: q.end })) })),
        kept: v.kept,
        dropped: v.dropped,
      };
      await log(tx, job, { model: out.model, input: sent.input, ok: true, error: null, kept: v.kept, dropped: v.dropped, usage: out.usage, proposal });
    });
    return out.result.ok ? DONE : { outcome: 'failed', error: `check.${out.result.code}` };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failApproachJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}
