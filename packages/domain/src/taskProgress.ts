import type { WorkStatus } from './trouble';

/**
 * Keeps a task's status and its percent in step, as the database does when either is saved (app.update_task_progress): done
 * is 100, not started is 0, 100 is done, 0 is not started, and work under way given no percent stays within 1 to 99. Work that
 * was done and is taken up again has the share it had `before`. The app draws a press by it before the server has answered;
 * packages/db/test/progress.test.ts holds the two together.
 */
export function inStep(percentNow: number, set: { status?: WorkStatus; percent?: number }, before = 0): { status: WorkStatus; percent: number } {
  const percent = set.percent ?? (set.status === 'done' ? 100 : set.status === 'not_started' ? 0 : Math.max(1, percentNow === 100 ? before : percentNow));
  const status = set.status ?? (percent === 100 ? 'done' : percent === 0 ? 'not_started' : 'in_progress');
  if (status === 'done' || (status === 'in_progress' && percent === 100)) return { status: 'done', percent: 100 };
  return { status, percent: status === 'not_started' ? 0 : percent };
}
