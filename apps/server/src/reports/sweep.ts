/**
 * The worker's report sweep (docs/reports-and-sponsor.md section 12.9; decision E27). When the worker
 * starts and then every 15 minutes:
 * 1. `app.report_rules_to_sweep()`, on the worker's own connection, which acts for no one, gives the
 *    ids of each active report rule whose confirming manager still manages the project;
 * 2. for each, a transaction as that manager works out the rule's dates with packages/domain against
 *    the project's own today, exactly as preparing on open does;
 * 3. for each date due now that has no report and no queued job yet, it queues one prepare_report
 *    job, as that manager, with the rule's version and the date in its payload.
 * The queue's clock never decides a report's date: only work due in the project's own today is
 * queued, under real and pinned dates alike. A unique key on rule and date keeps each date to one
 * report, whoever or whatever prepares it.
 */
import { reportDatesDue } from '@almodeer/domain';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { log } from '../logger';
import { loadDue } from '../living/load';

/** How often the worker sweeps the report rules. */
export const SWEEP_MS = 15 * 60 * 1000;

/**
 * Queues prepare_report for each date of one rule due now, as the caller: the confirming manager in
 * the sweep, or whoever confirms or changes the rule. Returns how many were queued.
 */
export async function queueRuleDates(tx: Tx, projectId: string, ruleId: string, userId: string, pinnedToday: string | undefined): Promise<number> {
  const due = await loadDue(tx, projectId, userId, pinnedToday);
  const rule = due.rules.find((r) => r.id === ruleId);
  const version = (await tx.execute<{ version: number }>(sql`select version from due_rule where id = ${ruleId}`)).rows[0]?.version;
  if (!rule || version === undefined) return 0;
  let queued = 0;
  for (const on of reportDatesDue(rule, due.ctx)) {
    if ((await tx.execute(sql`select 1 from outgoing where rule_id = ${ruleId} and occurs_on = ${on}::date`)).rows.length > 0) continue;
    const rows = await tx.execute(sql`
      insert into job (id, org_id, kind, subject_id, requested_by, payload, run_after)
      values (app.uuidv7(), app.org_id(), 'prepare_report', ${ruleId}, app.user_id(), ${JSON.stringify({ on, version })}::jsonb, now())
      on conflict (subject_id, (payload->>'on')) where kind = 'prepare_report' and status in ('queued', 'running') do nothing
      returning id`);
    queued += rows.rows.length;
  }
  return queued;
}

/** One sweep over every report rule the worker may prepare. Returns how many jobs it queued. */
export async function sweepReports(db: Db, pinnedToday: string | undefined): Promise<number> {
  const rules = (
    await db.execute<{ rule_id: string; project_id: string; org_id: string; confirmed_by: string }>(sql`select rule_id, project_id, org_id, confirmed_by from app.report_rules_to_sweep()`)
  ).rows;
  let queued = 0;
  for (const r of rules) {
    try {
      queued += await withContext(db, { userId: r.confirmed_by, orgId: r.org_id }, (tx) => queueRuleDates(tx, r.project_id, r.rule_id, r.confirmed_by, pinnedToday));
    } catch (error) {
      // One rule that cannot be dated leaves the others to be swept.
      log('warn', 'reports.sweep_rule_failed', { rule: r.rule_id, error: error instanceof Error ? error.name : 'unknown' });
    }
  }
  log('info', 'reports.sweep', { rules: rules.length, queued });
  return queued;
}
