import type { PlanTask } from './data';

/**
 * What the plan itself says of a task's progress, for the places that change it. A milestone its party has
 * accepted reads as done on every page before anyone marks it so; here it is still what was last recorded.
 */
export function recordedProgress(task: Pick<PlanTask, 'recorded' | 'status' | 'percentComplete'>): { status: PlanTask['status']; percent: number } {
  return task.recorded ?? { status: task.status, percent: task.percentComplete };
}
