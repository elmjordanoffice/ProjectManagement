/**
 * What a task in the Schedule is doing today, the project's own day that the today line marks
 * (docs/plan-and-tasks.md, "Today in the Schedule"): work under way today, work that should have
 * started and has not, and a milestone due today. Each is drawn as a light wash across its row, on
 * the grid, the timeline and the phone outline, and said in words in the row too, so the colour is
 * never the only sign. Phases and work already done carry none. Work whose finish has passed keeps
 * its Late treatment alone, so no row carries two signals for the same day.
 */
import type { PlanTask } from './data';

export type TodayState = 'underway' | 'notStarted' | 'dueToday';

type Dated = Pick<PlanTask, 'start' | 'finish' | 'status' | 'percentComplete' | 'summary' | 'milestone' | 'progress'>;

export function todayState(task: Dated, today: string): TodayState | null {
  if (task.summary || task.status === 'done' || task.progress === 'done' || task.progress === 'late') return null;
  if (task.milestone) return task.finish === today ? 'dueToday' : null;
  if (task.start > today || task.finish < today) return null;
  return task.percentComplete > 0 || task.status === 'in_progress' ? 'underway' : 'notStarted';
}

/** The wash a row for today takes: the today line's blue for work under way, amber for work that should have started or is due. */
export function todayWash(state: TodayState | null, c: { todayWash: string; notStartedWash: string }): string | null {
  if (state === null) return null;
  return state === 'underway' ? c.todayWash : c.notStartedWash;
}
