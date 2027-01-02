/**
 * Deputy's decision jobs (docs/living-plans.md section 12; docs/spaces-and-registers.md section 15):
 * check_request reads a client request against the contract, and decision_options lists options for
 * a decision. Each runs as the manager who asked, under row-level security, writes its row to What
 * Deputy did with the checked answer as it was shown (citations as ids, never quote text), and
 * records usage and outcome only, never the text sent or received. A decision decided while Deputy
 * was working keeps what it had: an answer only lands on a decision that is still open.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import {
  AiError,
  checkRequest,
  DECISION_PROMPT_VERSIONS,
  NO_USAGE,
  renderDocuments,
  suggestOptions,
  type AiSetup,
  type CheckedQuote,
  type OptionsRef,
  type Usage,
} from '@almodeer/ai';
import { ALL_DATES, DeputyReadingSchema, occurrences, type DecisionCite, type DecisionCiteKind, type DecisionOption } from '@almodeer/domain';
import { recordAction, type Sent } from '../living/actions';
import { currentFacts, loadDue, todayOf } from '../living/load';
import { backoff, loadDocuments, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { latestRun } from '../reading/shared';
import { mustReadDecision, optionsOf, readDecisions, scheduleNow } from './load';
import { readChanges } from './changes';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });
type Ready = Extract<AiSetup, { available: true }>;
type Kind = 'check_request' | 'decision_options';

/** The language a job writes in, kept in its payload when it was queued: ids and words like "ar" only, never project text. */
async function languageOf(tx: Tx, jobId: string): Promise<'en' | 'ar'> {
  const row = (await tx.execute<{ language: string | null }>(sql`select payload->>'language' as language from job where id = ${jobId}`)).rows[0];
  return row?.language === 'ar' ? 'ar' : 'en';
}

/**
 * Queues a decision job as the manager asking, in the language they read, unless one of its kind is
 * already queued or running on the decision, whichever manager asked for it (migration 0025).
 */
export async function queueDecisionJob(tx: Tx, orgId: string, kind: Kind, decisionId: string, language: 'en' | 'ar'): Promise<void> {
  await tx.execute(
    sql`insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), ${orgId}, ${kind}, ${decisionId}, app.user_id(), ${JSON.stringify({ language })}::jsonb)
        on conflict (subject_id, kind) where kind in ('decision_options', 'check_request') and status in ('queued', 'running') do nothing`,
  );
}

async function log(
  tx: Tx,
  job: ClaimedJob,
  kind: Kind,
  r: { projectId: string; model: string | null; input: unknown; ok: boolean; error: string | null; kept: number; dropped: number; usage: Usage; proposal?: unknown },
) {
  await recordAction(tx, {
    jobId: job.id,
    projectId: r.projectId,
    task: kind,
    subjectType: 'decision',
    subjectId: job.subject_id,
    model: r.model,
    promptVersion: DECISION_PROMPT_VERSIONS[kind],
    input: r.input,
    status: r.ok ? 'succeeded' : 'failed',
    error: r.error,
    kept: r.kept,
    dropped: r.dropped,
    usage: r.usage,
    proposal: r.proposal,
  });
}

/** Records a job that stopped, with what it sent if it had asked. */
export async function failDecisionJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const row = (await tx.execute<{ project_id: string }>(sql`select project_id from decision where id = ${job.subject_id}`)).rows[0];
    if (!row) return;
    await log(tx, job, job.kind as Kind, { projectId: row.project_id, model: sent.model ?? null, input: sent.input, ok: false, error: code, kept: 0, dropped: 0, usage: sent.usage ?? NO_USAGE });
  });
}

export async function runDecisionJob(db: Db, ai: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failDecisionJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    return job.kind === 'check_request' ? await request(db, ai, job, sent) : await options(db, ai, job, today, sent);
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failDecisionJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

/** A request read against the latest reading's passages and the confirmed scope facts. */
async function request(db: Db, ai: Ready, job: ClaimedJob, sent: Sent): Promise<JobOutcome> {
  const loaded = await withContext(db, asJob(job), async (tx) => {
    const decision = await mustReadDecision(tx, job.subject_id).catch(() => null);
    if (!decision || decision.kind !== 'request' || decision.status !== 'open' || !decision.change_request_id) return null;
    const change = (await readChanges(tx, decision.project_id, decision.change_request_id))[0];
    const run = await latestRun(tx, decision.project_id);
    if (!change || !run) return null;
    const ids = (await tx.execute<{ document_ids: string[] }>(sql`select document_ids::text[] from extraction_run where id = ${run}`)).rows[0]?.document_ids ?? [];
    const { documents } = await loadDocuments(tx, ids);
    const facts = (await currentFacts(tx, decision.project_id)).filter((f) => f.item.kind === 'scope');
    const scope = facts.map((f) => {
      const fields = f.item.fields as { statement: string; boundary: 'included' | 'excluded' };
      return { statement: fields.statement, boundary: fields.boundary, clause: f.spans[0]?.clause ?? null };
    });
    return { decision, change, documents, scope, language: await languageOf(tx, job.id) };
  });
  if (!loaded) {
    await failDecisionJob(db, job, 'not_open');
    return { outcome: 'failed', error: 'run.not_open' };
  }
  const rendered = renderDocuments(loaded.documents);
  const input = { request: loaded.change.request, scope: loaded.scope };
  Object.assign(sent, { input: { documents: rendered.text, ...input }, model: ai.provider.model });
  const out = await checkRequest(ai.provider, rendered, input, loaded.language, { effort: ai.effort });
  Object.assign(sent, { usage: out.usage, model: out.model });
  await withContext(db, asJob(job), async (tx) => {
    const projectId = loaded.decision.project_id;
    if (!out.result.ok) {
      await log(tx, job, 'check_request', { projectId, model: out.model, input: sent.input, ok: false, error: out.result.code, kept: 0, dropped: out.result.dropped, usage: out.usage });
      return;
    }
    const still = (await tx.execute<{ status: string }>(sql`select status from decision where id = ${job.subject_id} for update`)).rows[0];
    if (still?.status !== 'open') {
      await log(tx, job, 'check_request', { projectId, model: out.model, input: sent.input, ok: false, error: 'decided', kept: 0, dropped: 0, usage: out.usage });
      return;
    }
    const v = out.result.value;
    // Asked again, the earlier reading's quotes go with it.
    await tx.execute(sql`select app.clear_reading_quotes(${job.subject_id})`);
    const cite = async (q: CheckedQuote) =>
      (
        await tx.execute<{ id: string }>(
          sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
              values (app.uuidv7(), app.org_id(), ${projectId}, 'decision', ${job.subject_id}, ${q.passageId}, ${q.quote}, ${q.start}, ${q.end}) returning id`,
        )
      ).rows[0]!.id;
    const relied: string[] = [];
    for (const q of v.relied) relied.push(await cite(q));
    const procedure: string[] = [];
    for (const q of v.procedure) procedure.push(await cite(q));
    await log(tx, job, 'check_request', {
      projectId,
      model: out.model,
      input: sent.input,
      ok: true,
      error: null,
      kept: v.kept,
      dropped: v.dropped,
      usage: out.usage,
      proposal: { reading: v.reading, reason: v.reason, summary: v.summary, relied, procedure },
    });
    // The reading names its row in What Deputy did, where it is logged.
    const logged = (await tx.execute<{ id: string }>(sql`select id from assistant_action where job_id = ${job.id}`)).rows[0]!;
    const reading = DeputyReadingSchema.parse({
      reading: v.reading,
      reason: v.reason,
      summary: v.summary,
      reliedCitationIds: relied.slice(0, 8),
      procedureCitationIds: procedure.slice(0, 8),
      kept: v.relied.length + v.procedure.length,
      dropped: v.quotesDropped,
      actionId: logged.id,
    });
    await tx.execute(sql`update decision set deputy_reading = ${JSON.stringify(reading)}::jsonb where id = ${job.subject_id}`);
  });
  return out.result.ok ? DONE : { outcome: 'failed', error: `check.${out.result.code}` };
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Options for a decision, from what the decision may cite: facts, issues, answers, contract dates, tasks, earlier decisions and register entries. */
async function options(db: Db, ai: Ready, job: ClaimedJob, today: string | undefined, sent: Sent): Promise<JobOutcome> {
  const loaded = await withContext(db, asJob(job), async (tx) => {
    const decision = await mustReadDecision(tx, job.subject_id).catch(() => null);
    if (!decision || decision.status !== 'open') return null;
    const projectId = decision.project_id;
    const day = await todayOf(tx, projectId, today);
    const refs: (OptionsRef & { cite: DecisionCite })[] = [];
    const add = (prefix: string, kind: DecisionCiteKind, id: string, label: string, text: string) => {
      const n = refs.filter((r) => r.ref.startsWith(prefix)).length + 1;
      refs.push({ ref: `${prefix}${n}`, text, cite: { kind, id, label: label.slice(0, 120) } });
    };
    for (const f of await currentFacts(tx, projectId)) add('F', 'fact', f.id, f.link.label, `${f.link.label}${f.spans[0]?.clause ? ` (clause ${f.spans[0].clause})` : ''}`);
    const run = await latestRun(tx, projectId);
    if (run) {
      for (const g of (await tx.execute<{ id: string; title: string }>(sql`select id, title from finding where run_id = ${run} and status = 'open' order by ordinal, id`)).rows) {
        add('G', 'finding', g.id, g.title, `Open issue: ${g.title}`);
      }
      for (const a of (
        await tx.execute<{ id: string; question: string; answer: string }>(sql`select id, question, answer from question where run_id = ${run} and status = 'answered' order by ordinal, id`)
      ).rows) {
        add('A', 'answer', a.id, a.question, `Question: ${a.question} Answer: ${a.answer}`);
      }
    }
    const due = await loadDue(tx, projectId, job.requested_by, today);
    for (const rule of due.rules.filter((r) => r.status === 'active')) {
      const first = occurrences(rule, due.ctx, ALL_DATES).find((o) => o.on !== null && o.on >= day);
      if (first?.on) add('C', 'due', rule.id, rule.label, `${rule.label}${rule.clause ? ` (clause ${rule.clause})` : ''}: next date ${first.on}`);
    }
    for (const [id, t] of await scheduleNow(tx, projectId, job.requested_by, day)) {
      add('T', 'task', id, t.name, `${t.name}: planned ${t.start} to ${t.finish}${t.deadline ? `, deadline ${t.deadline}` : ''}, ${t.percent}% done`);
    }
    for (const d of (await readDecisions(tx, projectId)).filter((x) => x.status === 'decided' && x.id !== decision.id)) {
      const chosen = optionsOf(d).find((o) => o.id === d.chosen_option);
      add('D', 'decision', d.id, d.question, `Decided on ${d.decided_on}: ${d.question} Chosen: ${chosen?.label ?? ''}`);
    }
    for (const e of (
      await tx.execute<{ id: string; kind: string; title: string }>(sql`select id, kind::text, title from register_entry where project_id = ${projectId} and state = 'confirmed' order by kind, number`)
    ).rows) {
      add('E', 'entry', e.id, e.title, `${e.kind}: ${e.title}`);
    }
    return { decision, refs, language: await languageOf(tx, job.id) };
  });
  if (!loaded) {
    await failDecisionJob(db, job, 'not_open');
    return { outcome: 'failed', error: 'run.not_open' };
  }
  const existing = optionsOf(loaded.decision).map((o) => o.label);
  const input = { question: loaded.decision.question, context: loaded.decision.context, refs: loaded.refs.map(({ ref, text }) => ({ ref, text })), existing };
  Object.assign(sent, { input, model: ai.provider.model });
  const out = await suggestOptions(ai.provider, input, loaded.language, { effort: ai.effort });
  Object.assign(sent, { usage: out.usage, model: out.model });
  await withContext(db, asJob(job), async (tx) => {
    const projectId = loaded.decision.project_id;
    if (!out.result.ok) {
      await log(tx, job, 'decision_options', { projectId, model: out.model, input, ok: false, error: out.result.code, kept: 0, dropped: out.result.dropped, usage: out.usage });
      return;
    }
    const current = (await tx.execute<{ status: string; options: unknown; version: number }>(sql`select status, options, version from decision where id = ${job.subject_id} for update`)).rows[0];
    if (current?.status !== 'open') {
      await log(tx, job, 'decision_options', { projectId, model: out.model, input, ok: false, error: 'decided', kept: 0, dropped: 0, usage: out.usage });
      return;
    }
    const byRef = new Map(loaded.refs.map((r) => [r.ref, r.cite]));
    // Deputy's earlier options give way to the new answer; code's and the managers' stay.
    const kept = optionsOf({ options: current.options }).filter((o) => o.origin !== 'deputy');
    const room = Math.max(0, 8 - kept.length);
    const added: DecisionOption[] = out.result.value.options.slice(0, room).map((o, i) => ({
      id: `deputy-${Date.now().toString(36)}-${i + 1}`,
      label: o.label,
      origin: 'deputy',
      consequence: o.consequence,
      why: o.why,
      cites: o.refs.map((r) => byRef.get(r)).filter((c): c is DecisionCite => !!c),
    }));
    const questions = out.result.value.questions.map((q) => ({ text: oneLine(q.text), cites: q.refs.map((r) => byRef.get(r)).filter((c): c is DecisionCite => !!c) }));
    await tx.execute(sql`update decision set options = ${JSON.stringify([...kept, ...added])}::jsonb where id = ${job.subject_id}`);
    await log(tx, job, 'decision_options', {
      projectId,
      model: out.model,
      input,
      ok: true,
      error: null,
      kept: out.result.value.kept,
      dropped: out.result.value.dropped,
      usage: out.usage,
      proposal: { options: added.map((o) => ({ id: o.id, label: o.label, consequence: o.consequence, cites: o.cites })), questions },
    });
  });
  return out.result.ok ? DONE : { outcome: 'failed', error: `check.${out.result.code}` };
}
