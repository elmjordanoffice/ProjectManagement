/**
 * The log of what Deputy did (docs/living-plans.md 12.1). Every Deputy job writes one row, in the
 * transaction that stores its result, as the person who asked. A row keeps the task, what it was
 * about, the model and prompt version, a fingerprint of the input, the outcome, how much was kept
 * and dropped, and the token counts: never the text sent or received. Events record what became of
 * an answer: approved, rejected, or replaced by a later one.
 */
import { createHash } from 'node:crypto';
import { canonicalJson, type Usage } from '@almodeer/ai';
import { sql, type schema, type Tx } from '@almodeer/db';

export interface ActionRecord {
  /** The job that ran it; one row per job. */
  jobId: string;
  /** Null only for a question asked over "All my projects", which is about the organisation. */
  projectId: string | null;
  task: schema.AssistantTask;
  subjectType: schema.AssistantSubject;
  subjectId: string;
  model: string | null;
  promptVersion: string | null;
  /** What was sent, fingerprinted here and never stored; undefined when the job stopped before Deputy was asked. */
  input: unknown;
  status: 'succeeded' | 'failed';
  /** A short code (`plan_changed`, `invalid_output`), never the model's words. */
  error: string | null;
  kept: number;
  dropped: number;
  usage: Usage;
  /** For step 3b's tasks, the checked answer as it was shown, as ids, counts and offsets, never the words. */
  proposal?: unknown;
}

/**
 * What a job sent to Deputy, filled in as the job goes: the input just before Deputy is asked, the
 * model, prompt version and token counts once it answers. A job that stops after Deputy was asked
 * logs these, so its row proves what was sent and counts what it cost. A provider error reports no
 * token counts, so a call that failed counts none.
 */
export interface Sent {
  input?: unknown;
  model?: string | null;
  promptVersion?: string | null;
  usage?: Usage;
}

/** The fingerprint of an input: it proves what was sent without keeping it. */
export function inputKey(input: unknown): string {
  return createHash('sha256').update(canonicalJson(input)).digest('hex');
}

/** Writes the job's row. A job that already left one (a retried step) leaves no second. */
export async function recordAction(tx: Tx, r: ActionRecord): Promise<void> {
  await tx.execute(sql`
    insert into assistant_action (id, org_id, project_id, job_id, task, subject_type, subject_id, requested_by, model, prompt_version, input_key,
                                  status, error, kept, dropped, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, proposal)
    values (app.uuidv7(), app.org_id(), ${r.projectId}, ${r.jobId}, ${r.task}, ${r.subjectType}, ${r.subjectId}, app.user_id(),
            ${r.model?.slice(0, 100) ?? null}, ${r.promptVersion?.slice(0, 100) ?? null}, ${r.input === undefined ? null : inputKey(r.input)}, ${r.status}, ${r.error},
            ${r.kept}, ${r.dropped}, ${r.usage.inputTokens}, ${r.usage.outputTokens}, ${r.usage.cacheReadTokens}, ${r.usage.cacheWriteTokens},
            ${r.proposal === undefined ? null : JSON.stringify(r.proposal)}::jsonb)
    on conflict (job_id) do nothing`);
}

/**
 * Whether Deputy is at work on something both managers read, whoever of them asked (`app.deputy_at_work`, migration 0187).
 * A plain read of `job` finds the caller's own jobs alone.
 */
export async function deputyAtWork(tx: Tx, kind: 'draft_report' | 'draft_handover_letter' | 'suggest_approach', subjectId: string): Promise<boolean> {
  return (await tx.execute<{ busy: boolean }>(sql`select app.deputy_at_work(${kind}, ${subjectId}) as busy`)).rows[0]!.busy;
}

/**
 * Records what became of the answers about a subject that nothing has yet been recorded for: an
 * answer is approved, rejected or replaced once.
 */
export async function recordEvent(tx: Tx, subject: { type: schema.AssistantSubject; id: string }, event: 'approved' | 'rejected' | 'superseded'): Promise<void> {
  await tx.execute(sql`
    insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id)
    select app.uuidv7(), a.org_id, a.project_id, a.id, ${event}::assistant_event, app.user_id()
    from assistant_action a
    where a.subject_type = ${subject.type} and a.subject_id = ${subject.id} and a.status = 'succeeded'
      and not exists (select 1 from assistant_action_event e where e.action_id = a.id)`);
}

/**
 * Records that a newer answer replaced the earlier ones, once the job's own answer is stored: a new
 * reading replaces the project's earlier readings, and a brief's topic picked again replaces the
 * brief's earlier topics (`scope` 'subject'). Only answers nothing has yet been recorded for are
 * marked; ids are time-ordered, so "earlier" is a smaller id.
 */
export async function supersedeEarlier(tx: Tx, jobId: string, scope: 'project' | 'subject'): Promise<void> {
  await tx.execute(sql`
    insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id)
    select app.uuidv7(), a.org_id, a.project_id, a.id, 'superseded'::assistant_event, app.user_id()
    from assistant_action a join assistant_action n on n.job_id = ${jobId} and n.status = 'succeeded'
    where a.project_id = n.project_id and a.subject_type = n.subject_type and a.id < n.id and a.status = 'succeeded'
      ${scope === 'subject' ? sql`and a.subject_id = n.subject_id` : sql``}
      and not exists (select 1 from assistant_action_event e where e.action_id = a.id)`);
}
