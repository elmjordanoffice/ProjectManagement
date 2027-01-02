/** The table's cells: what each holds while it is changed, and the change that comes of it. Apart from the screen, so that it can be tested. */
import type { Locale } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { day, durationToFinish, parseDay, parseDuration, parsePercent } from '../plan/format';
import { recordedProgress } from '../plan/recorded';

export type Cell = 'name' | 'start' | 'finish' | 'done' | 'length' | 'after';

/** In the order the keyboard goes through them. */
export const CELLS: readonly Cell[] = ['name', 'start', 'finish', 'done', 'length', 'after'];

type Plan = Pick<PlanSnapshot, 'canEdit' | 'myPersonId' | 'keyDate' | 'agile'>;

/** Whether a milestone can be given a length, which makes it a task. Go-live, what a release delivers and what its party already has stay milestones. */
export const canBeTask = (task: PlanTask, plan: Pick<Plan, 'keyDate' | 'agile'>): boolean => task.id !== plan.keyDate?.taskId && !task.delivered && !plan.agile?.releases.some((r) => r.milestoneId === task.id);

/** Who may change a cell, and where there is something of its own to change. A row in a sprint has its sprint's days, and a phase its pieces'. */
export function canChange(task: PlanTask, cell: Cell, plan: Plan): boolean {
  if (cell === 'done') return !task.summary && !task.milestone && (plan.canEdit || task.assignees.some((a) => a.personId === plan.myPersonId));
  if (!plan.canEdit) return false;
  if (cell === 'name') return true;
  if (task.summary) return false;
  if ((task.sprintDated || task.inSprints) && cell !== 'after') return false;
  return !task.milestone || (cell !== 'finish' && (cell !== 'length' || canBeTask(task, plan)));
}

export function textOf(task: PlanTask, cell: Cell, locale: Locale): string {
  switch (cell) {
    case 'name':
      return task.name;
    case 'start':
      return day(locale, task.start);
    case 'finish':
      return day(locale, task.finish);
    case 'done':
      return String(recordedProgress(task).percent);
    case 'length':
      return String(task.duration);
    case 'after':
      return task.predecessors;
  }
}

export type CellChange = { name: string } | { dates: { start: string } | { duration: number } } | { percent: number } | { after: string } | { bad: 'badDate' | 'badNumber' | 'badPercent' };

/**
 * What saving a cell asks for, or null where nothing changed. `was` is the task the change is saved over: as it is now
 * while the cell's own value is what it was when the change began, so that a teammate's other change is kept, or as it
 * was then, which the server refuses.
 */
export function changeOfCell(was: PlanTask, now: PlanTask, cell: Cell, text: string, calendar: Calendar): CellChange | null {
  const value = text.trim();
  switch (cell) {
    case 'name':
      return value && value !== was.name ? { name: value } : null;
    case 'start': {
      const start = parseDay(value);
      if (!start) return { bad: 'badDate' };
      return start === was.start ? null : { dates: { start } };
    }
    case 'finish': {
      const finish = parseDay(value);
      const duration = finish ? durationToFinish(calendar, now.start, finish) : null;
      if (duration === null) return { bad: 'badDate' };
      return duration === was.duration ? null : { dates: { duration } };
    }
    case 'length': {
      const duration = parseDuration(value);
      if (duration === null) return { bad: 'badNumber' };
      return duration === was.duration ? null : { dates: { duration } };
    }
    case 'done': {
      const percent = parsePercent(value);
      if (percent === null) return { bad: 'badPercent' };
      return percent === recordedProgress(was).percent ? null : { percent };
    }
    case 'after':
      return { after: value };
  }
}

/** The task a change to a cell is saved over (see `changeOfCell`), and whether anything was typed at all. */
export function savedOver(began: PlanTask, now: PlanTask, cell: Cell, text: string, locale: Locale): PlanTask | null {
  if (text.trim() === textOf(began, cell, locale).trim()) return null;
  return textOf(now, cell, locale) === textOf(began, cell, locale) ? now : began;
}

/** The next cell that can be changed, along the row and on to the next one, or back. */
export function nextCell(rows: readonly PlanTask[], at: { id: string; cell: Cell }, back: boolean, plan: Plan): { id: string; cell: Cell } | null {
  const all = rows.flatMap((task) => CELLS.filter((cell) => canChange(task, cell, plan)).map((cell) => ({ id: task.id, cell })));
  const i = all.findIndex((x) => x.id === at.id && x.cell === at.cell);
  return i < 0 ? null : (all[i + (back ? -1 : 1)] ?? null);
}

/** The widths of a table's columns: what each needs, and the room that is left shared by those that grow. Where they need more than there is, the ones that fit whole take that room, so the edge falls between two of them. The first `pins` stay while the rest slide: where only they fit, none grows, or the rest could never be seen. */
export function widthsOf(least: readonly number[], grows: readonly boolean[], room: number, edge: number, pins: number): { widths: number[]; wide: boolean; fit: number } {
  const all = least.reduce((sum, w) => sum + w, 0);
  const wide = all > room;
  let fit = least.length;
  if (wide) {
    let x = 0;
    fit = Math.max(1, least.findIndex((w) => (x += w) > room - edge));
    if (fit <= pins) return { wide, fit: 0, widths: [...least] };
  }
  const spare = Math.max(0, (wide ? room - edge : room) - least.slice(0, fit).reduce((sum, w) => sum + w, 0));
  const growing = grows.filter((g, i) => g && i < fit).length;
  return { wide, fit, widths: least.map((w, i) => w + (wide && i === fit ? edge : 0) + (grows[i] && i < fit && growing ? spare / growing : 0)) };
}
