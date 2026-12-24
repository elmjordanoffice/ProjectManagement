/**
 * Which rows of the plan the Schedule shows. Apart from the plan's own reading and writing, so a filter
 * can be held to the count beside it (tasks/filters.test.ts).
 */
import type { PlanTask } from './data';

/** Which tasks the plan shows: each filter keeps the tasks the count of the same name counts (`counts` on the snapshot). */
export type PlanFilter = 'all' | 'mine' | 'late' | 'behind' | 'critical' | 'dates' | 'conflicts';

/** Whether a filter keeps a row by itself. A phase is never kept so: it stands while something under it does. */
export function keptBy(filter: PlanFilter, x: PlanTask, myPersonId: string | null, conflicts: ReadonlySet<string> = NONE): boolean {
  if (filter === 'conflicts') return conflicts.has(x.id);
  if (x.summary) return false;
  if (filter === 'all') return true;
  if (filter === 'mine') return !!myPersonId && x.assignees.some((a) => a.personId === myPersonId);
  if (filter === 'late') return x.late;
  if (filter === 'behind') return x.behind;
  if (filter === 'dates') return x.status !== 'done' && x.deadlines.length > 0;
  return x.critical && x.status !== 'done';
}

const NONE: ReadonlySet<string> = new Set();

/** The rows to show: collapsed summaries hide what is under them; a filter keeps matches and their summaries. */
export function visibleRows(tasks: PlanTask[], collapsed: ReadonlySet<string>, filter: PlanFilter, myPersonId: string | null, conflicts?: ReadonlySet<string>): PlanTask[] {
  if (filter === 'all') {
    const hidden = new Set<string>();
    return tasks.filter((x) => {
      if (x.parentId && (collapsed.has(x.parentId) || hidden.has(x.parentId))) {
        hidden.add(x.id);
        return false;
      }
      return true;
    });
  }
  const byId = new Map(tasks.map((x) => [x.id, x]));
  const keep = new Set<string>();
  for (const x of tasks) {
    if (!keptBy(filter, x, myPersonId, conflicts)) continue;
    keep.add(x.id);
    for (let p = x.parentId; p; p = byId.get(p)?.parentId ?? null) keep.add(p);
  }
  return tasks.filter((x) => keep.has(x.id));
}
