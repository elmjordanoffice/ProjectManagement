/** Sorting someone's tasks by when they are due, the ones they can start first. */
import type { PlanTask } from '../plan/data';
import { dayNumber } from '../plan/scale';

export type DueGroup = 'late' | 'pastPlannedDay' | 'today' | 'thisWeek' | 'nextWeek' | 'later' | 'waiting' | 'done';

export const DUE_ORDER: DueGroup[] = ['late', 'pastPlannedDay', 'today', 'thisWeek', 'nextWeek', 'later', 'waiting', 'done'];

/** How many finished tasks "Done recently" keeps. */
export const RECENT_DONE = 8;

type Groupable = Pick<PlanTask, 'id' | 'finish' | 'start' | 'status' | 'late' | 'waiting' | 'ready' | 'row'> & Partial<Pick<PlanTask, 'delivered'>>;

/**
 * Which group a task sits in on its owner's own list. Late is past its due date (`isLate` in
 * packages/domain/src/trouble.ts); work past only the day the plan had for it says so. Work whose day has
 * passed but that cannot start yet is under Waiting: its owner is told that it waits, never that it is late.
 * So is a milestone delivered and waiting for its party (E168).
 */
export function dueGroup(task: Groupable, today: string, weekStart: number): DueGroup {
  if (task.status === 'done') return 'done';
  if (task.delivered) return 'waiting';
  const finish = dayNumber(task.finish);
  const now = dayNumber(today);
  if (task.waiting && (task.late || finish < now)) return 'waiting';
  if (task.late) return 'late';
  if (finish < now) return 'pastPlannedDay';
  if (finish === now) return 'today';
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const thisWeekEnd = now + ((weekStart - weekday + 7) % 7 || 7);
  if (finish < thisWeekEnd) return 'thisWeek';
  if (finish < thisWeekEnd + 7) return 'nextWeek';
  return 'later';
}

/**
 * The groups in order, each with what can start now first, then by finish date and row. Done
 * keeps only the most recent few.
 */
export function groupByDue<T extends Groupable>(tasks: T[], today: string, weekStart: number): { group: DueGroup; tasks: T[] }[] {
  const buckets = new Map<DueGroup, T[]>(DUE_ORDER.map((g) => [g, []]));
  for (const task of tasks) buckets.get(dueGroup(task, today, weekStart))!.push(task);
  return DUE_ORDER.map((group) => {
    const list = buckets.get(group)!;
    if (group === 'done') return { group, tasks: [...list].sort((a, b) => b.finish.localeCompare(a.finish) || a.row - b.row).slice(0, RECENT_DONE) };
    return { group, tasks: [...list].sort((a, b) => Number(b.ready) - Number(a.ready) || a.finish.localeCompare(b.finish) || a.row - b.row) };
  }).filter((g) => g.tasks.length > 0);
}

/** The tasks assigned to the person, without the phases that group them. */
export function myTasks<T extends Pick<PlanTask, 'summary' | 'assignees'>>(plan: { tasks: readonly T[]; myPersonId: string | null }): T[] {
  return plan.tasks.filter((x) => !x.summary && !!plan.myPersonId && x.assignees.some((a) => a.personId === plan.myPersonId));
}

/**
 * What the Tasks page's header counts: on My tasks, the person's own tasks and those of them under Late,
 * so work of theirs that waits is not told them as late; on every other view, the whole plan's.
 */
export function headerCounts(
  plan: { tasks: readonly Pick<PlanTask, 'summary' | 'assignees' | 'late' | 'waiting'>[]; myPersonId: string | null; counts: { tasks: number; late: number } },
  view: 'mine' | 'board' | 'list' | 'workload',
): { count: number; late: number } {
  if (view !== 'mine') return { count: plan.counts.tasks, late: plan.counts.late };
  const own = myTasks(plan);
  return { count: own.length, late: own.filter((x) => x.late && !x.waiting).length };
}
