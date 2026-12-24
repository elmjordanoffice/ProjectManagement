/**
 * "Due" and "planned" (UX-04). "Due" is only ever the agreed date: the contract's deadline, or else
 * the date in the saved baseline. The plan's own date is "planned" while it is still to come; once it
 * has passed with the work undone it reads "was planned for", so no passed day is given as if it were
 * coming. When they fall on the same day only "Due" shows; with no agreed date only the planned one. A
 * planned date later than the due date is the part shown in red, because that gap is the point: the
 * plan is later than the promise. The key date's planned day is never said: when it lands is the
 * project's finish (src/plan/finish.ts).
 */
import type { Delivered } from '@almodeer/domain';
import { contractDateText, deliveredText, doneText, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTask } from './data';
import { day, durationToFinish } from './format';

/** One of a row's details; `late` marks the one that says what is wrong. */
export type DetailPart = string | { text: string; late: boolean } | null | false | undefined;

type Words = { due: string; planned: string; plannedOnly: string; wasPlanned: string; wasPlannedOnly: string };

/** The agreed date of a task in the plan, or null when nothing was agreed for it (`dueOf`). */
export function agreedDate(task: Pick<PlanTask, 'due' | 'dueSource'>): string | null {
  return task.dueSource === 'plan' ? null : task.due;
}

/** Both of the contract's dates for a task while it gives two and neither is settled; null when its due date stands. */
export function openContractDates(task: Pick<PlanTask, 'deadlines'>): { due: string; other: { date: string } } | null {
  const [first, second] = task.deadlines;
  return first && second ? { due: first.date, other: { date: second.date } } : null;
}

/** A task's dates on its row, card or table line, as the plan snapshot holds them. */
export const taskDates = (locale: Locale, m: Messages, snapshot: Pick<PlanSnapshot, 'today' | 'keyDate'>, task: PlanTask): DetailPart[] =>
  dueParts(locale, m.tasks, {
    due: agreedDate(task),
    other: openContractDates(task)?.other.date ?? null,
    planned: task.finish,
    today: snapshot.today,
    overdue: task.late,
    done: task.status === 'done',
    doneOn: task.doneOn,
    delivered: task.delivered,
    key: task.id === snapshot.keyDate?.taskId,
  });

/** What a row's dates are said from. */
export interface RowDates {
  /** The agreed date; null when nothing was agreed. */
  due: string | null;
  /** The contract's second date, while it gives two and neither is settled: the row then gives both. */
  other?: string | null;
  /** The plan's own finish. */
  planned: string;
  today: string;
  /** Marks the due date itself red, for work past it and not done. */
  overdue: boolean;
  done?: boolean;
  /** The day it was done, where the reader has it. */
  doneOn?: string | null;
  /** Delivered and waiting for its party (E168): said in place of the plan's own day, which no longer matters. */
  delivered?: Delivered | null;
  /** It carries the contract's finish date. */
  key?: boolean;
}

/** The parts of a "Due 18 Apr · planned 25 Apr" line. */
export function dueParts(locale: Locale, words: Words, d: RowDates): DetailPart[] {
  const dueText = !d.due
    ? null
    : d.other
      ? contractDateText(locale, { due: d.due, other: { date: d.other } }, { length: 'short', start: true })
      : interpolate(words.due, { date: day(locale, d.due, 'short') });
  const due: DetailPart[] = dueText ? [{ text: dueText, late: d.overdue }] : [];
  // What is done was planned for a day that no longer matters: its agreed date, or else the day it was done.
  if (d.done) return d.due ? due : d.doneOn ? [doneText(locale, d.doneOn, 'short')] : [];
  if (d.delivered) return [...due, deliveredText(locale, d.delivered, { length: 'short' })];
  if (d.key || d.due === d.planned) return due;
  const passed = d.planned < d.today;
  const template = d.due ? (passed ? words.wasPlanned : words.planned) : passed ? words.wasPlannedOnly : words.plannedOnly;
  return [...due, { text: interpolate(template, { date: day(locale, d.planned, 'short') }), late: d.due ? d.planned > d.due : d.overdue }];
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
