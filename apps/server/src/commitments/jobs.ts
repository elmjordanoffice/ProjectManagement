/**
 * Deputy's daily-use jobs: a progress draft from an owner's comments, and the difficult topic of a
 * meeting brief. Each acts as the person who asked, under row-level security, and records only
 * usage and outcome, never the text sent or received.
 */
import { sql, withContext, type Db } from '@almodeer/db';
import { AiError, chooseTopic, DAILY_PROMPT_VERSIONS, draftProgress, type AiSetup, type Usage } from '@almodeer/ai';
import { briefItemKey } from '@almodeer/domain';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { composeMeetingBrief, hasItems, readBrief, type StoredTopic } from './brief';
import { loadCommitments, myEvidence } from './load';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });
type Ready = Extract<AiSetup, { available: true }>;

const usageSet = (usage: Usage) =>
  sql`input_tokens = input_tokens + ${usage.inputTokens}, output_tokens = output_tokens + ${usage.outputTokens},
      cache_read_tokens = cache_read_tokens + ${usage.cacheReadTokens}, cache_write_tokens = cache_write_tokens + ${usage.cacheWriteTokens}`;

/** Records why a draft or topic stopped: a short code the app explains, never the model's text. */
export async function failDailyJob(db: Db, job: ClaimedJob, code: string): Promise<void> {
  await withContext(db, asJob(job), (tx) =>
    job.kind === 'draft_progress'
      ? tx.execute(sql`update progress_draft set status = 'failed', error_code = ${code}, updated_at = now(), version = version + 1
                       where id = ${job.subject_id} and status in ('queued', 'running')`)
      : tx.execute(sql`update meeting_brief set topic_status = 'failed', topic_error = ${code}, updated_at = now(), version = version + 1
                       where id = ${job.subject_id} and topic_status in ('queued', 'running')`),
  );
}

/** Runs one of Deputy's daily-use jobs. `today` is the pinned date in development and tests. */
export async function runDailyJob(db: Db, ai: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  try {
    if (job.kind === 'draft_progress') return await progress(db, ai, job, today);
    return await topic(db, ai, job, today);
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failDailyJob(db, job, error.code);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

async function stopped(db: Db, job: ClaimedJob, code: string): Promise<JobOutcome> {
  await failDailyJob(db, job, code);
  return { outcome: 'failed', error: `run.${code}` };
}

/**
 * Drafts the owner's progress from their comments since their last check-in. If they checked in
 * or wrote again since it was asked for, the evidence changed: the draft no longer applies.
 */
async function progress(db: Db, setup: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  const draft = (
    await withContext(db, asJob(job), (tx) =>
      tx.execute<{ project_id: string; task_id: string; person_id: string; evidence_key: string; status: string }>(
        sql`select project_id, task_id, person_id, evidence_key, status from progress_draft where id = ${job.subject_id}`,
      ),
    )
  ).rows[0];
  if (!draft) return { outcome: 'failed', error: 'run.not_found' };
  if (draft.status === 'succeeded' || draft.status === 'failed') return DONE;
  if (!setup.available) return stopped(db, job, 'not_configured');
  const ai: Ready = setup;

  const loaded = await withContext(db, asJob(job), async (tx) => {
    await tx.execute(sql`update progress_draft set status = 'running', updated_at = now() where id = ${job.subject_id}`);
    const data = await loadCommitments(tx, draft.project_id, job.requested_by, today);
    if (!data) return null;
    const evidence = (await myEvidence(tx, data, draft.person_id, draft.task_id))[0];
    if (!evidence || evidence.key !== draft.evidence_key) return null;
    const task = data.snapshot.tasks.find((t) => t.id === draft.task_id)!;
    const commitment = data.commitments.find((c) => c.taskId === draft.task_id)!;
    const names = new Map(data.snapshot.tasks.map((t) => [t.id, t.name]));
    return {
      task: {
        name: task.name,
        start: task.start,
        finish: task.finish,
        due: commitment.due,
        percentComplete: task.percentComplete,
        status: task.status,
        waitsOn: commitment.waitsOn.map((id) => names.get(id) ?? ''),
      },
      last: evidence.last ? { confidence: evidence.last.confidence, percent: evidence.last.percent, note: evidence.last.note, checkedOn: evidence.last.checkedOn } : null,
      comments: evidence.comments,
    };
  });
  if (!loaded) return stopped(db, job, 'evidence_changed');

  const out = await draftProgress(ai.provider, loaded, { effort: ai.effort });
  await withContext(db, asJob(job), (tx) =>
    out.result.ok
      ? tx.execute(sql`update progress_draft set status = 'succeeded', percent = ${out.result.value.percent}, note = ${out.result.value.note},
                         cited = ${sql.param(out.result.value.cited)}::uuid[], model = ${out.model}, prompt_version = ${DAILY_PROMPT_VERSIONS.draft_progress},
                         ${usageSet(out.usage)}, updated_at = now(), version = version + 1
                       where id = ${job.subject_id} and status = 'running'`)
      : tx.execute(sql`update progress_draft set status = 'failed', error_code = ${out.result.code}, model = ${out.model},
                         prompt_version = ${DAILY_PROMPT_VERSIONS.draft_progress}, ${usageSet(out.usage)}, updated_at = now(), version = version + 1
                       where id = ${job.subject_id} and status = 'running'`),
  );
  return out.result.ok ? DONE : { outcome: 'failed', error: `check.${out.result.code}` };
}

/** Deputy's choice of the one difficult topic, from the brief as it stands now. */
async function topic(db: Db, setup: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  const row = await withContext(db, asJob(job), (tx) => readBrief(tx, job.subject_id));
  if (!row) return { outcome: 'failed', error: 'run.not_found' };
  if (row.topic_status !== 'queued' && row.topic_status !== 'running') return DONE;
  if (!setup.available) return stopped(db, job, 'not_configured');
  const ai: Ready = setup;

  const composed = await withContext(db, asJob(job), async (tx) => {
    await tx.execute(sql`update meeting_brief set topic_status = 'running', updated_at = now() where id = ${job.subject_id}`);
    return composeMeetingBrief(tx, row, job.requested_by, today);
  });
  if (!composed) return stopped(db, job, 'not_allowed');
  if (!hasItems(composed.content)) return stopped(db, job, 'nothing_to_choose');

  const out = await chooseTopic(ai.provider, composed.topicInput, row.topic_language ?? 'en', { effort: ai.effort });
  // The chosen item is kept by what it is, so the page still finds it after the brief is sorted again.
  const stored: StoredTopic | null = out.result.ok ? { ...out.result.value, item: briefItemKey(composed.content, out.result.value.ref) ?? undefined } : null;
  await withContext(db, asJob(job), (tx) =>
    out.result.ok
      ? tx.execute(sql`update meeting_brief set topic_status = 'succeeded', topic = ${JSON.stringify(stored)}::jsonb,
                         topic_fingerprint = ${composed.fingerprint}, topic_model = ${out.model}, topic_prompt_version = ${DAILY_PROMPT_VERSIONS.brief_topic},
                         ${usageSet(out.usage)}, updated_at = now(), version = version + 1
                       where id = ${job.subject_id} and topic_status = 'running'`)
      : tx.execute(sql`update meeting_brief set topic_status = 'failed', topic_error = ${out.result.code}, topic_model = ${out.model},
                         topic_prompt_version = ${DAILY_PROMPT_VERSIONS.brief_topic}, ${usageSet(out.usage)}, updated_at = now(), version = version + 1
                       where id = ${job.subject_id} and topic_status = 'running'`),
  );
  return out.result.ok ? DONE : { outcome: 'failed', error: `check.${out.result.code}` };
}
