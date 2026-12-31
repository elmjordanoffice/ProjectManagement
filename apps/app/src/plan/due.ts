import type { Calendar } from '@almodeer/schedule';
import { durationToFinish } from './format';

/**
 * The change that makes the plan finish a task on the day its owner now expects (UX-14), used only
 * when the project manager chooses to. A milestone moves to that day; work not yet started keeps
 * its length and starts so it ends then; work under way keeps its start and runs until then. Null
 * when the day is before the work's own start, which no change of length can reach.
 */
export function landingPatch(
  calendar: Pick<Calendar, 'isWorkday' | 'previousWorkday' | 'addWorkdays' | 'workdaysBetween'>,
  task: { milestone: boolean; percentComplete: number; start: string; duration: number },
  expected: string,
): { start: string } | { duration: number } | null {
  if (task.milestone || task.duration === 0) return { start: expected };
  const lastDay = calendar.isWorkday(expected) ? expected : calendar.previousWorkday(expected);
  if (task.percentComplete === 0) return { start: calendar.addWorkdays(lastDay, -(task.duration - 1)) };
  const duration = durationToFinish(calendar, task.start, lastDay);
  return duration === null ? null : { duration };
}
