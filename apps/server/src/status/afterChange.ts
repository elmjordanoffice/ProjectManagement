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
 * Routers none of whose routes change the evidence: the status and its note, comments, the sponsor's
 * answers (a question to the sponsor is a general decision, not a decision on a client request), the
 * person's own settings, invitations, search, Deputy's drafts of registers and briefs, the kickoff
 * drafts, the reader's own "Since you last looked", custom reports, and the organisation's templates
 * and logo.
 */
// Not heard yet's answers and asks, and the private review, change nothing the status reads (docs/foresight.md sections 8 and 9).
// One Today's opening steps are each a project's own route, called in process, which runs the rule itself where it changes evidence.
// Nor does the conversation: the rule run at each message would leave a time others could count (docs/conversation.md section 10).
const QUIET_ROUTERS = ['status.', 'comments.', 'sponsor.', 'me.', 'invitations.', 'search.', 'deputy.', 'briefs.', 'drafting.', 'kickoff.', 'since.', 'customReports.', 'organisation.', 'notHeard.', 'privateReview.', 'today.', 'conversation.'];

/**
 * Routes of routers that also change the evidence, which change none themselves. A report's own
 * routes write the report alone, and each that composes it runs the rule first; approving a plan
 * document saves the Schedule's baseline, so it is not here, and neither are the report rules' routes
 * (`reports.schedule`, `reports.confirmAgain`, `reports.stopSchedule`), whose rules are among our duties.
 */
const QUIET_ROUTES = new Set([
  'plans.draft',
  'plans.editSection',
  'plans.newVersion',
  'plans.refreshMilestones',
  'plans.challenge',
  'plans.respond',
  'plans.respondAll',
  'plans.export',
  // A project's outline saved as a template copies it and changes nothing of the project.
  'projects.saveAsTemplate',
  'reports.create',
  'reports.composeAgain',
  'reports.editFigure',
  'reports.editWords',
  'reports.setBlocks',
  'reports.setEntries',
  'reports.setParts',
  // The ceremonies' records that hold none of the evidence: a stand-up's words (its confidence is a check-in of its own),
  // a review's and a retrospective's own rows and lines, and a draft issue or lesson made from them.
  'standup.answer',
  'standup.stuckToIssue',
  'sprintReview.save',
  'sprintReview.addFeedback',
  'sprintReview.removeFeedback',
  'sprintReview.putBackFeedback',
  'retrospective.save',
  'retrospective.addNote',
  'retrospective.editNote',
  'retrospective.removeNote',
  'retrospective.putBackNote',
  'retrospective.toLesson',
  // A card that waits, or leaves the lists, is no record yet; a link to a message, or the words kept with a record, changes nothing the status
  // reads (docs/conversation.md section 10). Recording and undoing change the project's records, so they are not here.
  'conversationRecords.propose',
  'conversationRecords.sayRight',
  'conversationRecords.notACommitment',
  'conversationRecords.dismiss',
  'conversationRecords.link',
  'conversationRecords.dropQuotes',
  'conversationRecords.prepare',
  'reports.setCustom',
  'reports.draftWords',
  'reports.approve',
  'reports.reopen',
  'reports.cancel',
]);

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

/**
 * The projects a mutation's input names, directly or through the records it names, as its sender
 * reads them: a task, link, acceptance, document, rule, budget line, cost, import, decision or change
 * request; a fact of the contract, which our duties' dates rest on, or an issue of its reading, which
 * can dispute them; the communication item a report rule schedules; and a plan document, whose
 * approval saves the baseline.
 */
export async function projectsTouched(db: Db, who: { userId: string; orgId: string }, path: string, input: unknown): Promise<string[]> {
  if (QUIET_ROUTERS.some((p) => path.startsWith(p)) || QUIET_ROUTES.has(path)) return [];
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
            union all select project_id from contract_item where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from finding where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from communication_item where id = any(${sql.param(ids)}::uuid[])
            union all select project_id from plan_version where id = any(${sql.param(ids)}::uuid[])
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
