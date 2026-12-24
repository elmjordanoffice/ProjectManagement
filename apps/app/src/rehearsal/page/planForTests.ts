/** A small plan for the tests of this folder. */
import type { WhatIfPlan } from '@almodeer/domain';
import type { PlanSnapshot } from '../../plan/data';
import { asIsOf } from './reach';

const task = (id: string, duration: number, over: object = {}) => ({
  id, parentId: null, position: 1, name: id, duration, mode: 'auto', manualStart: null, constraintType: 'ASAP', constraintDate: null, deadline: null, deadlineSource: null, altDeadline: null, altDeadlineSource: null,
  percentComplete: 0, status: 'not_started', owedToParty: false, ...over,
});
const link = (id: string, predecessorId: string, successorId: string) => ({ id, predecessorId, successorId, type: 'FS', lag: 0, lagUnit: 'd' });
/** A design, the client's review of it, and the build that waits for its acceptance; training waits on the build and holds nothing up. */
export const plan = {
  today: '2027-03-10',
  schedule: {
    startsOn: '2027-03-10',
    finishesOn: '2027-06-01',
    calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
    tasks: [
      task('kickoff', 0, { status: 'done', percentComplete: 100 }), task('design', 10), task('review', 10), task('accepted', 0, { deadline: '2027-04-01' }), task('booking', 20), task('results', 10), task('built', 0, { deadline: '2027-05-01' }),
      task('testing', 10), task('released', 0, { deadline: '2027-05-20' }), task('training', 5), task('live', 0, { deadline: '2027-06-01' }),
    ],
    links: [
      link('l0', 'kickoff', 'design'), link('l1', 'design', 'review'), link('l2', 'review', 'accepted'), link('l3', 'accepted', 'booking'), link('l4', 'booking', 'results'), link('l5', 'results', 'built'),
      link('l6', 'built', 'testing'), link('l7', 'testing', 'released'), link('l8', 'released', 'live'), link('l9', 'booking', 'training'), link('l10', 'training', 'live'),
    ],
    baseline: null,
  },
  agile: null, finish: { state: 'open' }, pace: { doneHundredths: 500, plannedDays: 10 }, chances: null, people: {},
  dependencies: [], assumptions: [], clientDuties: [], payments: [], unread: null, payPeriod: null, money: null, lines: [], penalties: [], duties: [],
} as unknown as WhatIfPlan;
/** The Schedule's own rows, every one planned for February. */
export const tasks = plan.schedule.tasks.map((t) => ({ id: t.id, name: t.name, duration: t.duration, start: '2027-02-01', finish: '2027-02-10', deadlines: t.deadline ? [{ date: t.deadline, source: null }] : [], assignees: t.id === 'review' ? [{ personId: 'salma', allocation: 100 }] : [] })) as unknown as PlanSnapshot['tasks'][number][];
export const at = asIsOf(plan);
