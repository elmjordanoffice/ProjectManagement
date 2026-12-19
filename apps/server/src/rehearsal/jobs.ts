/**
 * Deputy's rehearse_failures job (docs/foresight.md sections 7.3 and 13.1). A rehearsal is kept with
 * code's signs first (app.start_rehearsal); with Deputy on and a sign to join, this job runs as the
 * manager who rehearsed, under row-level security, asks Deputy to join the signs into ways, keeps the
 * ways that pass code's checks in code's order, and records what became of them. What Deputy did keeps
 * the task, the outcome and the kept and dropped counts, never the signs' or the ways' words.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { AiError, FIXTURE_MODEL, NO_USAGE, REHEARSAL_PROMPT_VERSIONS, rehearseFailures, type AiSetup, type RehearseFailuresInput } from '@almodeer/ai';
import { SIGN_OPTIONS, type RehearsalSign, type SignKey } from '@almodeer/domain';
import { optionWords, signSentence, type Locale } from '@almodeer/i18n';
import { recordAction, type Sent } from '../living/actions';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';

const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

type Rehearsal = { id: string; project_id: string; stage: RehearseFailuresInput['stage']; language: Locale; ways_state: string };
type SignRow = { ref: string; key: SignKey; facts: RehearsalSign['facts']; sources: RehearsalSign['sources'] };

/** Queues Deputy's job for a rehearsal waiting for its ways, as the manager who rehearsed. */
export async function queueRehearsal(tx: Tx, orgId: string, rehearsalId: string): Promise<void> {
  await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${orgId}, 'rehearse_failures', ${rehearsalId}, app.user_id())`);
}

/** What Deputy reads: the signs numbered as kept, in code's words in the language asked for, and their fixed options numbered O1…. */
export function rehearsalRequest(stage: RehearseFailuresInput['stage'], language: Locale, signs: readonly SignRow[], people: readonly string[]): RehearseFailuresInput {
  let n = 0;
  const options: RehearseFailuresInput['options'][number][] = [];
  for (const s of signs) {
    for (const o of SIGN_OPTIONS[s.key]) options.push({ ref: `O${++n}`, signRef: s.ref, words: optionWords(language, o.key), tries: o.tries ?? null });
  }
  return {
    stage,
    language,
    signs: signs.map((s) => ({ ref: s.ref, sign: { key: s.key, facts: s.facts, sources: s.sources }, words: signSentence(language, { key: s.key, facts: s.facts }) })),
    options,
    people,
  };
}

async function record(tx: Tx, job: ClaimedJob, r: Rehearsal, out: { model: string | null; input: unknown; status: 'succeeded' | 'failed'; error: string | null; kept: number; dropped: number; usage: typeof NO_USAGE }) {
  await recordAction(tx, {
    jobId: job.id,
    projectId: r.project_id,
    task: 'rehearse_failures',
    subjectType: 'project',
    subjectId: r.project_id,
    promptVersion: REHEARSAL_PROMPT_VERSIONS.rehearse_failures,
    ...out,
    proposal: out.status === 'succeeded' ? { rehearsal: r.id, kept: out.kept, dropped: out.dropped } : undefined,
  });
}

/** Records a job that stopped, with what it sent if it had asked, and marks the rehearsal's ways failed: its signs stand alone. */
export async function failRehearsalJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const r = (await tx.execute<Rehearsal>(sql`select id, project_id, stage::text as stage, language::text as language, ways_state from rehearsal where id = ${job.subject_id}`)).rows[0];
    if (!r) return;
    await record(tx, job, r, { model: sent.model ?? null, input: sent.input, status: 'failed', error: code, kept: 0, dropped: 0, usage: sent.usage ?? NO_USAGE });
    await tx.execute(sql`update rehearsal set ways_state = 'failed' where id = ${r.id} and ways_state = 'waiting'`);
  });
}

export async function runRehearsalJob(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failRehearsalJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const loaded = await withContext(db, asJob(job), async (tx) => {
      const r = (await tx.execute<Rehearsal>(sql`select id, project_id, stage::text as stage, language::text as language, ways_state from rehearsal where id = ${job.subject_id} and ways_state = 'waiting'`)).rows[0];
      if (!r) return null;
      const signs = (await tx.execute<SignRow>(sql`select ref, key, facts, sources from rehearsal_sign where rehearsal_id = ${r.id} order by position`)).rows;
      const people = (await tx.execute<{ name: string }>(sql`select name from person where project_id = ${r.project_id}`)).rows.map((p) => p.name);
      return { r, input: rehearsalRequest(r.stage, r.language, signs, people) };
    });
    if (!loaded) return { outcome: 'failed', error: 'run.not_found' };
    const { r, input } = loaded;
    // What Deputy did keeps the signs as their keys and numbers only, never their words.
    const logged = { signs: input.signs.map((s) => ({ ref: s.ref, key: s.sign.key })), language: r.language };
    Object.assign(sent, { input: logged, model: ai.provider.model });
    const out = await rehearseFailures(ai.provider, input, { effort: ai.effort });
    Object.assign(sent, { usage: out.usage, model: out.model });
    const checked = out.rehearsal;
    await withContext(db, asJob(job), async (tx) => {
      let position = 0;
      for (const w of checked.ways) {
        await tx.execute(
          sql`insert into rehearsal_way (id, org_id, project_id, rehearsal_id, position, title, how, changes, signs)
              values (app.uuidv7(), app.org_id(), ${r.project_id}, ${r.id}, ${++position}, ${w.title}, ${w.how}, ${JSON.stringify(w.changes)}::jsonb, ${sql.param(w.signs)}::text[])`,
        );
      }
      await tx.execute(
        sql`update rehearsal set ways_state = 'done', kept = ${checked.kept}, dropped = ${checked.dropped}, hand_written = ${out.model === FIXTURE_MODEL}
            where id = ${r.id} and ways_state = 'waiting'`,
      );
      await record(tx, job, r, { model: out.model, input: logged, status: 'succeeded', error: null, kept: checked.kept, dropped: checked.dropped, usage: out.usage });
    });
    return { outcome: 'done' };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failRehearsalJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}
