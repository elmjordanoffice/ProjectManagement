/**
 * "Due" and "planned" (UX-04). "Due" is only ever the agreed date: the contract's deadline, or else
 * the date in the saved baseline. The plan's own date is "planned". When they fall on the same day
 * only "Due" shows; with no agreed date only "Planned". A planned date later than the due date is
 * the part shown in red, because that gap is the point: the plan is later than the promise.
 */
import { interpolate, type Locale } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import type { DetailPart } from '../commitments/DetailLine';
import { day, durationToFinish } from './format';

type Words = { due: string; planned: string; plannedOnly: string };

/** The agreed date of a task in the plan, or null when nothing was agreed for it. */
export function agreedDate(task: { deadline: string | null; baseline: { finish: string } | null }): string | null {
  return task.deadline ?? task.baseline?.finish ?? null;
}

/**
 * The parts of a "Due 18 Apr · planned 25 Apr" line. `overdue` marks the due date itself red, for
 * work past it and not done.
 */
export function dueParts(locale: Locale, words: Words, due: string | null, planned: string, overdue: boolean): DetailPart[] {
  const plannedText = (template: string) => interpolate(template, { date: day(locale, planned, 'short') });
  if (!due) return [{ text: plannedText(words.plannedOnly), late: overdue }];
  const dueText = { text: interpolate(words.due, { date: day(locale, due, 'short') }), late: overdue };
  if (due === planned) return [dueText];
  return [dueText, { text: plannedText(words.planned), late: planned > due }];
}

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
