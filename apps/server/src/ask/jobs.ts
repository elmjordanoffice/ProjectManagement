/**
 * Deputy's answer_question job (docs/knowledge-and-archive.md section 18; docs/architecture.md
 * section 5.5). The question waits in ask_question (migration 0091), read only by its asker; the job
 * runs as the asker, under row-level security, in two calls: search terms first, then the answer
 * from the asker's own search results (evidence.ts), checked by packages/ai before anyone sees it.
 *
 * The checked answer is kept with the question for seven days, for the asker alone. What Deputy did
 * keeps one row: the task, the scope, the outcome, kept and dropped counts and the sources as ids,
 * never the question or the answer's words. Logs and the job's payload hold ids and codes only.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { addUsage, AiError, ASK_PROMPT_VERSIONS, askAnswer, askTerms, NO_USAGE, type AiSetup, type AskPlace, type AskRefusal, type CheckedAnswer } from '@almodeer/ai';
import { detectLanguage } from '@almodeer/documents';
import { recordAction, type Sent } from '../living/actions';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { buildEvidence, type AskSource } from './evidence';

const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

/** The answer as the asker sees it: each sentence with its quotes and their sources. */
export interface StoredAnswer {
  outcome: CheckedAnswer['outcome'];
  refusal: AskRefusal | null;
  place: AskPlace;
  kept: number;
  dropped: number;
  /** How many items of the asker's own records Deputy read. */
  read: number;
  /** Deputy's search terms, which the search beneath "nothing found" runs again (older answers have none). */
  terms?: string[];
  sentences: { text: string; quotes: { quote: string; source: AskSource }[] }[];
}

const STATE: Record<CheckedAnswer['outcome'], 'answered' | 'not_found' | 'refused'> = { answer: 'answered', not_found: 'not_found', refused: 'refused' };

/** Keeps the question and queues its job, as the asker. Returns the question's id, which the app asks about. */
export async function askQuestion(tx: Tx, orgId: string, scope: { projectId: string | null }, question: string): Promise<string> {
  const language = detectLanguage(question);
  const row = (
    await tx.execute<{ id: string }>(
      sql`insert into ask_question (id, org_id, project_id, asked_by, scope, question, language)
          values (app.uuidv7(), ${orgId}, ${scope.projectId}, app.user_id(), ${scope.projectId ? 'project' : 'all'}, ${question}, ${language})
          returning id`,
    )
  ).rows[0]!;
  await tx.execute(
    sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
        values (app.uuidv7(), ${orgId}, 'answer_question', ${row.id}, app.user_id(), ${JSON.stringify({ scope: scope.projectId ? 'project' : 'all' })}::jsonb)`,
  );
  return row.id;
}

type Question = {
  id: string;
  org_id: string;
  project_id: string | null;
  scope: 'project' | 'all';
  question: string;
  language: 'en' | 'ar';
};

const subjectOf = (q: Question) => (q.project_id ? { subjectType: 'project' as const, subjectId: q.project_id } : { subjectType: 'organisation' as const, subjectId: q.org_id });

/** Records a job that stopped, with what it sent if it had asked, and marks the question failed. */
export async function failAskJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const q = (await tx.execute<Question>(sql`select id, org_id, project_id, scope, question, language from ask_question where id = ${job.subject_id}`)).rows[0];
    if (!q) return;
    const action = await record(tx, job, q, {
      model: sent.model ?? null,
      input: sent.input,
      status: 'failed',
      error: code,
      kept: 0,
      dropped: 0,
      usage: sent.usage ?? NO_USAGE,
    });
    await tx.execute(sql`update ask_question set state = 'failed', action_id = ${action} where id = ${q.id} and state = 'waiting'`);
  });
}

async function record(
  tx: Tx,
  job: ClaimedJob,
  q: Question,
  r: { model: string | null; input: unknown; status: 'succeeded' | 'failed'; error: string | null; kept: number; dropped: number; usage: typeof NO_USAGE; proposal?: unknown },
): Promise<string | null> {
  await recordAction(tx, {
    jobId: job.id,
    projectId: q.project_id,
    task: 'answer_question',
    ...subjectOf(q),
    promptVersion: ASK_PROMPT_VERSIONS.ask_answer,
    ...r,
  });
  return (await tx.execute<{ id: string }>(sql`select id from assistant_action where job_id = ${job.id}`)).rows[0]?.id ?? null;
}

export async function runAskJob(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failAskJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const q = await withContext(db, asJob(job), async (tx) => (await tx.execute<Question>(sql`select id, org_id, project_id, scope, question, language from ask_question where id = ${job.subject_id} and state = 'waiting'`)).rows[0]);
    if (!q) return { outcome: 'failed', error: 'run.not_found' };
    Object.assign(sent, { input: { question: q.question }, model: ai.provider.model });
    const terms = await askTerms(ai.provider, q.question, { effort: ai.effort });
    Object.assign(sent, { usage: terms.usage, model: terms.model });
    const evidence = await withContext(db, asJob(job), (tx) => buildEvidence(tx, { projectId: q.project_id }, q.question, terms.terms));
    const input = { question: q.question, terms: terms.terms, items: evidence.items };
    Object.assign(sent, { input });
    const out = await askAnswer(ai.provider, q.question, evidence.items, q.language, { effort: ai.effort });
    const usage = addUsage(terms.usage, out.usage);
    Object.assign(sent, { usage, model: out.model });
    const checked = out.answer;
    const stored: StoredAnswer = {
      outcome: checked.outcome,
      refusal: checked.outcome === 'refused' ? checked.refusal : null,
      place: checked.outcome === 'refused' ? checked.place : 'none',
      kept: checked.kept,
      dropped: checked.dropped,
      read: evidence.items.length,
      terms: [...terms.terms],
      sentences: checked.outcome === 'answer' ? checked.sentences.map((s) => ({ text: s.text, quotes: s.quotes.map((x) => ({ quote: x.quote, source: evidence.sources.get(x.ref)! })) })) : [],
    };
    // What Deputy did keeps the outcome and the sources as ids: never the question or the answer's words.
    const sources = checked.outcome === 'answer' ? [...new Set(checked.sentences.flatMap((s) => s.quotes.map((x) => x.id)))] : [];
    await withContext(db, asJob(job), async (tx) => {
      const action = await record(tx, job, q, {
        model: out.model,
        input,
        status: 'succeeded',
        error: null,
        kept: checked.kept,
        dropped: checked.dropped,
        usage,
        proposal: { scope: q.scope, outcome: checked.outcome, refusal: stored.refusal, read: stored.read, sources },
      });
      await tx.execute(
        sql`update ask_question set state = ${STATE[checked.outcome]}, answer = ${JSON.stringify(stored)}::jsonb, action_id = ${action}
            where id = ${q.id} and state = 'waiting'`,
      );
    });
    return { outcome: 'done' };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failAskJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

/** The sweep deletes questions past their seven days (migration 0091), on the worker's own connection. Returns how many went. */
export async function expireQuestions(db: Db, now: Date = new Date()): Promise<number> {
  const row = (await db.execute<{ n: number }>(sql`select app.expire_questions(${now.toISOString()}::timestamptz) as n`)).rows[0];
  return Number(row?.n ?? 0);
}
