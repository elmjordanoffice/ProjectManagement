/** Each person's weeks: who has more than they have days for, who is within the line and who has no work, and what could give. Apart from React, so that it can be tested. */
import { overRuns, worstRun, type LoadRun, type LoadWeek } from '@almodeer/charts';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { PlanTask } from '../plan/data';

export type Workload = AppRouterOutputs['tasks']['workload'];
export type LoadPerson = Workload['people'][number];

/** How many weeks a window has room for, eight at least and never more than the server gives at once. */
const WEEKS = { least: 8, most: 26, apart: 74 };
export const weeksIn = (width: number, scale: number): number => Math.max(WEEKS.least, Math.min(WEEKS.most, Math.floor(width / (WEEKS.apart * scale))));

export const weeksOf = (person: Pick<LoadPerson, 'cells'>): LoadWeek[] => person.cells.map((cell) => ({ days: cell.assignedDays, line: cell.capacityDays }));

export interface Load {
  person: LoadPerson;
  weeks: LoadWeek[];
  worst: LoadRun | null;
}

/** Those with work in these weeks, in the plan's order, and those with none. */
export function loadsOf(people: readonly LoadPerson[]): { busy: Load[]; idle: LoadPerson[] } {
  const loads = people.map((person) => ({ person, weeks: weeksOf(person), worst: worstRun(weeksOf(person)) }));
  return { busy: loads.filter((load) => load.weeks.some((week) => week.days > 0)), idle: loads.filter((load) => load.weeks.every((week) => week.days === 0)).map((load) => load.person) };
}

type Counted = Pick<PlanTask, 'id' | 'name' | 'summary' | 'milestone' | 'status' | 'left' | 'assignees' | 'row'> & Partial<Pick<PlanTask, 'delivered'>>;

/** Work of theirs that has no days ahead of it, so no week counts it: late, and still waiting for something else. A milestone has no days, so it warns of nothing. */
export const uncounted = <T extends Counted>(tasks: readonly T[], personId: string, today: string): T[] =>
  tasks.filter((x) => !x.summary && !x.milestone && x.status !== 'done' && !x.delivered && !!x.left && x.left.finish < today && x.assignees.some((a) => a.personId === personId));

export interface Gives {
  /** It can start this late without moving the end: the one with the most room. */
  canWait: { name: string; until: string } | null;
  /** Nothing of theirs has room: these decide the end. */
  decide: string[];
}

/** What could give in the weeks somebody is over the line, or that nothing can. `leads`: some work leads to go-live, so there is work that holds it. */
export function whatGives(load: Load, tasks: ReadonlyMap<string, Pick<PlanTask, 'id' | 'name' | 'status' | 'critical' | 'totalSlack' | 'start' | 'lateStart' | 'row'>>, today: string, leads = true): Gives | null {
  if (!load.worst) return null;
  const over = new Set(overRuns(load.weeks).flatMap((run) => load.person.cells.slice(run.from, run.to + 1).flatMap((cell) => cell.taskIds)));
  const work = [...over].flatMap((id) => tasks.get(id) ?? []);
  const free = work.filter((x) => x.status === 'not_started' && !x.critical && x.lateStart > today && x.lateStart > x.start).sort((a, b) => b.totalSlack - a.totalSlack || a.row - b.row)[0];
  if (free) return { canWait: { name: free.name, until: free.lateStart }, decide: [] };
  const decide = work.filter((x) => leads && x.critical).sort((a, b) => a.row - b.row);
  return decide.length ? { canWait: null, decide: decide.slice(0, 3).map((x) => x.name) } : null;
}

/** Which weeks are named over the blocks: all of them where there is room, else this one, the first of each month and the last. */
export function namedWeeks(weeks: readonly { start: string }[], all: boolean): boolean[] {
  return weeks.map(({ start }, i) => all || i === 0 || i === weeks.length - 1 || (i > 1 && i < weeks.length - 2 && start.slice(5, 7) !== weeks[i - 1]!.start.slice(5, 7)));
}

/** Between two names. */
const CLEAR = 8;

/** Of the names chosen, those that stand clear of one another: the first and the last keep the row's ends, and one between them that would touch another is left out. */
export function clearNames(named: readonly boolean[], pitch: number, wide: readonly number[]): boolean[] {
  const last = named.length - 1;
  const most = named.length * pitch - (wide[last] ?? 0) - CLEAR;
  let from = (wide[0] ?? 0) + CLEAR;
  return named.map((on, i) => {
    if (!on || i === 0 || i === last) return on;
    const start = (i + 0.5) * pitch - wide[i]! / 2;
    if (start < from || start + wide[i]! > most) return false;
    from = start + wide[i]! + CLEAR;
    return true;
  });
}
