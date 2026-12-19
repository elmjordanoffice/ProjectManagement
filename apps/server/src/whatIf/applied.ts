/**
 * An applied scenario's frozen record (docs/foresight.md section 6.7; migration 0106): kept in the
 * transaction that applies it, and read back in place of working it out again, so the page shows what
 * was applied as it was then.
 */
import { sql, type Tx } from '@almodeer/db';
import { appliedRecord, type WhatIfApplied, type WhatIfBase, type WhatIfChange, type WhatIfPlan } from '@almodeer/domain';

/** Keeps what the scenario showed on the plan just before it was applied, as the manager who applied it. */
export async function keepApplied(tx: Tx, scenarioId: string, plan: WhatIfPlan, changes: readonly WhatIfChange[], base: WhatIfBase): Promise<void> {
  const record = appliedRecord(plan, changes, base);
  await tx.execute(sql`select app.keep_applied_scenario(${scenarioId}, ${JSON.stringify(record)}::jsonb)`);
}

/** The frozen records of the project's scenarios applied now, by scenario; a record of an earlier apply, since undone, is never read. */
export async function readApplied(tx: Tx, projectId: string): Promise<Map<string, WhatIfApplied>> {
  const rows = (
    await tx.execute<{ id: string; record: WhatIfApplied }>(
      sql`select a.scenario_id as id, a.record from scenario_applied a join scenario s on s.id = a.scenario_id
          where a.project_id = ${projectId} and s.state = 'applied' and s.applied_at = a.applied_at`,
    )
  ).rows;
  return new Map(rows.map((r) => [r.id, r.record]));
}
