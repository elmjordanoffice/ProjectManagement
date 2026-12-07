/** Sorting someone's tasks by when they are due, the ones they can start first. */
import type { PlanTask } from '../plan/data';
import { dayNumber } from '../plan/scale';

export type DueGroup = 'late' | 'today' | 'thisWeek' | 'nextWeek' | 'later' | 'done';

export const DUE_ORDER: DueGroup[] = ['late', 'today', 'thisWeek', 'nextWeek', 'later', 'done'];

/** How many finished tasks "Done recently" keeps. */
export const RECENT_DONE = 8;

type Groupable = Pick<PlanTask, 'id' | 'finish' | 'start' | 'status' | 'progress' | 'ready' | 'row'>;

type Progressing = Pick<PlanTask, 'progress' | 'waitingOn'>;

/**
 * Behind on its own work. A task behind only because what it waits for is unfinished is waiting, not
 * behind: the delay is not its owners' (UX-13), so it carries no amber mark and the plan's count of
 * tasks behind leaves it out.
 */
export function behindOwnWork(task: Progressing): boolean {
  return task.progress === 'behind' && task.waitingOn.length === 0;
}

/** What the "Late" filter keeps: late tasks, and tasks behind on their own work. Waiting tasks have their own filter. */
export function lateOrBehind(task: Progressing): boolean {
  return task.progress === 'late' || behindOwnWork(task);
}

export function dueGroup(task: Groupable, today: string, weekStart: number): DueGroup {
  if (task.status === 'done') return 'done';
  const finish = dayNumber(task.finish);
  const now = dayNumber(today);
  if (task.progress === 'late' || finish < now) return 'late';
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
