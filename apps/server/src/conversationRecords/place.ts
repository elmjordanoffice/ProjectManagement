/**
 * Where a task made from a message goes when nobody says (docs/conversation.md section 6.1): beside the task
 * the message names, else at the end of the phase under way; on work in sprints, in the backlog, outside any
 * sprint.
 */
import { sql, type Tx } from '@almodeer/db';
import { phaseUnderWay, type RecordPlace } from '@almodeer/domain';

export interface OutlineRow {
  id: string;
  parentId: string | null;
  position: number;
  percentComplete: number;
  name: string;
  /** An item, or an epic, of a backlog, or a phase whose work runs in sprints. */
  backlog: boolean;
  inSprints: boolean;
}

export interface Outline {
  rows: OutlineRow[];
  /** The whole project works in sprints or continuous flow; on a Mixed one, only its phases marked so. */
  agile: boolean;
}

export async function readOutline(tx: Tx, projectId: string): Promise<Outline> {
  const agile = (await tx.execute<{ agile: boolean }>(sql`select app.works_agile(p.id) and p.approach = 'agile' as agile from project p where p.id = ${projectId}`)).rows[0]?.agile === true;
  const rows = (
    await tx.execute<{ id: string; parent_id: string | null; position: number; percent_complete: number; name: string; backlog: boolean; in_sprints: boolean }>(
      sql`select id, parent_id, position, percent_complete, name, (backlog_rank is not null or kind = 'epic') as backlog, in_sprints
          from plan_task where project_id = ${projectId} order by position, created_at`,
    )
  ).rows;
  return {
    agile,
    rows: rows.map((r) => ({ id: r.id, parentId: r.parent_id, position: r.position, percentComplete: r.percent_complete, name: r.name, backlog: r.backlog, inSprints: r.in_sprints })),
  };
}

/** Where a task goes, given the tasks its message names, in their order. */
export function usualPlace(outline: Outline, named: readonly string[]): RecordPlace {
  if (outline.agile) return { in: 'backlog' };
  const by = new Map(outline.rows.map((r) => [r.id, r]));
  const beside = named.map((id) => by.get(id)).find((r) => r !== undefined);
  if (beside) {
    if (beside.backlog || beside.inSprints) return { in: 'backlog' };
    const phase = outline.rows.some((r) => r.parentId === beside.id);
    return phase ? { in: 'plan', afterTaskId: null, parentId: beside.id } : { in: 'plan', afterTaskId: beside.id, parentId: null };
  }
  const phase = phaseUnderWay(outline.rows);
  if (phase !== null && by.get(phase)!.inSprints) return { in: 'backlog' };
  return { in: 'plan', afterTaskId: null, parentId: phase };
}

/** The names a place is said with: the task it goes beside, and the phase it falls in. */
export function placeNames(outline: Outline, place: RecordPlace): { phase: string | null; beside: string | null } {
  if (place.in === 'backlog') return { phase: null, beside: null };
  const by = new Map(outline.rows.map((r) => [r.id, r]));
  const beside = place.afterTaskId ? by.get(place.afterTaskId) : undefined;
  let top = beside ? (beside.parentId ? by.get(beside.parentId) : undefined) : place.parentId ? by.get(place.parentId) : undefined;
  while (top?.parentId) top = by.get(top.parentId);
  return { phase: top?.name ?? null, beside: beside?.name ?? null };
}
