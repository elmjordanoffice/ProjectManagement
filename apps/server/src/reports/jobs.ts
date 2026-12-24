/**
 * The report jobs (docs/reports-and-sponsor.md sections 12.9 and 14; docs/architecture.md section
 * 3.9):
 *
 * - prepare_report, queued by the worker's sweep for a report rule's date, runs as the manager who
 *   confirmed the rule, under their row-level security. It does nothing if the rule has stopped, its
 *   version is no longer the one in its payload, or the date already has its report; otherwise it
 *   composes the report and, when Deputy is set up, queues draft_report.
 * - draft_report asks Deputy for the words around a draft's figures, one run per language, checks
 *   them, and writes what passed into the draft, as the manager who asked. It writes its row to What
 *   Deputy did, and records usage and outcome only: the logs hold no report text.
 */
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { AiError, draftReportWords, FIXTURE_MODEL, NO_USAGE, REPORT_PROMPT_VERSIONS, addUsage, type AiSetup, type ReportWords, type Usage } from '@almodeer/ai';
import { reportAudience, reportDatesDue, type ReportAudience, type ReportKind } from '@almodeer/domain';
import { reportKindName } from '@almodeer/i18n';
import { deputyAtWork, recordAction, type Sent } from '../living/actions';
import { apart } from '../living/apart';
import { loadDue } from '../living/load';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { languagesOf, type ReportContent, type Word, type Words } from './content';
import { deputyLines, layoutReport, periodText } from './layout';
import { refreshStatus } from '../status/pipeline';
import { createReport, readReport, writeWords } from './store';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

/** Whether a report holds the summary Deputy words. The sponsor's one-page summary holds the sponsor home's blocks only (section 12.2). */
export const holdsSummary = (content: Pick<ReportContent, 'blocks'>) => content.blocks.some((b) => b.key === 'summary');

/**
 * Queues Deputy's words for a draft as the manager asking, unless the report holds no summary for
 * them or a run is already queued or running for it, whichever manager asked: then this one waits for that.
 */
export async function queueDraftWords(tx: Tx, reportId: string): Promise<boolean> {
  const report = await readReport(tx, reportId);
  if (!report || !holdsSummary(report.content)) return false;
  if (await draftingNow(tx, reportId)) return false;
  // Two who ask at the same moment both come this far: the second finds the first's run in its place.
  const queued = await tx.execute(
    sql`insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), app.org_id(), 'draft_report', ${reportId}, app.user_id(), '{}'::jsonb)
        on conflict (subject_id) where kind = 'draft_report' and status in ('queued', 'running') do nothing returning id`,
  );
  return queued.rows.length > 0;
}

/** Whether Deputy's words are being drafted for a report now, whichever manager asked. */
export const draftingNow = (tx: Tx, reportId: string): Promise<boolean> => deputyAtWork(tx, 'draft_report', reportId);

/** Whether Deputy's last try at a report's words failed, after its last success. */
export async function draftFailed(tx: Tx, reportId: string): Promise<boolean> {
  const last = (
    await tx.execute<{ status: string }>(
      sql`select status from assistant_action where task = 'draft_report' and subject_type = 'outgoing' and subject_id = ${reportId} order by created_at desc limit 1`,
    )
  ).rows[0];
  return last?.status === 'failed';
}

// ---------------------------------------------------------------------------------------------
// prepare_report
// ---------------------------------------------------------------------------------------------

type RuleRow = {
  id: string;
  project_id: string;
  status: string;
  kind: string;
  version: number;
  language: 'en' | 'ar' | 'both' | null;
  audience_party_id: string | null;
  party_kind: string | null;
  communication_item_id: string | null;
  report_kind: ReportKind | null;
  template_id: string | null;
  item_language: 'en' | 'ar' | null;
};

/** The report a rule prepares: its kind from the communication plan's row, and its audience from the rule's audience party (section 12.2). */
export function scheduledReport(rule: Pick<RuleRow, 'report_kind' | 'party_kind' | 'audience_party_id'>): { kind: ReportKind; audience: ReportAudience; partyId: string | null } {
  const clientParty = rule.party_kind === 'client';
  const kind: ReportKind = rule.report_kind ?? (clientParty ? 'client_progress' : 'monthly');
  const audience = kind === 'client_progress' ? 'client' : reportAudience(kind, { ruleAudiencePartyIsClient: clientParty });
  return { kind, audience, partyId: audience === 'client' ? rule.audience_party_id : null };
}

async function readRule(tx: Tx, ruleId: string): Promise<RuleRow | undefined> {
  return (
    await tx.execute<RuleRow>(
      sql`select r.id, r.project_id, r.status::text, r.kind::text, r.version, r.language::text as language, r.audience_party_id, pa.kind::text as party_kind,
                 r.communication_item_id, ci.report_kind::text as report_kind, t.id as template_id, ci.language::text as item_language
          from due_rule r
          left join party pa on pa.id = r.audience_party_id
          left join communication_item ci on ci.id = r.communication_item_id
          -- One no longer in use is left out rather than refused: the report is due whatever it is printed with.
          left join report_template t on t.id = ci.template_id and t.status = 'active'
          where r.id = ${ruleId}`,
    )
  ).rows[0];
}

/**
 * Prepares a rule's date as the caller, unless its report exists: composes the report and, when
 * Deputy is set up, queues its words. Returns the report's id, or null when nothing was prepared.
 */
async function prepareRuleDate(tx: Tx, rule: RuleRow, on: string, userId: string, today: string | undefined, ai: AiSetup): Promise<string | null> {
  if ((await tx.execute(sql`select 1 from outgoing where rule_id = ${rule.id} and occurs_on = ${on}::date`)).rows.length > 0) return null;
  const what = scheduledReport(rule);
  if (what.audience === 'client' && !what.partyId) return null;
  const created = await createReport(tx, userId, today, {
    projectId: rule.project_id,
    kind: what.kind,
    audience: what.audience,
    language: rule.language ?? rule.item_language ?? 'en',
    partyId: what.partyId,
    milestoneTaskId: null,
    rule: { id: rule.id, on, communicationItemId: rule.communication_item_id, templateId: rule.template_id },
  });
  if (created && ai.available) await queueDraftWords(tx, created.id);
  return created?.id ?? null;
}

export async function runPrepareReport(db: Db, ai: AiSetup, job: ClaimedJob, today: string | undefined): Promise<JobOutcome> {
  // The status pipeline records the project's status first, so the report carries exactly the status everyone sees.
  const project = await withContext(db, asJob(job), async (tx) => (await tx.execute<{ project_id: string }>(sql`select project_id from due_rule where id = ${job.subject_id}`)).rows[0]?.project_id);
  if (project) await refreshStatus(db, job.org_id, job.requested_by, project, today);
  await withContext(db, asJob(job), async (tx) => {
    // The job is read as the manager it runs as, as its row-level security allows.
    const payload = (await tx.execute<{ on: string; version: number }>(sql`select payload->>'on' as on, (payload->>'version')::int as version from job where id = ${job.id}`)).rows[0];
    if (!payload) return;
    const rule = await readRule(tx, job.subject_id);
    // A rule that stopped or changed since the sweep queued this date is the sweep's to look at again.
    if (!rule || rule.status !== 'active' || rule.kind !== 'report' || rule.version !== payload.version) return;
    await prepareRuleDate(tx, rule, payload.on, job.requested_by, today, ai);
  });
  return DONE;
}

/**
 * Preparing on open, the catch-up (section 12.9): when a manager opens the project, each report rule's
 * dates due now that have no report yet are prepared as that manager. The sweep normally prepared
 * them already, so this prepares nothing more; it reaches a date the sweep could not, such as a rule
 * whose confirming manager has left. One that can't be prepared keeps back no other. Returns how many reports it prepared.
 */
export async function prepareDueReports(tx: Tx, projectId: string, userId: string, today: string | undefined, ai: AiSetup): Promise<number> {
  const due = await loadDue(tx, projectId, userId, today);
  let prepared = 0;
  for (const dueRule of due.rules.filter((r) => r.kind === 'report' && r.status === 'active')) {
    const rule = await readRule(tx, dueRule.id);
    if (!rule) continue;
    for (const on of reportDatesDue(dueRule, due.ctx)) if (await apart(tx, projectId, 'report', (one) => prepareRuleDate(one, rule, on, userId, today, ai))) prepared++;
  }
  return prepared;
}

// ---------------------------------------------------------------------------------------------
// draft_report
// ---------------------------------------------------------------------------------------------

async function log(tx: Tx, job: ClaimedJob, r: { projectId: string; model: string | null; input: unknown; ok: boolean; error: string | null; kept: number; dropped: number; usage: Usage; proposal?: unknown }) {
  await recordAction(tx, {
    jobId: job.id,
    projectId: r.projectId,
    task: 'draft_report',
    subjectType: 'outgoing',
    subjectId: job.subject_id,
    model: r.model,
    promptVersion: REPORT_PROMPT_VERSIONS.draft_report,
    input: r.input,
    status: r.ok ? 'succeeded' : 'failed',
    error: r.error,
    kept: r.kept,
    dropped: r.dropped,
    usage: r.usage,
    proposal: r.proposal,
  });
}

export async function failDraftReport(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    const row = (await tx.execute<{ project_id: string }>(sql`select project_id from outgoing where id = ${job.subject_id}`)).rows[0];
    if (!row) return;
    await log(tx, job, { projectId: row.project_id, model: sent.model ?? null, input: sent.input, ok: false, error: code, kept: 0, dropped: 0, usage: sent.usage ?? NO_USAGE });
  });
}

/** Deputy's checked words as the report keeps them. */
function asWords(w: ReportWords, handWritten: boolean, linesKey: string): Words {
  const part = (p: { text: string; refs: string[] }): Word => ({ text: p.text, refs: p.refs, origin: 'deputy', by: null });
  return {
    summary: w.summary ? part(w.summary) : null,
    points: w.points.map(part),
    slides: w.slides.map((s) => ({ ...part(s), slide: s.slide })),
    kept: w.kept,
    dropped: w.dropped,
    handWritten,
    linesKey,
  };
}

export async function runDraftReport(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failDraftReport(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const loaded = await withContext(db, asJob(job), async (tx) => {
      const report = await readReport(tx, job.subject_id);
      if (!report || report.status !== 'draft') return null;
      const runs = languagesOf(report.content.language).map((language) => {
        const laid = layoutReport(report.content, { locale: language, title: report.title });
        const lines = deputyLines(report.content, laid);
        return {
          language,
          key: lines.key,
          input: { kindName: reportKindName(language, report.content.reportKind), audience: report.content.audience, period: periodText(language, report.content.period), lines: lines.lines, slides: lines.slides },
        };
      });
      return { report, runs };
    });
    if (!loaded) {
      await failDraftReport(db, job, 'not_draft');
      return { outcome: 'failed', error: 'run.not_draft' };
    }
    Object.assign(sent, { input: loaded.runs.map((r) => r.input), model: ai.provider.model });
    // Each language is a separate run, checked on its own.
    const drafted: Partial<Record<'en' | 'ar', { words: ReportWords; key: string }>> = {};
    let usage = NO_USAGE;
    let model = ai.provider.model;
    for (const run of loaded.runs) {
      const out = await draftReportWords(ai.provider, run.input, run.language, { effort: 'medium' });
      usage = addUsage(usage, out.usage);
      model = out.model;
      drafted[run.language] = { words: out.words, key: run.key };
    }
    Object.assign(sent, { usage, model });
    const kept = Object.values(drafted).reduce((a, d) => a + d.words.kept, 0);
    const dropped = Object.values(drafted).reduce((a, d) => a + d.words.dropped, 0);
    await withContext(db, asJob(job), async (tx) => {
      const report = await readReport(tx, job.subject_id);
      if (!report || report.status !== 'draft') {
        await log(tx, job, { projectId: loaded.report.project_id, model, input: sent.input, ok: false, error: 'not_draft', kept: 0, dropped: 0, usage });
        return;
      }
      const words: ReportContent['words'] = { ...report.content.words };
      for (const [language, d] of Object.entries(drafted) as ['en' | 'ar', { words: ReportWords; key: string }][]) words[language] = asWords(d.words, model === FIXTURE_MODEL, d.key);
      await writeWords(tx, report, report.version, words);
      await log(tx, job, {
        projectId: report.project_id,
        model,
        input: sent.input,
        ok: true,
        error: null,
        kept,
        dropped,
        usage,
        // The checked answer as shown, with the lines each part cites.
        proposal: Object.fromEntries(Object.entries(drafted).map(([language, d]) => [language, { summary: d.words.summary, points: d.words.points, slides: d.words.slides }])),
      });
    });
    return DONE;
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failDraftReport(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}
