import type { Calendar } from './calendar';
import { assertDate } from './calendar';
import type { Progress, ScheduledTask } from './types';

type Span = Pick<ScheduledTask, 'start' | 'finish' | 'duration'>;

/**
 * The percent of the task planned to be done by the start of `date`. Work planned on that day
 * is not yet due, so a task starting today is planned at 0%.
 */
export function plannedPercentAt(task: Span, date: string, calendar: Calendar): number {
  assertDate(date);
  if (task.duration === 0) return date > task.finish ? 100 : 0;
  const elapsed = calendar.workdaysBetween(task.start, date);
  return (Math.min(task.duration, Math.max(0, elapsed)) / task.duration) * 100;
}

/**
 * Where a task stands at the status date: done at 100%; late once its finish has passed; behind
 * when the plan expected more than 10 points beyond what is done; not started when it is at 0%
 * and starts after the status date; otherwise on track.
 */
export function progressState(
  task: Span & Pick<ScheduledTask, 'percentComplete'>,
  statusDate: string,
  calendar: Calendar,
): Progress {
  if (task.percentComplete >= 100) return 'done';
  if (task.finish < statusDate) return 'late';
  if (plannedPercentAt(task, statusDate, calendar) - task.percentComplete > 10) return 'behind';
  if (task.percentComplete === 0 && task.start > statusDate) return 'not_started';
  return 'on_track';
}

/** Working days the schedule sits after its baseline; negative when it is ahead. */
export function variance(
  scheduled: { start: string; finish: string },
  baseline: { start: string; finish: string },
  calendar: Calendar,
): { startDays: number; finishDays: number } {
  return {
    startDays: calendar.workdaysBetween(baseline.start, scheduled.start),
    finishDays: calendar.workdaysBetween(baseline.finish, scheduled.finish),
  };
}
