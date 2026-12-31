/** The row a new piece of the plan is named in, where it will stand. Apart from React, so that it can be tested. */
import { constraintForMove, type Calendar } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { rowsOf, type ScheduleRow } from './work';

/** The line it has among the others, which none of the plan's own ids is. */
export const NEW_ROW = 'new';

export interface Naming {
  /** The row it comes after, at the same level; at the plan's end where there is none. */
  after: string | null;
  milestone: boolean;
  /** What the plan held as the row was opened. */
  held: ReadonlySet<string>;
  /** Nothing has been added in it yet. */
  fresh: boolean;
  /** Which opening it is: asked for again, the keyboard comes into its field again. */
  nth: number;
}

/** Its days are its own, with none left over from earlier. */
const NO_DAYS = {} as Pick<PlanTask, 'left'>;
NO_DAYS.left = null;

/** The day new work begins: a project under way gets it from today, rather than on its first day and late at once. */
export const bornOn = ({ today, projectStart }: Pick<PlanSnapshot, 'today' | 'projectStart'>): string => (projectStart < today ? today : projectStart);

/**
 * Where the row stands: past all that is under the one it comes after, and past what was added there since it was opened, so
 * that it goes on under each one that it adds.
 */
export function placeOf(tasks: readonly Pick<PlanTask, 'id' | 'level'>[], { after, held }: Pick<Naming, 'after' | 'held'>): { at: number; level: number } {
  const from = tasks.findIndex((task) => task.id === after);
  if (from < 0) return { at: tasks.length, level: 1 };
  const { level } = tasks[from]!;
  let at = from + 1;
  while (at < tasks.length && (tasks[at]!.level > level || (tasks[at]!.level === level && !held.has(tasks[at]!.id)))) at += 1;
  return { at, level };
}

/** The rows with the one that is being named among them, on the day it would begin. */
export function withNew(rows: readonly ScheduleRow[], naming: Naming, plan: Pick<PlanSnapshot, 'today' | 'projectStart' | 'myPersonId' | 'calendar'> & { tasks: readonly Pick<PlanTask, 'id' | 'parentId'>[] }, calendar: Calendar): ScheduleRow[] {
  const { milestone, held } = naming;
  // What it comes after may have been folded away since: then it stands after the phase that holds that.
  const shown = new Set(rows.map((row) => row.task.id));
  let { after } = naming;
  while (after !== null && !shown.has(after)) after = plan.tasks.find((task) => task.id === after)?.parentId ?? null;
  const { at, level } = placeOf(rows.map((row) => row.task), { after, held });
  const start = constraintForMove(milestone, bornOn(plan), calendar).date!;
  const task: PlanTask & { proposed: true } = {
    id: NEW_ROW,
    proposed: true,
    parentId: null,
    row: 0,
    wbs: '',
    level,
    name: '',
    summary: false,
    milestone,
    mode: 'auto',
    manualStart: null,
    duration: milestone ? 0 : 1,
    constraint: { type: 'ASAP', date: null },
    deadline: null,
    deadlineSource: null,
    altDeadline: null,
    contractDate: false,
    percentComplete: 0,
    status: 'not_started',
    recorded: null,
    notes: null,
    start,
    finish: start,
    expected: start,
    ...NO_DAYS,
    canStartOn: null,
    notInSprint: null,
    holds: null,
    atPace: null,
    doneOn: null,
    lateStart: start,
    lateFinish: start,
    totalSlack: 0,
    freeSlack: 0,
    critical: false,
    deadlineMissed: false,
    progress: 'not_started',
    predecessors: '',
    assignees: [],
    baseline: null,
    variance: null,
    due: null,
    dueSource: null,
    deadlines: [],
    off: null,
    late: false,
    unlinked: false,
    waiting: false,
    behind: false,
    ready: true,
    waitingOn: [],
    commentCount: 0,
    owedToPartyId: null,
    version: 0,
    kind: 'task',
    inSprints: false,
    plannedSprints: null,
    sprintId: null,
    estimate: null,
    sprintDated: false,
    actualStartOn: null,
    actualFinishOn: null,
  };
  const row = { ...rowsOf({ tasks: [task], people: [], parties: [], today: plan.today, myPersonId: plan.myPersonId, calendar: plan.calendar }).get(NEW_ROW)!, folded: false };
  return [...rows.slice(0, at), row, ...rows.slice(at)];
}

/** What the next one is added after: the last of its own that still stands, else what the row was opened under, else nothing. One the page hasn't drawn yet stands. */
export function nextAfter(added: readonly string[], drawn: ReadonlySet<string>, plan: ReadonlySet<string>, after: string | null): string | null {
  return added.findLast((id) => plan.has(id) || !drawn.has(id)) ?? (after !== null && plan.has(after) ? after : null);
}
