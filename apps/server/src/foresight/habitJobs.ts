/**
 * Deputy's suggest_habit job (docs/foresight.md sections 9.3 and 13.2; decision E105). "Suggest a
 * habit" on a private review queues it as the review's holder; it runs as them, under row-level
 * security that lets no one else read the review (migration 0105), reads the review's facts in code's
 * own words (packages/ai habitRequest), never its own words, asks Deputy for one habit, and keeps the
 * habit that passes code's checks on the review, for its holder alone.
 *
 * What Deputy did keeps one row, read by its asker alone (migrations 0103 and 0106): the task, the
 * outcome, kept or dropped, and the facts cited by their numbers; never the facts' or the habit's words.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { AiError, FIXTURE_MODEL, habitRequest, HABIT_PROMPT_VERSIONS, NO_USAGE, suggestHabit, type AiSetup } from '@almodeer/ai';
import type { HabitSuggestion, ReviewFacts } from '@almodeer/domain';
import { recordAction, type Sent } from '../living/actions';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';

const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

type Review = { id: string; project_id: string; facts: ReviewFacts; suggestion: HabitSuggestion | null };

/** Queues Deputy's job for a review, as its holder, and marks the suggestion waiting for it. */
export async function queueHabit(tx: Tx, orgId: string, reviewId: string, language: 'en' | 'ar', askedOn: string): Promise<HabitSuggestion> {
  const job = (
    await tx.execute<{ id: string }>(
      sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
          values (app.uuidv7(), ${orgId}, 'suggest_habit', ${reviewId}, app.user_id(), ${JSON.stringify({ language })}::jsonb) returning id`,
    )
  ).rows[0]!;
  const waiting: HabitSuggestion = { state: 'waiting', language, askedOn, jobId: job.id };
  await tx.execute(sql`update private_review set suggestion = ${JSON.stringify(waiting)}::jsonb, updated_at = now() where id = ${reviewId}`);
  return waiting;
}

async function record(tx: Tx, job: ClaimedJob, r: Review, out: { model: string | null; input: unknown; status: 'succeeded' | 'failed'; error: string | null; kept: number; dropped: number; usage: typeof NO_USAGE; proposal?: unknown }): Promise<string | null> {
  await recordAction(tx, {
    jobId: job.id,
    projectId: r.project_id,
    task: 'suggest_habit',
    subjectType: 'project',
    subjectId: r.project_id,
    promptVersion: HABIT_PROMPT_VERSIONS.suggest_habit,
    ...out,
  });
  return (await tx.execute<{ id: string }>(sql`select id from assistant_action where job_id = ${job.id}`)).rows[0]?.id ?? null;
}

/** Writes the suggestion's outcome on the review, if it is still the one this job was asked for. */
async function keep(tx: Tx, job: ClaimedJob, r: Review, next: HabitSuggestion): Promise<void> {
  await tx.execute(
    sql`update private_review set suggestion = ${JSON.stringify(next)}::jsonb, updated_at = now()
        where id = ${r.id} and suggestion->>'jobId' = ${job.id}`,
  );
}

const loadReview = (tx: Tx, id: string) => tx.execute<Review>(sql`select id, project_id, facts, suggestion from private_review where id = ${id}`).then((x) => x.rows[0]);

/** Records a job that stopped, with what it sent if it had asked, and marks the suggestion failed. */
export async function failHabitJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const r = await loadReview(tx, job.subject_id);
    if (!r) return;
    const actionId = await record(tx, job, r, { model: sent.model ?? null, input: sent.input, status: 'failed', error: code, kept: 0, dropped: 0, usage: sent.usage ?? NO_USAGE });
    if (r.suggestion?.jobId === job.id) await keep(tx, job, r, { ...r.suggestion, state: 'failed', actionId });
  });
}

export async function runHabitJob(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failHabitJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const loaded = await withContext(db, asJob(job), async (tx) => {
      const r = await loadReview(tx, job.subject_id);
      if (!r || r.suggestion?.jobId !== job.id || r.suggestion.state !== 'waiting') return null;
      // The names Deputy must not write, read as the holder: everyone on the project and in the organisation. Never sent.
      const people = (await tx.execute<{ name: string }>(sql`select name from person where project_id = ${r.project_id} union select name from app_user`)).rows.map((p) => p.name);
      return { r, input: habitRequest(r.suggestion.language, r.facts, people) };
    });
    if (!loaded) return { outcome: 'failed', error: 'run.not_found' };
    const { r, input } = loaded;
    // What Deputy did keeps the facts as their numbers and sections only, never their words.
    const logged = { facts: input.facts.map((f) => ({ ref: f.ref, section: f.section })), language: input.language };
    Object.assign(sent, { input: logged, model: ai.provider.model });
    const out = await suggestHabit(ai.provider, input, { effort: ai.effort });
    Object.assign(sent, { usage: out.usage, model: out.model });
    const checked = out.habit;
    await withContext(db, asJob(job), async (tx) => {
      const actionId = await record(tx, job, r, {
        model: out.model,
        input: logged,
        status: 'succeeded',
        error: null,
        kept: checked.ok ? 1 : 0,
        dropped: checked.ok ? 0 : 1,
        usage: out.usage,
        proposal: checked.ok ? { review: r.id, outcome: 'kept', facts: checked.facts, fixed: checked.fixed } : { review: r.id, outcome: 'dropped', why: checked.why },
      });
      const base = { ...r.suggestion!, handWritten: out.model === FIXTURE_MODEL, actionId };
      await keep(tx, job, r, checked.ok ? { ...base, state: 'done', habit: checked.habit, reasoning: checked.reasoning, facts: checked.facts, fixed: checked.fixed } : { ...base, state: 'dropped' });
    });
    return { outcome: 'done' };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failHabitJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}
