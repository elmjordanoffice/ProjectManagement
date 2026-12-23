/**
 * Whether the project's work has started, and the day its kick-off was held, for the pages that offer
 * drafts to start it with (docs/plan-set.md section 7).
 */
import { sql, type Tx } from '@almodeer/db';
import { doneDays } from '../status/doneDays';

/** A kick-off, as either language names it. */
const KICKOFF = '(kick[ -]?off|انطلاق)';

/**
 * Null until any task has started. `on` is the day the Schedule's kick-off milestone was done, the first
 * when there are two; null when the Schedule has none or records no day for it, and no other date is given.
 */
export async function startedOf(tx: Tx, projectId: string): Promise<{ on: string | null } | null> {
  const row = (
    await tx.execute<{ started: boolean; kickoffs: string[] | null }>(
      sql`select app.work_started(${projectId}) as started,
                 (select array_agg(t.id) from plan_task t where t.project_id = ${projectId} and t.duration = 0 and t.name ~* ${KICKOFF}) as kickoffs`,
    )
  ).rows[0]!;
  if (!row.started) return null;
  const done = row.kickoffs?.length ? await doneDays(tx, projectId) : new Map<string, string | null>();
  const days = (row.kickoffs ?? []).flatMap((id) => done.get(id) ?? []).sort();
  return { on: days[0] ?? null };
}
