/**
 * What a row of the plan says of itself: one state for every page that shows a task (the Schedule's
 * grid, timeline and phone outline, All tasks, the task's own sheet), read from the shared rules the
 * snapshot carries (`troubleOf` in packages/domain/src/trouble.ts), so a word on a row never disagrees
 * with a count above it.
 *
 * Waiting is read first: work that cannot start because something before it is unfinished is told as
 * waiting, and nobody is told they should have started it; before it, a milestone delivered and waiting for
 * its party (E168), which asks nothing more of anyone here. Then late, by the due date; then work past
 * only its planned day; then what today asks of it. The schedule engine's own reading of progress is
 * used only for work on none of these.
 *
 * Today, the project's own day that the today line marks (docs/plan-and-tasks.md, "Today in the
 * Schedule"), is also a light wash across the row, said in words too, so the colour is never the only
 * sign. Phases, work already done, late work and work that waits carry none.
 */
import type { GanttReading } from '@almodeer/charts';
import type { PlanTask } from './data';

export type TodayState = 'underway' | 'startsToday' | 'shouldHaveStarted' | 'dueToday';

export type RowState = 'done' | 'delivered' | 'waiting' | 'late' | 'pastPlannedDay' | 'behind' | 'on_track' | 'not_started' | Exclude<TodayState, 'underway'>;

type Stated = Pick<PlanTask, 'start' | 'finish' | 'status' | 'percentComplete' | 'summary' | 'milestone' | 'progress' | 'late' | 'waiting' | 'behind'> & Partial<Pick<PlanTask, 'delivered'>>;

export function rowState(task: Stated, today: string): RowState {
  if (task.status === 'done' || task.progress === 'done') return 'done';
  if (task.delivered) return 'delivered';
  if (task.waiting) return 'waiting';
  if (task.late) return 'late';
  if (task.finish < today) return 'pastPlannedDay';
  if (task.summary) return task.behind ? 'behind' : task.progress === 'not_started' ? 'not_started' : 'on_track';
  if (task.milestone && task.finish === today) return 'dueToday';
  if (!task.milestone && task.percentComplete === 0 && task.status !== 'in_progress' && task.start <= today) return task.start < today ? 'shouldHaveStarted' : 'startsToday';
  if (task.behind) return 'behind';
  return task.progress === 'not_started' ? 'not_started' : 'on_track';
}

export function todayState(task: Stated, today: string): TodayState | null {
  const state = rowState(task, today);
  if (state === 'shouldHaveStarted' || state === 'startsToday' || state === 'dueToday') return state;
  if (task.summary || task.milestone || (state !== 'behind' && state !== 'on_track')) return null;
  return task.start <= today && task.finish >= today ? 'underway' : null;
}

/** What a row is to today: work that is on now, or something that should have come by now. */
export type Wash = 'now' | 'due';

/**
 * The light wash a row takes across its name and its days (docs/plan-and-tasks.md, "today in the Schedule"): what is under
 * way or starts today, and what should have started or is due today. Late work, work that waits and a phase have none.
 */
export function washOf(task: Stated, today: string): Wash | null {
  const state = todayState(task, today);
  return state === null ? null : state === 'underway' || state === 'startsToday' ? 'now' : 'due';
}

/** The same on a drawing of the days. From today, everything unfinished starts today and no row says that it should have: only what is under way has its wash. */
export const washOver = (task: Stated, today: string, reading: GanttReading): Wash | null =>
  reading === 'today' && todayState(task, today) !== 'underway' ? null : washOf(task, today);
