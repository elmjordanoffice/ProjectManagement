/** The days of a piece of work: its start or its length, moved by the hand or with the keyboard on the Schedule. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { PlanSnapshot, PlanTask } from '../../../plan/data';
import { calendarOf, previewSchedule } from '../../../plan/engine';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Kind } from '../types';

export interface DatesInput {
  taskId: string;
  start?: string;
  duration?: number;
  /** What the task keeps to, where the change puts it back as it was. */
  constraint?: PlanTask['constraint'];
}

/**
 * The plan with these days in it, worked out by the server's own engine. What else moves is `proposed` until the server has
 * worked it out too. What a row or the page says that follows from the new days (late, at risk, the counts) is the server's.
 */
export function withDates(plan: PlanSnapshot, input: DatesInput): PlanSnapshot {
  const next = previewSchedule(plan, calendarOf(plan), input);
  const at = new Map(next?.tasks.map((task) => [task.id, task]));
  return {
    ...plan,
    tasks: plan.tasks.map((task) => {
      const { start, finish, duration } = at.get(task.id) ?? task;
      if (task.id !== input.taskId) return start === task.start && finish === task.finish ? task : { ...task, start, finish, duration, proposed: true };
      const manual = task.mode === 'manual';
      const kept = input.constraint ?? (input.start && !manual ? { type: 'SNET' as const, date: input.start } : task.constraint);
      return { ...task, start, finish, duration: input.duration ?? task.duration, manualStart: manual ? (input.start ?? task.manualStart) : task.manualStart, constraint: kept };
    }),
  };
}

const setOf = ({ mode, start, manualStart, duration, constraint }: PlanTask) => ({ start: mode === 'manual' ? (manualStart ?? start) : null, duration, constraint });

export const taskDates: Kind<DatesInput, AppRouterOutputs['plan']['updateTask'], 'plan.get'> = {
  record: ({ taskId }) => taskId,
  home: 'plan.get',
  draw: withDates,
  see: (plan, { taskId }) => {
    const task = plan.tasks.find((t) => t.id === taskId);
    return task ? { version: task.version, set: setOf(task) } : null;
  },
  send: (client, input, version, how) => client.plan.updateTask.mutate({ ...input, version }, how),
  reached: ({ version }) => version,
  back: (plan, { taskId, start, duration, constraint }) => {
    const task = plan.tasks.find((t) => t.id === taskId);
    if (!task) return null;
    const was = setOf(task);
    return {
      taskId,
      ...(duration === undefined ? {} : { duration: was.duration }),
      ...(start === undefined && constraint === undefined ? {} : { constraint: was.constraint, ...(was.start === null ? {} : { start: was.start }) }),
    };
  },
  reread: refreshFromPlan,
  refusals: (m) => m.plan.errors,
};
