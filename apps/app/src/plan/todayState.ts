/**
 * What a task in the Schedule is doing today, the project's own day that the today line marks
 * (docs/plan-and-tasks.md, "Today in the Schedule"): work under way today, work that should have
 * started and has not, and a milestone due today. Each is drawn as a light wash across its row, on
 * the grid, the timeline and the phone outline, and said in words in the row too, so the colour is
 * never the only sign. Phases and work already done carry none. Work whose finish has passed keeps
 * its Late treatment alone, so no row carries two signals for the same day.
 */
import { behindOwnWork } from '../tasks/groups';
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

/** The word a phone outline row says beside its dates, by what it is doing today and how it is going. */
export type OutlineWord = { kind: 'today'; state: TodayState } | { kind: 'waiting' } | { kind: 'progress'; progress: PlanTask['progress'] };

/**
 * "Not started yet" or "Due today" for those rows of today; "Waiting" for work held up by unfinished
 * work before it (UX-13); "Under way today" for such work once it has started, since started work is
 * not waiting and its delay is not its owners'; otherwise its progress. Under way work that is not held
 * up says its progress, and its wash and its name say it is under way.
 */
export function outlineWord(task: Dated & Pick<PlanTask, 'waitingOn'>, today: string): OutlineWord {
  const now = todayState(task, today);
  if (now === 'notStarted' || now === 'dueToday') return { kind: 'today', state: now };
  if (task.progress === 'behind' && !behindOwnWork(task)) return now === 'underway' ? { kind: 'today', state: 'underway' } : { kind: 'waiting' };
  return { kind: 'progress', progress: task.progress };
}
