/**
 * Where a task made from a message goes when nobody says (docs/conversation.md section 6.1): beside the task
 * the message names, else at the end of the phase under way; on work in sprints, in the backlog, outside any
 * sprint.
 */
import { sql, type Tx } from '@almodeer/db';
import { phaseUnderWay, type RecordDraft, type RecordPlace, type RecordQuote } from '@almodeer/domain';
import type { MessageView } from '../conversation/load';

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

/** The tasks a message names, in their order; for a card, those its own sentences name before the others. */
export const tasksNamed = (m: MessageView | undefined, quotes: readonly RecordQuote[] = []): string[] =>
  [...quotes.flatMap((q) => q.records), ...(m?.records ?? []).filter((r) => r.open)].flatMap((r) => (r.type === 'plan_task' ? [r.id] : []));

/** A card's task where it goes unless someone says otherwise, given the tasks it names. In a backlog the sprint sets the date (section 6.2), so it has none there. */
export function inPlace(outline: Outline, draft: RecordDraft, named: readonly string[]): { draft: RecordDraft; place: { in: 'plan' | 'backlog'; phase: string | null; beside: string | null } | null } {
  if (draft.kind !== 'commitment' && draft.kind !== 'task') return { draft, place: null };
  const place = draft.fields.place ?? usualPlace(outline, named);
  const fields = { place, due: place.in === 'backlog' ? null : draft.fields.due };
  return {
    draft: draft.kind === 'task' ? { kind: draft.kind, fields: { ...draft.fields, ...fields } } : { kind: draft.kind, fields: { ...draft.fields, ...fields } },
    place: { in: place.in, ...placeNames(outline, place) },
  };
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
