/** What a piece of work says of itself in a line, wherever Tasks lists it, and the days it is due. Apart from React, so that it can be tested. */
import type { SayPart, TasksWords } from '@almodeer/i18n';
import { dueFrom } from '../plan/due';
import { rowState } from '../plan/todayState';
import { endedOn, endsLate, lateParts, pastDates } from '../schedule/work';
import { canStart, type Row } from './board';

const ink = (words: string): SayPart => ({ words, tone: 'ink' });
const quiet = (words: string): SayPart => ({ words, tone: 'mute' });
const bad = (words: string): SayPart => ({ words, tone: 'lateInk', weight: '600' });

const datesOf = (task: Row['task']): string[] => (task.deadlines.length ? task.deadlines.map((d) => d.date) : task.due ? [task.due] : []);

/** The day it must be done by, or both while the contract holds two; `whole` where a sentence has room for a day off with its working day. Null where the project holds none. */
export const dueOf = ({ task }: Pick<Row, 'task'>, w: TasksWords, whole = false): string | null => {
  const due = dueFrom(datesOf(task), task.off);
  return due && w.schedule.dueDays(due, whole);
};

/** How far past that it lands if the rest goes to plan. Null where it doesn't. */
export const landsLate = ({ task }: Pick<Row, 'task'>, w: TasksWords): string | null => (task.expected ? pastDates(task.expected, datesOf(task), w.schedule, task.milestone) : null);

/** The plan's own day for its end where that is after the day it is due, with how many days after. */
export const plannedLate = (row: Pick<Row, 'task' | 'now'>, w: TasksWords): SayPart[] | null => {
  const past = endsLate(row, 'plan', w.schedule);
  return past === null ? null : [quiet(`${w.fill(w.list.planned, { date: w.day(row.task.finish) })}${w.comma}`), bad(past)];
};

/**
 * How it stands, then its day. `behind` is the piece the list it stands in is behind, which its title says already, so a
 * row that waits for that alone doesn't say it again.
 */
export function lineOf(row: Row, today: string, w: TasksWords, { behind = null, share = false }: { behind?: string | null; share?: boolean } = {}): SayPart[] {
  const { task } = row;
  const s = w.schedule;
  const waits = row.waits.length === 1 && row.waits[0] === behind ? [] : row.waits;
  if (task.status === 'done') {
    const on = endedOn(task);
    return [quiet(on ? w.fill(s.state.doneOn, { date: w.day(on) }) : s.state.done)];
  }
  if (task.delivered) return [ink(s.delivered(task.delivered, row.party))];
  const done = share && task.percentComplete > 0 ? [quiet(`${w.comma}${s.share(task.percentComplete, true)}`)] : [];
  if (task.late) return [...lateParts({ task, waits }, today, w.schedule), ...done];
  const due = dueOf(row, w, true);
  const planned = plannedLate(row, w);
  const after = planned ? [quiet(w.comma), ...planned] : [];
  const andDue = due ? [quiet(`${w.comma}${w.fill(w.list.due, { date: due })}`), ...after] : [];
  const how = rowState(task, today);
  if (how === 'shouldHaveStarted') return [ink(w.fill(s.shouldHave, { date: w.day(task.start) })), ...andDue];
  if (how === 'pastPlannedDay') return [ink(w.fill(s.pastPlanned, { date: w.day(task.finish) })), ...andDue];
  const day = quiet(due ? w.fill(w.list.dueStart, { date: due }) : w.fill(w.list.plannedStart, { date: w.day(task.finish) }));
  return [day, ...after, ...(canStart(task, today) ? [ink(w.list.canStart)] : []), ...done];
}
