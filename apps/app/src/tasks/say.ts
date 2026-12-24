/** What a piece of work says of itself in a line, wherever Tasks lists it, and the days it is due. Apart from React, so that it can be tested. */
import type { SayPart, TasksWords } from '@almodeer/i18n';
import { rowState } from '../plan/todayState';
import { endedOn, lateParts } from '../schedule/work';
import { canStart, type Row } from './board';

const ink = (words: string): SayPart => ({ words, tone: 'ink' });
const quiet = (words: string): SayPart => ({ words, tone: 'mute' });

/** The day it must be done by, or both while the contract holds two. Null where the project holds none. */
export const dueOf = ({ task }: Pick<Row, 'task'>, w: TasksWords): string | null => (task.deadlines.length ? w.schedule.dueDays(task.deadlines.map((d) => d.date)) : task.due ? w.day(task.due) : null);

/** The plan's own day for its end, where that is after the day it is due. */
export const plannedAfter = ({ task }: Pick<Row, 'task'>): string | null => (task.status !== 'done' && !task.delivered && !!task.due && task.finish > task.due ? task.finish : null);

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
  const done = share && task.percentComplete > 0 ? [quiet(`${w.comma}${s.share(task.percentComplete)}`)] : [];
  if (task.late) return [...lateParts({ task, waits }, today, w.schedule), ...done];
  const due = dueOf(row, w);
  const after = plannedAfter(row);
  const andDue = due ? [quiet(`${w.comma}${w.fill(w.list.due, { date: due })}`)] : [];
  const how = rowState(task, today);
  if (how === 'shouldHaveStarted') return [ink(w.fill(s.shouldHave, { date: w.day(task.start) })), ...andDue];
  if (how === 'pastPlannedDay') return [ink(w.fill(s.pastPlanned, { date: w.day(task.finish) })), ...andDue];
  const day = quiet(due ? w.fill(w.list.dueStart, { date: due }) : w.fill(w.list.plannedStart, { date: w.day(task.finish) }));
  return [day, ...(after ? [quiet(`${w.comma}${w.fill(w.list.planned, { date: w.day(after) })}`)] : []), ...(canStart(task, today) ? [ink(w.list.canStart)] : []), ...done];
}
