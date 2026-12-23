/**
 * The day each done task was done (docs/architecture.md section 3.19), the one place the server works it
 * out: its actual finish, kept from its progress; for one done before that history began, the day its
 * acceptance was recorded, or it counted as accepted, else the day it was delivered. Null while none is
 * recorded, and then it reads "Done" with no date: the day it was planned for is never given in its place.
 *
 * The rule itself is the database's `app.milestone_done_day`, which the benefits and the portfolio read
 * too, reached through `app.milestone_done_on` for whoever reads the plan: a team member reads the day a
 * milestone was done though not its acceptance. The status, the closure pack, One Today and the plan's
 * snapshot all read this.
 */
import { sql, type Tx } from '@almodeer/db';

/** Every done task of the project with the day it was done, or null. Nothing for anyone who does not read the plan. */
export async function doneDays(tx: Tx, projectId: string): Promise<ReadonlyMap<string, string | null>> {
  const { rows } = await tx.execute<{ id: string; on: string | null }>(
    sql`select t.id, coalesce(t.actual_finish_on, app.milestone_done_on(t.id))::text as on
        from plan_task t where t.project_id = ${projectId} and (t.status = 'done' or t.percent_complete >= 100)`,
  );
  return new Map(rows.map((r) => [r.id, r.on]));
}
