import type { PlanTask } from '../plan/data';

/**
 * The word beside a task in a list: "Waiting" while it cannot start yet (`isWaiting` in
 * packages/domain/src/trouble.ts), "Ready" when everything before it is done, and nothing for a finished
 * task, or for one already started with something before it still open. A late task shows no "Ready": its red "Late" or due date
 * says what matters, and "Ready" beside it would read as good news (UX-46).
 */
export function readyWord(task: Pick<PlanTask, 'status' | 'ready' | 'waiting' | 'late'>): 'ready' | 'waiting' | null {
  if (task.status === 'done') return null;
  if (task.waiting) return 'waiting';
  return task.late || !task.ready ? null : 'ready';
}
