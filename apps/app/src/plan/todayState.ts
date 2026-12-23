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
import type { PlanTask } from './data';
import { interpolate, type Messages } from '@almodeer/i18n';
import { PROGRESS_TONE } from '../ui/statusColours';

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

/** The wash a row for today takes: the today line's blue for work under way or starting today, amber for work that should have started or is due. */
export function todayWash(state: TodayState | null, c: { todayWash: string; notStartedWash: string }): string | null {
  if (state === null) return null;
  return state === 'underway' || state === 'startsToday' ? c.todayWash : c.notStartedWash;
}

/** The word a row says for its state. A late piece that also waits says both: it counts among the late, and its owner cannot start it. */
export function stateWord(m: Messages, task: Stated, today: string): string {
  const state = rowState(task, today);
  switch (state) {
    case 'waiting':
      return task.late ? interpolate(m.visuals.withWord, { text: m.plan.progress.late, word: m.plan.rowState.waiting }) : m.plan.rowState.waiting;
    case 'delivered':
    case 'pastPlannedDay':
    case 'shouldHaveStarted':
      return m.plan.rowState[state];
    case 'startsToday':
    case 'dueToday':
      return m.plan.todayState[state];
    default:
      return m.plan.progress[state];
  }
}

/** The colour beside that word: red for late work, amber for work behind, past its planned day or not started when it should have been, grey for work that waits, a milestone delivered among it. */
export function stateTone(task: Stated, today: string): (typeof PROGRESS_TONE)[keyof typeof PROGRESS_TONE] {
  const state = rowState(task, today);
  if (task.late && state !== 'done') return PROGRESS_TONE.late;
  if (state === 'waiting' || state === 'delivered' || state === 'startsToday' || state === 'dueToday') return PROGRESS_TONE.not_started;
  return state === 'pastPlannedDay' || state === 'shouldHaveStarted' ? PROGRESS_TONE.behind : PROGRESS_TONE[state];
}
