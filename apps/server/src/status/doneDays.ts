/**
 * The day each done task was done (docs/architecture.md section 3.19), the one place the server works it
 * out. A milestone with a delivery that stands was done on the day it was delivered: the days from the
 * contract's date to it are how late we were, and its party's acceptance is its own, later day, told beside it
 * and never counted as our lateness. Anything else was done on its actual finish, kept from its progress; for
 * one done before that history began, on the day its acceptance was recorded. Null while none is recorded, and
 * then it reads "Done" with no date: the day it was planned for is never given in its place. A milestone its
 * party has accepted is done too, before anyone marks it so (`isMet` in packages/domain).
 *
 * The rule itself is the database's `app.milestone_done_day` (migration 0131), which a representative's page
 * reads too, reached through `app.milestone_done_on` for whoever reads the plan: a team member reads the day a
 * milestone was done though not its acceptance. The status, the closure pack, One Today and the plan's
 * snapshot all read this.
 */
import { sql, type Tx } from '@almodeer/db';

/** Every done task of the project with the day it was done, or null. Nothing for anyone who does not read the plan. */
export async function doneDays(tx: Tx, projectId: string): Promise<ReadonlyMap<string, string | null>> {
  const { rows } = await tx.execute<{ id: string; on: string | null }>(
    sql`select t.id, app.milestone_done_on(t.id)::text as on
        from plan_task t where t.project_id = ${projectId} and (t.status = 'done' or t.percent_complete >= 100 or t.id in (select a.task_id from app.accepted_milestones(${projectId}) a))`,
  );
  return new Map(rows.map((r) => [r.id, r.on]));
}

/** The milestones their party has accepted, which count as done (`isMet`). Nothing for anyone who does not read the plan. */
export async function acceptedMilestones(tx: Tx, projectId: string): Promise<ReadonlySet<string>> {
  const { rows } = await tx.execute<{ id: string }>(sql`select a.task_id as id from app.accepted_milestones(${projectId}) a`);
  return new Set(rows.map((r) => r.id));
}
