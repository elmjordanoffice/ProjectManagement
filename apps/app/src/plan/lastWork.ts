import type { PlanSnapshot, PlanTask } from './data';

type Plan = Pick<PlanSnapshot, 'keyDate'> & { tasks: readonly PlanTask[]; links: readonly Pick<PlanSnapshot['links'][number], 'predecessorId' | 'successorId'>[] };

/**
 * The open work that ends last, while no work leads to go-live: what go-live most likely waits for, to be linked to it in
 * one press by whoever plans the work, and never by itself. Work that already waits for go-live is left out, and so is work
 * dated by its sprint, which a link never moves.
 */
export function lastWork({ keyDate, tasks, links }: Plan): { id: string; name: string } | null {
  if (!keyDate?.unlinked) return null;
  const after = new Set([keyDate.taskId]);
  const queue = [keyDate.taskId];
  while (queue.length) {
    const id = queue.pop()!;
    for (const { predecessorId, successorId } of links) {
      if (predecessorId !== id || after.has(successorId)) continue;
      after.add(successorId);
      queue.push(successorId);
    }
  }
  const ends = (task: PlanTask) => task.expected ?? task.finish;
  let last: PlanTask | null = null;
  for (const task of tasks) if (!task.summary && !task.milestone && !task.sprintDated && task.status !== 'done' && !after.has(task.id) && (!last || ends(task) >= ends(last))) last = task;
  return last && { id: last.id, name: last.name };
}
