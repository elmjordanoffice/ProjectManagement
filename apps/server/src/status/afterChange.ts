/**
 * The status after a change made through the server (docs/reports-and-sponsor.md section 9.5, item
 * 4): once a request changes the project's records, the server runs the rule and records any change,
 * so the status, and when it changed, never wait for someone to read it. The projects a request
 * touches are found from its input before it runs, while what it changes or deletes still exists:
 * the project it names, or the project of each record it names, as the person sending it reads
 * them. Requests that only read, and the status's own routes, change no evidence.
 */
import { sql, withContext, type Db } from '@almodeer/db';
import { log } from '../logger';
import { refreshStatus } from './pipeline';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Routes that change no evidence: the status and its note, comments, the sponsor's answers (decisions
 * are not evidence), the person's own settings, invitations, search, Deputy's drafts, briefs, the
 * plan documents, the reader's own "Since you last looked", custom reports, the reports themselves
 * (each composition runs the rule first) and the organisation's templates and logo.
 */
const QUIET = ['status.', 'comments.', 'sponsor.', 'me.', 'invitations.', 'search.', 'deputy.', 'briefs.', 'drafting.', 'kickoff.', 'plans.', 'since.', 'customReports.', 'reports.', 'organisation.'];

/** Every id in a request's input, one level deep and in arrays of ids, with the project it names, if any. */
function idsIn(input: unknown): { projectId: string | null; ids: string[] } {
  if (!input || typeof input !== 'object') return { projectId: null, ids: [] };
  const record = input as Record<string, unknown>;
  const projectId = typeof record.projectId === 'string' && UUID.test(record.projectId) ? record.projectId : null;
  const ids = Object.entries(record)
    .filter(([k]) => k !== 'projectId')
    .flatMap(([, v]) => (Array.isArray(v) ? v : [v]))
    .filter((v): v is string => typeof v === 'string' && UUID.test(v));
  return { projectId, ids: [...new Set(ids)] };
}

/** The projects a mutation's input names, directly or through the records it names, as its sender reads them. */
export async function projectsTouched(db: Db, who: { userId: string; orgId: string }, path: string, input: unknown): Promise<string[]> {
  if (QUIET.some((p) => path.startsWith(p))) return [];
  const { projectId, ids } = idsIn(input);
  if (projectId) return [projectId];
  if (ids.length === 0) return [];
  const rows = await withContext(db, who, (tx) =>
    tx.execute<{ project_id: string }>(
      sql`select distinct project_id from (
            select project_id from plan_task where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from task_link where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from acceptance where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from outgoing where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from due_rule where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from budget_line where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from cost_entry where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from cost_import where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from decision where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from change_request where id = any(${sql.param(ids)}::uuid[])
          ) touched`,
    ),
  );
  return rows.rows.map((r) => r.project_id);
}

/** Runs the rule for each project a change touched. A failure is logged and never fails the change itself. */
export async function afterChange(db: Db, who: { userId: string; orgId: string }, projects: readonly string[], pinned: string | undefined): Promise<void> {
  for (const projectId of projects) {
    try {
      await refreshStatus(db, who.orgId, who.userId, projectId, pinned);
    } catch (error) {
      log('warn', 'status.afterChange', { projectId, error: error instanceof Error ? error.name : 'unknown' });
    }
  }
}
