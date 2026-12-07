import type { PlanTask } from '../plan/data';

/**
 * The word beside a task in a list: "Ready" when everything it waits for is done, "Waiting" when it
 * is not, and nothing for a finished task. A late task shows no "Ready": its red "Late" or due date
 * says what matters, and "Ready" beside it would read as good news (UX-46).
 */
export function readyWord(task: Pick<PlanTask, 'status' | 'ready' | 'progress'>): 'ready' | 'waiting' | null {
  if (task.status === 'done') return null;
  if (!task.ready) return 'waiting';
  return task.progress === 'late' ? null : 'ready';
}
