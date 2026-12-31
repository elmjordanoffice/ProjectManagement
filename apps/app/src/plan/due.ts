import type { Calendar } from '@almodeer/schedule';
import type { Due } from '../kit/hand';
import type { PlanTask } from './data';
import { durationToFinish } from './format';

/** The day a piece of work is due, or the two the contract holds, as the words and the drawings take them; with the contract's own day where that is a day off. */
export const dueFrom = ([on, or]: readonly string[], off?: Due['off']): Due | null => (on === undefined ? null : { on, or: or ?? null, ...(off ? { off } : {}) });

/** The contract's own for a piece of work. */
export const contractDue = ({ deadlines, off }: Pick<PlanTask, 'deadlines' | 'off'>): Due | null => dueFrom(deadlines.map(({ date }) => date), off);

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
