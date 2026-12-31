import { suggestedMilestone } from '@almodeer/domain';
import type { PlanSnapshot, PlanTask } from './data';

type Plan = Pick<PlanSnapshot, 'keyDate'> & { tasks: readonly PlanTask[]; links: readonly Pick<PlanSnapshot['links'][number], 'predecessorId' | 'successorId'>[] };
type Work = { id: string; name: string } | null;

const ends = (task: PlanTask) => task.expected ?? task.finish;
const lastOf = (work: readonly PlanTask[]): PlanTask | null => work.reduce<PlanTask | null>((last, task) => (!last || ends(task) >= ends(last) ? task : last), null);
const named = (task: PlanTask | null): Work => task && { id: task.id, name: task.name };

/** The open work that could come before a milestone. Work that already waits for it is left out, and so is work dated by its sprint, which a link never moves. */
function openBefore(milestone: string, { tasks, links }: Pick<Plan, 'tasks' | 'links'>): PlanTask[] {
  const after = new Set([milestone]);
  const queue = [milestone];
  while (queue.length) {
    const id = queue.pop()!;
    for (const { predecessorId, successorId } of links) {
      if (predecessorId !== id || after.has(successorId)) continue;
      after.add(successorId);
      queue.push(successorId);
    }
  }
  return tasks.filter((task) => !task.summary && !task.milestone && !task.sprintDated && task.status !== 'done' && !after.has(task.id));
}

/**
 * The open work that ends last, while no work leads to go-live: what go-live most likely waits for, to be linked to it in
 * one press by whoever plans the work, and never by itself.
 */
export function lastWork(plan: Plan): Work {
  return plan.keyDate?.unlinked ? named(lastOf(openBefore(plan.keyDate.taskId, plan))) : null;
}

/**
 * The one piece of open work that fits any other milestone of the contract: the task that shares the most of its name, else the
 * last work of the phase that does, or of the phase it stands in. Null where none is the one, and a person then chooses.
 */
export function fittingWork(plan: Plan, milestone: PlanTask): Work {
  const work = openBefore(milestone.id, plan);
  const under = (phase: string | null): PlanTask[] => {
    if (phase === null) return [];
    const inside = new Set([phase]);
    // The rows stand in the plan's order, so a phase comes before what it holds.
    for (const task of plan.tasks) if (task.parentId && inside.has(task.parentId)) inside.add(task.id);
    return work.filter((task) => inside.has(task.id));
  };
  const phases = plan.tasks.filter((task) => task.summary && under(task.id).length > 0);
  return named(suggestedMilestone(milestone.name, work) ?? lastOf(under(suggestedMilestone(milestone.name, phases)?.id ?? null)) ?? lastOf(under(milestone.parentId)));
}
