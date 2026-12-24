/** What a piece of work is called, changed in its row of the Schedule's table. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Kind } from '../types';

export interface NameInput {
  taskId: string;
  name: string;
}

export const taskName: Kind<NameInput, AppRouterOutputs['plan']['updateTask'], 'plan.get'> = {
  record: ({ taskId }) => taskId,
  home: 'plan.get',
  draw: (plan, { taskId, name }) => ({ ...plan, tasks: plan.tasks.map((task) => (task.id === taskId ? { ...task, name } : task)) }),
  see: (plan, { taskId }) => {
    const task = plan.tasks.find((t) => t.id === taskId);
    return task ? { version: task.version, set: task.name } : null;
  },
  send: (client, input, version) => client.plan.updateTask.mutate({ ...input, version }),
  reached: ({ version }) => version,
  back: (plan, { taskId }) => {
    const task = plan.tasks.find((t) => t.id === taskId);
    return task ? { taskId, name: task.name } : null;
  },
  reread: refreshFromPlan,
  refusals: (m) => m.plan.errors,
};
