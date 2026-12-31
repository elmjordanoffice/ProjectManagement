import { describe, expect, it } from 'vitest';
import type { WhatIfPlan } from '@almodeer/domain';
import { comesLater } from './comesLater';

const task = (id: string, name: string, duration: number, over: object = {}) => ({
  id, parentId: null, position: 1, name, duration, mode: 'auto', manualStart: null, constraintType: 'ASAP', constraintDate: null, deadline: null, deadlineSource: null, altDeadline: null, altDeadlineSource: null,
  percentComplete: 0, status: 'not_started', owedToParty: false, ...over,
});
/** Integration, then the environment ten working days into it; go-live waits for a long build beside them. */
const plan = {
  today: '2027-03-10',
  schedule: {
    startsOn: '2027-03-10',
    finishesOn: '2027-08-31',
    calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
    tasks: [task('integration', 'Integrate with the hospital', 20, { position: 1 }), task('env', 'Production environment ready', 30, { position: 2 }), task('build', 'Build', 90, { position: 3 }), task('live', 'Go-live', 0, { position: 4, deadline: '2027-08-31' })],
    links: [
      { id: 'l1', predecessorId: 'integration', successorId: 'env', type: 'SS', lag: 10, lagUnit: 'd' },
      { id: 'l2', predecessorId: 'build', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' },
      { id: 'l3', predecessorId: 'env', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' },
    ],
    baseline: null,
  },
  agile: null, finish: { state: 'open' }, pace: null, chances: null, people: {},
  dependencies: [{ id: 'approval', title: 'Approval', taskId: 'env', neededBy: '2027-03-15' }, { id: 'untied', title: 'A specification', taskId: null, neededBy: '2027-04-01' }, { id: 'gone', title: 'A room', taskId: 'env', neededBy: '2027-03-01' }],
  assumptions: [], clientDuties: [], payments: [], unread: null, payPeriod: null, money: null, lines: [], penalties: [], duties: [],
} as unknown as WhatIfPlan;

describe('what an answer that takes as long as last time does', () => {
  it('leaves the work where the plan has it if it comes in time, and moves it by what it waits', () => {
    const out = comesLater(plan, 'approval', '2027-05-03')!;
    expect(out).toMatchObject({ task: { id: 'env', name: 'Production environment ready' }, neededBy: '2027-03-15', inTime: { comes: '2027-03-15', work: ['2027-03-24', '2027-05-04'], days: 30 } });
    expect(out.again).toEqual({ comes: '2027-05-03', waited: 49, supposed: false, work: ['2027-05-03', '2027-06-13'], days: 30 });
    // The build takes longer than both, so go-live stands.
    expect(out.goLive!.to).toBe(out.goLive!.from);
  });

  it('says when it takes go-live with it', () => {
    const { goLive } = comesLater(plan, 'approval', '2027-07-15')!;
    expect(goLive!.to > goLive!.from).toBe(true);
  });

  it('says what a week costs where nothing records how long it took before, and nothing of what holds back no work or is already late', () => {
    // The work can't start before 24 March in any case, so a week later moves nothing.
    expect(comesLater(plan, 'approval', null)!.again).toMatchObject({ comes: '2027-03-22', waited: 7, supposed: true, work: ['2027-03-24', '2027-05-04'] });
    expect([comesLater(plan, 'untied', null), comesLater(plan, 'gone', null), comesLater(plan, 'other', null)]).toEqual([null, null, null]);
  });
});
