/**
 * How many tasks took other days because one did, for the words under the Schedule once a bar is put down. Only the server
 * may count them: the plan on a screen can be older than a colleague's last change.
 */
import { computePlan, todayIn, type PlanData, type TaskRow } from './snapshot';

/** What a task's own days come from, as stored. */
export type DateFields = Pick<TaskRow, 'mode' | 'manual_start' | 'constraint_type' | 'constraint_date' | 'duration'>;

/** `data` is the plan as it stood before the task was given `after`. Phases follow the tasks in them and aren't counted. */
export function movedWith(data: PlanData, taskId: string, after: DateFields, pinnedToday: string | undefined): number {
  const today = todayIn(data.project.time_zone, pinnedToday);
  const daysOf = (plan: PlanData) => new Map(computePlan(plan, today).snapshot.tasks.map((task) => [task.id, task]));
  const was = daysOf(data);
  const now = daysOf({ ...data, tasks: data.tasks.map((row) => (row.id === taskId ? { ...row, ...after } : row)) });
  return [...now.values()].filter((task) => {
    const before = was.get(task.id);
    return !task.summary && task.id !== taskId && before && (before.start !== task.start || before.finish !== task.finish);
  }).length;
}
