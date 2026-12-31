/** The days of a piece of work: its start or its length, moved by the hand or with the keyboard on the Schedule. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { PlanSnapshot, PlanTask } from '../../../plan/data';
import { calendarOf, fromToday, previewSchedule, type Preview } from '../../../plan/engine';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Kind } from '../types';

export interface DatesInput {
  taskId: string;
  start?: string;
  duration?: number;
  /** What the task keeps to, where the change puts it back as it was. */
  constraint?: PlanTask['constraint'];
}

const lastOf = (days: readonly (string | null)[]): string | null => days.reduce((last, day) => (day && (!last || day > last) ? day : last), null);

/**
 * The plan with these days in it, worked out by the server's own engine, as it is planned and if the rest goes to plan. What
 * else moves is `proposed` until the server has worked it out too. What a row or the page says that follows from the new days
 * (late, at risk, the counts) is the server's.
 */
export function withDates(plan: PlanSnapshot, input: Preview): PlanSnapshot {
  const calendar = calendarOf(plan);
  const at = new Map(previewSchedule(plan, calendar, input)?.tasks.map((task) => [task.id, task]));
  const [was, now] = [null, input].map((change) => new Map(plan.tasks.some((task) => task.expected) ? fromToday(plan, calendar, change).tasks.map((task) => [task.id, task.finish]) : []));
  const expectedOf = ({ id, expected }: PlanTask) => (expected && now!.get(id) !== was!.get(id) ? now!.get(id)! : expected);
  const tasks = plan.tasks.map((task) => {
    const { start, finish, duration } = at.get(task.id) ?? task;
    const expected = expectedOf(task);
    if (task.id !== input.taskId) return start === task.start && finish === task.finish && expected === task.expected ? task : { ...task, start, finish, duration, expected, proposed: true };
    const manual = task.mode === 'manual';
    const kept = input.constraint ?? (input.start && !manual ? { type: 'SNET' as const, date: input.start } : task.constraint);
    return { ...task, start, finish, expected, duration: input.duration ?? task.duration, manualStart: manual ? (input.start ?? task.manualStart) : task.manualStart, constraint: kept };
  });
  const { keyDate: key, planEnd } = plan;
  const live = key && tasks.find((task) => task.id === key.taskId);
  // A milestone that no work leads to ends nothing, as the server reads it.
  const ends = tasks.filter((task) => !task.summary && !task.unlinked);
  return {
    ...plan,
    tasks,
    ...(key && live ? { keyDate: { ...key, planned: live.finish, expected: live.expected } } : {}),
    ...(planEnd ? { planEnd: { ...planEnd, finish: lastOf((ends.length ? ends : tasks).map((task) => task.finish))!, expected: planEnd.expected && lastOf(ends.map((task) => task.expected)) } } : {}),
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
