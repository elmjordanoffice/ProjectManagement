/**
 * Deputy's background work on the plan set: filling the judgement sections of a drafted plan, the
 * second opinion on a version, and the two kickoff drafts. Each job acts as the person who asked
 * for it, under row-level security, and records only usage and outcome on its run, never the text
 * sent or received.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import {
  AiError,
  challengePlan,
  draftClientEmail,
  draftKickoffOutline,
  draftPlan,
  PLANNING_PROMPT_VERSIONS,
  NO_USAGE,
  renderBrief,
  renderPlan,
  type AiSetup,
  type Usage,
} from '@almodeer/ai';
import { checkPlan, parsePlanContent, summarisePlan, type KickoffDraftKind, type PlanKind } from '@almodeer/domain';
import { recordAction, recordEvent, type ActionRecord, type Sent } from '../living/actions';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { loadBrief, newEntryId } from './brief';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

type RunRow = {
  project_id: string;
  status: string;
  document_id: string | null;
  plan_version_id: string | null;
  seen_version: number | null;
  kickoff_kind: KickoffDraftKind | null;
  language: 'en' | 'ar';
  plan_kind: PlanKind | null;
};

async function loadRun(tx: Tx, runId: string): Promise<RunRow | undefined> {
  const rows = await tx.execute<RunRow>(
    sql`select r.project_id, r.status, r.document_id, r.plan_version_id, r.seen_version, r.kickoff_kind, r.language, d.kind as plan_kind
        from plan_run r left join plan_document d on d.id = r.document_id where r.id = ${runId}`,
  );
  return rows.rows[0];
}

async function finishRun(tx: Tx, runId: string, model: string, effort: string, promptVersion: string, usage: Usage) {
  await tx.execute(sql`update plan_run set status = 'succeeded', model = ${model}, effort = ${effort}, prompt_version = ${promptVersion},
                         input_tokens = input_tokens + ${usage.inputTokens}, output_tokens = output_tokens + ${usage.outputTokens},
                         cache_read_tokens = cache_read_tokens + ${usage.cacheReadTokens}, cache_write_tokens = cache_write_tokens + ${usage.cacheWriteTokens},
                         finished_at = now(), updated_at = now(), version = version + 1
                       where id = ${runId}`);
}

type JobTask = Extract<ActionRecord['task'], 'draft_plan' | 'challenge_plan' | 'draft_kickoff'>;

/** What a plan-set job is about in the log of what Deputy did: the run, or for a kickoff draft the draft itself. */
async function logPlanJob(
  tx: Tx,
  job: ClaimedJob,
  r: Pick<ActionRecord, 'model' | 'promptVersion' | 'input' | 'status' | 'error' | 'kept' | 'dropped' | 'usage'> & { projectId: string; kickoffDraftId?: string | null },
): Promise<void> {
  const { kickoffDraftId, ...rest } = r;
  await recordAction(tx, {
    jobId: job.id,
    task: job.kind as JobTask,
    ...(kickoffDraftId ? { subjectType: 'kickoff_draft', subjectId: kickoffDraftId } : { subjectType: 'plan_run', subjectId: job.subject_id }),
    ...rest,
  });
}

/**
 * Records why a run stopped: a short code the app explains, never the model's text. `sent` is what
 * the job sent to Deputy, when it stopped after asking.
 */
export async function failPlanRun(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const run = (
      await tx.execute<{ project_id: string; model: string | null; prompt_version: string | null; kickoff_kind: KickoffDraftKind | null }>(
        sql`update plan_run set status = 'failed', error_code = ${code}, finished_at = now(), updated_at = now(), version = version + 1
            where id = ${job.subject_id} and status in ('queued', 'running') returning project_id, model, prompt_version, kickoff_kind`,
      )
    ).rows[0];
    if (!run) return;
    // A kickoff draft that already exists is what the job was about; the first one that failed leaves only its run.
    const draft = run.kickoff_kind
      ? (await tx.execute<{ id: string }>(sql`select id from kickoff_draft where project_id = ${run.project_id} and kind = ${run.kickoff_kind}`)).rows[0]
      : undefined;
    await logPlanJob(tx, job, {
      projectId: run.project_id,
      kickoffDraftId: draft?.id ?? null,
      model: sent.model ?? run.model,
      promptVersion: sent.promptVersion ?? run.prompt_version,
      // A job that stopped before asking Deputy sent nothing, and its row has no fingerprint.
      input: sent.input,
      status: 'failed',
      error: code,
      kept: 0,
      dropped: 0,
      usage: sent.usage ?? NO_USAGE,
    });
  });
}

/** Runs one of Deputy's plan-set jobs. `today` is the pinned date in development and tests. */
export async function runPlanJob(db: Db, ai: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  const run = await withContext(db, asJob(job), (tx) => loadRun(tx, job.subject_id));
  if (!run) return { outcome: 'failed', error: 'run.not_found' };
  if (run.status === 'succeeded' || run.status === 'failed') return DONE;
  if (!ai.available) {
    await failPlanRun(db, job, 'not_configured');
    return { outcome: 'failed', error: 'ai.not_configured' };
  }
  await withContext(db, asJob(job), (tx) =>
    tx.execute(sql`update plan_run set status = 'running', started_at = coalesce(started_at, now()), updated_at = now() where id = ${job.subject_id}`),
  );
  const sent: Sent = {};
  try {
    if (job.kind === 'draft_plan') return await draft(db, ai, job, run, today, sent);
    if (job.kind === 'challenge_plan') return await challenge(db, ai, job, run, today, sent);
    return await kickoff(db, ai, job, run, today, sent);
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failPlanRun(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

/** The plan changed under the job (drafted again, edited or replaced): its result no longer applies. */
async function planChanged(db: Db, job: ClaimedJob, sent: Sent = {}): Promise<JobOutcome> {
  await failPlanRun(db, job, 'plan_changed', sent);
  return { outcome: 'failed', error: 'run.plan_changed' };
}

/**
 * Fills the judgement sections of the draft this run belongs to. The sections composed from the
 * facts were stored when the draft was made; editing is refused while the run is open, so the
 * draft is the one Deputy was asked to complete.
 */
async function draft(db: Db, ai: Extract<AiSetup, { available: true }>, job: ClaimedJob, run: RunRow, today: string | undefined, sent: Sent): Promise<JobOutcome> {
  const kind = run.plan_kind!;
  const loaded = await withContext(db, asJob(job), async (tx) => {
    const version = (
      await tx.execute<{ id: string; content: unknown; version: number }>(
        sql`select id, content, version from plan_version where run_id = ${job.subject_id} and status = 'draft'`,
      )
    ).rows[0];
    if (!version) return null;
    return { version, brief: await loadBrief(tx, run.project_id, job.requested_by, run.language, today) };
  });
  if (!loaded) return planChanged(db, job);
  const rendered = renderBrief(loaded.brief);
  const composed = parsePlanContent(kind, loaded.version.content);
  const promptVersion = `${PLANNING_PROMPT_VERSIONS.draft_plan}/${kind}`;
  Object.assign(sent, { input: { kind, documents: rendered.text, composed }, model: ai.provider.model, promptVersion });
  const result = await draftPlan(ai.provider, rendered, kind, composed, { effort: ai.effort }, newEntryId);
  Object.assign(sent, { model: result.model, usage: result.usage });
  const content = parsePlanContent(kind, result.output.content);
  const saved = await withContext(db, asJob(job), async (tx) => {
    const rows = await tx.execute(
      sql`update plan_version set content = ${JSON.stringify(content)}::jsonb, summary = ${JSON.stringify(summarisePlan(kind, content))}::jsonb,
            updated_at = now(), version = version + 1
          where id = ${loaded.version.id} and run_id = ${job.subject_id} and status = 'draft' and version = ${loaded.version.version}
          returning id`,
    );
    if (rows.rows.length === 0) return false;
    await finishRun(tx, job.subject_id, result.model, ai.effort, promptVersion, result.usage);
    await logPlanJob(tx, job, {
      projectId: run.project_id, model: result.model, promptVersion, input: sent.input,
      status: 'succeeded', error: null, kept: result.kept, dropped: result.dropped, usage: result.usage,
    });
    return true;
  });
  return saved ? DONE : planChanged(db, job, sent);
}

/** Deputy's part of a second opinion. Almodeer's own checks were stored when it was asked for. */
async function challenge(db: Db, ai: Extract<AiSetup, { available: true }>, job: ClaimedJob, run: RunRow, today: string | undefined, sent: Sent): Promise<JobOutcome> {
  const kind = run.plan_kind!;
  const loaded = await withContext(db, asJob(job), async (tx) => {
    const version = (
      await tx.execute<{ content: unknown; version: number; status: string }>(sql`select content, version, status from plan_version where id = ${run.plan_version_id}`)
    ).rows[0];
    if (!version || version.status !== 'draft' || version.version !== run.seen_version) return null;
    return { version, brief: await loadBrief(tx, run.project_id, job.requested_by, run.language, today) };
  });
  if (!loaded) return planChanged(db, job);
  const rendered = renderBrief(loaded.brief);
  const content = parsePlanContent(kind, loaded.version.content);
  const checks = checkPlan(kind, content);
  const promptVersion = `${PLANNING_PROMPT_VERSIONS.challenge_plan}/${kind}`;
  Object.assign(sent, { input: { kind, documents: rendered.text, plan: renderPlan(kind, content, rendered), checks }, model: ai.provider.model, promptVersion });
  const result = await challengePlan(ai.provider, rendered, kind, content, checks, { effort: ai.effort });
  Object.assign(sent, { model: result.model, usage: result.usage });
  const saved = await withContext(db, asJob(job), async (tx) => {
    const current = (await tx.execute<{ version: number; status: string }>(sql`select version, status from plan_version where id = ${run.plan_version_id} for update`)).rows[0];
    if (!current || current.status !== 'draft' || current.version !== run.seen_version) return false;
    const start = (await tx.execute<{ n: number }>(sql`select count(*)::int as n from plan_challenge where run_id = ${job.subject_id}`)).rows[0]!.n;
    for (const [i, p] of result.output.entries()) {
      await tx.execute(sql`insert into plan_challenge (id, org_id, project_id, run_id, plan_version_id, ordinal, origin, section, weakness, why, usually, fix, words, refs, unverified)
                           values (app.uuidv7(), ${job.org_id}, ${run.project_id}, ${job.subject_id}, ${run.plan_version_id}, ${start + i}, 'deputy',
                                   ${p.section}, ${p.weakness}, ${p.why}, ${p.usually}, ${p.fix}, ${p.words}, ${JSON.stringify(p.refs)}::jsonb, ${JSON.stringify(p.unverified)}::jsonb)`);
    }
    await finishRun(tx, job.subject_id, result.model, ai.effort, promptVersion, result.usage);
    await logPlanJob(tx, job, {
      projectId: run.project_id, model: result.model, promptVersion, input: sent.input,
      status: 'succeeded', error: null, kept: result.kept, dropped: result.dropped, usage: result.usage,
    });
    return true;
  });
  return saved ? DONE : planChanged(db, job, sent);
}

/** The kickoff deck outline or the first client email, from the approved charter. */
async function kickoff(db: Db, ai: Extract<AiSetup, { available: true }>, job: ClaimedJob, run: RunRow, today: string | undefined, sent: Sent): Promise<JobOutcome> {
  const kind = run.kickoff_kind!;
  const loaded = await withContext(db, asJob(job), async (tx) => {
    const charter = (
      await tx.execute<{ content: unknown }>(
        sql`select v.content from plan_document d join plan_version v on v.id = d.approved_version_id where d.project_id = ${run.project_id} and d.kind = 'charter'`,
      )
    ).rows[0];
    if (!charter) return null;
    const content = parsePlanContent('charter', charter.content);
    return { charter: content, brief: await loadBrief(tx, run.project_id, job.requested_by, content.language, today) };
  });
  if (!loaded) {
    await failPlanRun(db, job, 'needs_charter');
    return { outcome: 'failed', error: 'run.needs_charter' };
  }
  const rendered = renderBrief(loaded.brief);
  const settings = { effort: ai.effort };
  const promptVersion = kind === 'kickoff_outline' ? PLANNING_PROMPT_VERSIONS.draft_kickoff_outline : PLANNING_PROMPT_VERSIONS.draft_client_email;
  Object.assign(sent, { input: { kind, documents: rendered.text, charter: loaded.charter }, model: ai.provider.model, promptVersion });
  const result =
    kind === 'kickoff_outline'
      ? await draftKickoffOutline(ai.provider, rendered, loaded.charter, settings, newEntryId, run.language)
      : await draftClientEmail(ai.provider, rendered, loaded.charter, settings, run.language);
  Object.assign(sent, { model: result.model, usage: result.usage });
  const saved = await withContext(db, asJob(job), async (tx) => {
    const existing = (
      await tx.execute<{ id: string; sent_at: Date | null }>(sql`select id, sent_at from kickoff_draft where project_id = ${run.project_id} and kind = ${kind} for update`)
    ).rows[0];
    if (existing?.sent_at) return false;
    const content = JSON.stringify(result.output);
    let draftId: string;
    if (existing) {
      // The earlier answer is replaced by this one.
      await recordEvent(tx, { type: 'kickoff_draft', id: existing.id }, 'superseded');
      await tx.execute(sql`update kickoff_draft set content = ${content}::jsonb, run_id = ${job.subject_id}, updated_at = now(), version = version + 1 where id = ${existing.id}`);
      draftId = existing.id;
    } else {
      draftId = (
        await tx.execute<{ id: string }>(sql`insert into kickoff_draft (id, org_id, project_id, kind, content, run_id, created_by)
                                             values (app.uuidv7(), ${job.org_id}, ${run.project_id}, ${kind}, ${content}::jsonb, ${job.subject_id}, app.user_id())
                                             returning id`)
      ).rows[0]!.id;
    }
    await finishRun(tx, job.subject_id, result.model, ai.effort, promptVersion, result.usage);
    await logPlanJob(tx, job, {
      projectId: run.project_id, kickoffDraftId: draftId, model: result.model, promptVersion, input: sent.input,
      status: 'succeeded', error: null, kept: result.kept, dropped: result.dropped, usage: result.usage,
    });
    return true;
  });
  if (!saved) {
    await failPlanRun(db, job, 'email_sent', sent);
    return { outcome: 'failed', error: 'run.email_sent' };
  }
  return DONE;
}
