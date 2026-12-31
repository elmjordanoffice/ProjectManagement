/** What dragging a bar asks of the plan, in days and in links. Apart from the screen, so that it can be tested. */
import type { GanttReading } from '@almodeer/charts';
import { constraintForMove, type Calendar } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTask, Preview } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { shownDays } from './work';

/** A bar that is on its way to other days: by its start, or by its length. */
export interface Shifted {
  id: string;
  kind: 'start' | 'length';
  days: number;
  /** It is moved with the keyboard, a day at a time, and is in no hand. */
  keys?: true;
}
/** A bar taken by its middle moves its start; by its end it changes its length, and off its own row it makes a link. One whose days come from something else is `fixed`. */
export type Pull = Shifted | { id: string; kind: 'link'; to: string | null } | { id: string; kind: 'fixed' };

/** Whether a row's days are its own to change: a phase has its pieces' days, and work in a sprint has the sprint's. What was delivered stands on the day it was. */
export const canPull = (task: Pick<PlanTask, 'summary' | 'sprintDated' | 'inSprints' | 'status'> & Partial<Pick<PlanTask, 'delivered'>>): boolean => !task.summary && !task.sprintDated && !task.inSprints && task.status !== 'done' && !task.delivered;

/** What gives a row its days where they aren't its own. */
export const fixedBy = (task: Pick<PlanTask, 'summary' | 'sprintDated' | 'inSprints'>): 'phase' | 'sprint' | null => (task.sprintDated || task.inSprints ? 'sprint' : task.summary ? 'phase' : null);

/** From today, work that has begun ends on another day and can't begin on one: its bar is moved by its end, wherever it is taken. */
export const byItsEnd = (task: Pick<PlanTask, 'percentComplete' | 'actualStartOn' | 'milestone'>, reading: GanttReading): boolean => reading === 'today' && !task.milestone && (task.percentComplete > 0 || !!task.actualStartOn);

/** What a pull is made on: the plan with its today, and by which days its bars are drawn. */
export interface PulledOn {
  snapshot: Pick<PlanSnapshot, 'tasks' | 'today'>;
  calendar: Calendar;
  reading: GanttReading;
}

/** The working days from one day to another, both of them counted. */
const spanOf = (calendar: Calendar, from: string, to: string) => calendar.workdaysBetween(from, isoOf(dayNumber(to) + 1));

/**
 * The change a drag would save: null while it stands on the day it began on. It is counted from the days that are seen, by
 * the plan or from today. A day off is moved on to the day work starts.
 */
export function changeOf({ snapshot, calendar, reading }: PulledOn, pull: Pull): Preview | null {
  if (pull.kind === 'link' || pull.kind === 'fixed' || pull.days === 0) return null;
  const task = snapshot.tasks.find((x) => x.id === pull.id);
  if (!task || !canPull(task)) return null;
  const [from, to] = shownDays(task, reading, snapshot.today, calendar);
  if (pull.kind === 'start') {
    const start = startOn(task, isoOf(dayNumber(from) + pull.days), calendar);
    return start === from ? null : { taskId: task.id, start };
  }
  if (task.milestone) return null;
  /** What is left of it goes on from today, so it is as long as leaves enough for the days up to there, and no longer than the plan has from its start. It can't end before today. */
  const leftUntil = (day: string) => {
    const end = day < snapshot.today ? snapshot.today : day;
    return Math.min(spanOf(calendar, task.start, end), Math.floor((Math.max(1, spanOf(calendar, snapshot.today, end)) * 100) / (100 - task.percentComplete)));
  };
  const finish = isoOf(dayNumber(to) + pull.days);
  const duration = Math.max(1, byItsEnd(task, reading) ? leftUntil(finish) : spanOf(calendar, from, finish));
  return duration === task.duration ? null : { taskId: task.id, duration };
}

/** The pull to the next working day, or the one before it, from where a bar has been brought with the keyboard. Null where it can't go. */
export function stepped(on: PulledOn, id: string, kind: Shifted['kind'], from: number, by: 1 | -1): Shifted | null {
  const at = (days: number) => JSON.stringify(changeOf(on, { id, kind, days }));
  const here = at(from);
  // Holidays in a row are passed over in one step.
  for (let days = from + by; Math.abs(days - from) <= 60; days += by) if (at(days) !== here) return { id, kind, days };
  return null;
}

/** The day a task would really start if it were moved to `on`. */
export function startOn(task: Pick<PlanTask, 'mode' | 'milestone'>, on: string, calendar: Calendar): string {
  if (task.mode === 'manual') return calendar.isWorkday(on) ? on : calendar.nextWorkday(on);
  return constraintForMove(task.milestone, on, calendar).date ?? on;
}
