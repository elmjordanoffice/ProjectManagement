/** Pieces of a plan for the tests of Tasks. */
import type { PlanSnapshot, PlanTask } from '../plan/data';

export const today = '2027-03-10';
let row = 0;
/** The days of the work that is still to do. */
export const ahead = (start: string, finish: string): Pick<PlanTask, 'left'> => {
  const days = {} as Pick<PlanTask, 'left'>;
  days.left = { start, finish };
  return days;
};

/** A piece of a plan with what a test says of it, and what follows from that as the server works it out. */
export const task = (id: string, more: Partial<PlanTask> = {}): PlanTask => {
  const status = more.status ?? 'not_started';
  const waitingOn = more.waitingOn ?? [];
  row += 1;
  return {
    id,
    row,
    name: id,
    parentId: null,
    summary: false,
    milestone: false,
    status,
    percentComplete: status === 'done' ? 100 : 0,
    progress: 'not_started',
    start: '2027-03-20',
    finish: '2027-03-30',
    due: '2027-03-30',
    dueSource: 'plan',
    deadlines: [],
    doneOn: null,
    actualStartOn: null,
    actualFinishOn: null,
    canStartOn: null,
    expected: null,
    delivered: null,
    late: false,
    behind: false,
    critical: false,
    waiting: status === 'not_started' && waitingOn.length > 0 && !more.delivered,
    ready: status !== 'done' && waitingOn.length === 0 && !more.delivered,
    waitingOn,
    assignees: [],
    baseline: null,
    owedToPartyId: null,
    ...more,
  } as unknown as PlanTask;
};
export const plan = (tasks: PlanTask[], more: Partial<PlanSnapshot> = {}) => ({ tasks, people: [], parties: [], today, myPersonId: null, canEdit: false, calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [], timeZone: 'Asia/Riyadh', version: 1 }, ...more }) as unknown as PlanSnapshot;
