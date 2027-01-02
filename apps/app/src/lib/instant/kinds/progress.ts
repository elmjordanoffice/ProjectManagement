/** How far a piece of work is: ticked, moved on the board, or its percent set. */
import { inStep, isLate } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { PlanTask } from '../../../plan/data';
import { recordedProgress } from '../../../plan/recorded';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Kind } from '../types';

export interface ProgressInput {
  taskId: string;
  status?: PlanTask['status'];
  percent?: number;
}

/**
 * The row as it stands with this progress: its mark, and what a row says of itself that follows from the mark alone. What it
 * does to the rows after it, to its phase and to every count is the server's to work out, and comes with its answer.
 */
export function withProgress(task: PlanTask, input: ProgressInput, today: string): PlanTask {
  const now = recordedProgress(task).percent;
  const { status, percent } = inStep(now, input, task.shareBefore);
  const drawn = { ...task, status, percentComplete: percent, recorded: null, ...(now < 100 && percent === 100 ? { shareBefore: now } : null) };
  if (status === 'done') return { ...drawn, progress: 'done', doneOn: task.status === 'done' ? task.doneOn : today, late: false, behind: false, waiting: false, ready: false, delivered: null };
  const late = isLate({ status, due: task.due }, today);
  const progress = task.progress === 'late' || task.progress === 'behind' ? task.progress : percent === 0 ? 'not_started' : 'on_track';
  return { ...drawn, progress, doneOn: null, late, waiting: status === 'not_started' && task.waitingOn.length > 0 };
}

export const progress: Kind<ProgressInput, AppRouterOutputs['tasks']['updateProgress'], 'plan.get'> = {
  record: ({ taskId }) => taskId,
  home: 'plan.get',
  draw: (plan, input) => ({ ...plan, tasks: plan.tasks.map((task) => (task.id === input.taskId ? withProgress(task, input, plan.today) : task)) }),
  see: (plan, { taskId }) => {
    const task = plan.tasks.find((t) => t.id === taskId);
    return task ? { version: task.version, set: recordedProgress(task) } : null;
  },
  send: (client, input, version, how) => client.tasks.updateProgress.mutate({ ...input, version }, how),
  reached: ({ version }) => version,
  back: (plan, { taskId }) => {
    const task = plan.tasks.find((t) => t.id === taskId);
    return task ? { taskId, ...recordedProgress(task) } : null;
  },
  reread: refreshFromPlan,
  refusals: (m) => m.plan.errors,
};
