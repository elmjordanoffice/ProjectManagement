import type { PlanSnapshot, PlanTask } from '../plan/data';

/** The top-level phase a task belongs to, for context in flat lists. */
export function phaseOf(snapshot: Pick<PlanSnapshot, 'tasks'>, task: PlanTask): PlanTask | null {
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  let top: PlanTask | null = null;
  for (let p = task.parentId ? byId.get(task.parentId) : undefined; p; p = p.parentId ? byId.get(p.parentId) : undefined) top = p;
  return top;
}
