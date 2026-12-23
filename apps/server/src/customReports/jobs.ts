/**
 * Deputy's custom_report_query job (docs/reports-and-sponsor.md sections 12.11 and 14): a manager's
 * question in words becomes a query description from the fixed catalogue, or a refusal, checked by
 * packages/ai before anyone sees it. The question waits in report_question (migration 0028), read
 * only by the manager who asked; the job runs as them, under row-level security, writes its row to
 * What Deputy did with the checked answer as it was shown (catalogue names, ids and refusal kinds,
 * never the question), and removes the question in the same transaction. Logs and the job's payload
 * hold ids and codes only, never the words asked or answered.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { AiError, CUSTOM_REPORT_PROMPT_VERSION, NO_USAGE, queryReport, type AiSetup, type CheckedReportQuery, type ReportQueryInput } from '@almodeer/ai';
import { DIMENSIONS, MEASURES, type Dimension, type Measure } from '@almodeer/domain';
import { messages } from '@almodeer/i18n';
import { recordAction, type Sent } from '../living/actions';
import { projectToday } from '../commitments/load';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { readPlan } from '../plan/snapshot';
import { registerRole } from '../registers/load';
import { phasesOf, readParties } from './facts';

const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

/** The longest question taken, as saved reports keep it. */
export const QUESTION_LIMIT = 1000;

/** Keeps the question for the job and queues the job, as the manager asking. Returns the job's id, which the app asks about. */
export async function askQuestion(tx: Tx, orgId: string, projectId: string, request: string): Promise<string> {
  const question = (
    await tx.execute<{ id: string }>(
      sql`insert into report_question (id, org_id, project_id, asked_by, request) values (app.uuidv7(), ${orgId}, ${projectId}, app.user_id(), ${request}) returning id`,
    )
  ).rows[0]!;
  const job = (
    await tx.execute<{ id: string }>(
      sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
          values (app.uuidv7(), ${orgId}, 'custom_report_query', ${question.id}, app.user_id(), ${JSON.stringify({ projectId })}::jsonb) returning id`,
    )
  ).rows[0]!;
  return job.id;
}

/** The catalogue's names in both languages, as the app writes them. */
function catalogueWords(): ReportQueryInput['words'] {
  const en = messages('en').reporting.custom;
  const ar = messages('ar').reporting.custom;
  const named = <K extends string>(keys: readonly K[], pick: (m: typeof en) => Record<K, string>, pickAr: (m: typeof ar) => Record<K, string>) =>
    Object.fromEntries(keys.map((k) => [k, { en: pick(en)[k], ar: pickAr(ar)[k] }])) as Record<K, { en: string; ar: string }>;
  return {
    measures: named<Measure>(MEASURES, (m) => m.measures, (m) => m.measures),
    dimensions: named<Dimension | 'party_kind'>([...DIMENSIONS, 'party_kind'], (m) => m.dimensions, (m) => m.dimensions),
  };
}

/** What Deputy is given with the question: the catalogue, the project's parties, phases and budget lines by short number, today and whether a baseline is saved. */
export async function questionInput(tx: Tx, projectId: string, userId: string, request: string, today: string): Promise<ReportQueryInput> {
  const { parties } = await readParties(tx, projectId);
  const plan = await readPlan(tx, projectId, userId);
  const tasks = plan?.tasks ?? [];
  const parents = new Set(tasks.map((t) => t.parent_id));
  const { phases } = phasesOf(tasks.map((t) => ({ id: t.id, parentId: t.parent_id, name: t.name, summary: parents.has(t.id) })));
  const budgetLines = (await tx.execute<{ id: string; name: string }>(sql`select id, name from budget_line where project_id = ${projectId} order by created_at, name`)).rows;
  return { request, today, words: catalogueWords(), parties, phases, budgetLines, baselineSaved: !!plan?.baseline };
}

/** The checked answer as it is shown, kept on the job's row: catalogue names, ids and refusal kinds, never the question. */
function proposalOf(checked: CheckedReportQuery) {
  return checked.answer === 'query' ? { answer: 'query', draft: checked.draft, refusals: [] } : { answer: 'refused', draft: checked.draft, refusals: checked.refusals };
}

async function projectOf(tx: Tx, job: ClaimedJob): Promise<string | null> {
  const row = (await tx.execute<{ project: string | null }>(sql`select payload->>'projectId' as project from job where id = ${job.id}`)).rows[0];
  return row?.project ?? null;
}

/** Records a job that stopped, with what it sent if it had asked, and lets the question go. */
export async function failCustomReportJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const projectId = await projectOf(tx, job);
    if (projectId) {
      await recordAction(tx, {
        jobId: job.id,
        projectId,
        task: 'custom_report_query',
        subjectType: 'project',
        subjectId: projectId,
        model: sent.model ?? null,
        promptVersion: CUSTOM_REPORT_PROMPT_VERSION,
        input: sent.input,
        status: 'failed',
        error: code,
        kept: 0,
        dropped: 0,
        usage: sent.usage ?? NO_USAGE,
      });
    }
    await tx.execute(sql`delete from report_question where id = ${job.subject_id}`);
  });
}

export async function runCustomReportJob(db: Db, ai: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failCustomReportJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const loaded = await withContext(db, asJob(job), async (tx) => {
      const question = (await tx.execute<{ project_id: string; request: string }>(sql`select project_id, request from report_question where id = ${job.subject_id}`)).rows[0];
      if (!question || (await registerRole(tx, question.project_id)) !== 'manager') return null;
      const day = await projectToday(tx, question.project_id, today);
      if (!day) return null;
      return { projectId: question.project_id, input: await questionInput(tx, question.project_id, job.requested_by, question.request, day) };
    });
    if (!loaded) {
      await failCustomReportJob(db, job, 'not_found');
      return { outcome: 'failed', error: 'run.not_found' };
    }
    Object.assign(sent, { input: loaded.input, model: ai.provider.model });
    const out = await queryReport(ai.provider, loaded.input, { effort: ai.effort });
    Object.assign(sent, { usage: out.usage, model: out.model });
    const result = out.result;
    await withContext(db, asJob(job), async (tx) => {
      await recordAction(tx, {
        jobId: job.id,
        projectId: loaded.projectId,
        task: 'custom_report_query',
        subjectType: 'project',
        subjectId: loaded.projectId,
        model: out.model,
        promptVersion: CUSTOM_REPORT_PROMPT_VERSION,
        input: loaded.input,
        status: result.ok ? 'succeeded' : 'failed',
        error: result.ok ? null : result.code,
        kept: result.ok ? result.value.kept : 0,
        dropped: result.ok ? result.value.dropped : result.dropped,
        usage: out.usage,
        proposal: result.ok ? proposalOf(result.value) : undefined,
      });
      await tx.execute(sql`delete from report_question where id = ${job.subject_id}`);
    });
    return result.ok ? { outcome: 'done' } : { outcome: 'failed', error: `check.${result.code}` };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failCustomReportJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}
