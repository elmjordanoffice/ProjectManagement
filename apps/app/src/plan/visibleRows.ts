/**
 * Which rows of the plan the Schedule shows. Apart from the plan's own reading and writing, so a filter
 * can be held to the count beside it (tasks/filters.test.ts).
 */
import type { PlanTask } from './data';

/** Which tasks the plan shows: each filter keeps the tasks the count of the same name counts (`counts` on the snapshot). */
export type PlanFilter = 'all' | 'mine' | 'late' | 'behind' | 'critical';

/** The rows to show: collapsed summaries hide what is under them; a filter keeps matches and their summaries. */
export function visibleRows(tasks: PlanTask[], collapsed: Set<string>, filter: PlanFilter, myPersonId: string | null): PlanTask[] {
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
  const matches = (x: PlanTask) =>
    !x.summary &&
    (filter === 'mine'
      ? !!myPersonId && x.assignees.some((a) => a.personId === myPersonId)
      : filter === 'late'
        ? x.late
        : filter === 'behind'
          ? x.behind
          : x.critical && x.status !== 'done');
  const byId = new Map(tasks.map((x) => [x.id, x]));
  const keep = new Set<string>();
  for (const x of tasks) {
    if (!matches(x)) continue;
    keep.add(x.id);
    for (let p = x.parentId; p; p = byId.get(p)?.parentId ?? null) keep.add(p);
  }
  return tasks.filter((x) => keep.has(x.id));
}
