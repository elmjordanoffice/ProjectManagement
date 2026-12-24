import { describe, expect, it } from 'vitest';
import { finishForecast, finishOf, type ScheduleEvidence, type ScheduleTaskEvidence, type WhatIfPlan } from '@almodeer/domain';
import { daysOff, holidayProblem, holidaysOf, landsOn, whatMoves } from './moves';

const TODAY = '2027-03-07';
const WEEK = { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] as string[] };

const task = (id: string, duration: number, more: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence => ({
  id,
  parentId: null,
  position: 0,
  name: id,
  duration,
  mode: 'auto',
  manualStart: null,
  constraintType: 'ASAP',
  constraintDate: null,
  deadline: null,
  deadlineSource: null,
  altDeadline: null,
  altDeadlineSource: null,
  percentComplete: 0,
  status: 'not_started',
  owedToParty: false,
  ...more,
});
const after = (predecessorId: string, successorId: string) => ({ id: `${predecessorId}-${successorId}`, predecessorId, successorId, type: 'FS' as const, lag: 0, lagUnit: 'd' as const });

/** Design, its milestone, then the build and Go-live, a week each, Sunday to Thursday, from Sunday 7 March 2027. */
function plan(tasks?: ScheduleTaskEvidence[], startsOn = TODAY): WhatIfPlan {
  const schedule: ScheduleEvidence = {
    startsOn,
    finishesOn: '2027-03-18',
    calendar: WEEK,
    tasks: tasks ?? [task('Design', 5), task('Design accepted', 0, { deadline: '2027-03-11', deadlineSource: 'Clause 4.2' }), task('Build', 5), task('Go-live', 0, { deadline: '2027-03-18', deadlineSource: 'Clause 4.4' })],
    links: [after('Design', 'Design accepted'), after('Design accepted', 'Build'), after('Build', 'Go-live')].filter(({ predecessorId, successorId }) => !tasks || (tasks.some((t) => t.id === predecessorId) && tasks.some((t) => t.id === successorId))),
    baseline: null,
  };
  return { today: TODAY, schedule, pace: null, chances: null, agile: null, finish: finishOf(finishForecast(schedule, TODAY)), people: {}, dependencies: [], assumptions: [], clientDuties: [], payments: [], payPeriod: null, money: null, lines: [], penalties: [], duties: [] };
}

describe('what a change to the calendar moves', () => {
  it('names each milestone that moves, how far, and how late it then is', () => {
    const { rows, by, most } = whatMoves(plan(), { calendar: { ...WEEK, holidays: ['2027-03-09'] } });
    expect(rows).toEqual([
      { id: 'Design accepted', name: 'Design accepted', due: { on: '2027-03-11' }, now: '2027-03-11', then: '2027-03-14', late: 3 },
      { id: 'Go-live', name: 'Go-live', due: { on: '2027-03-18' }, now: '2027-03-18', then: '2027-03-21', late: 3 },
    ]);
    expect(by).toBe(3);
    expect(most).toBeNull();
  });

  it('says the furthest where they do not move alike, and counts days sooner below nought', () => {
    const longer = plan([task('Design', 10), task('Design accepted', 0, { deadline: '2027-03-18', deadlineSource: 'Clause 4.2' }), task('Build', 10), task('Go-live', 0, { deadline: '2027-04-01', deadlineSource: 'Clause 4.4' })]);
    const { rows, by, most } = whatMoves(longer, { calendar: { ...WEEK, workingWeekdays: [0, 1, 2, 3, 4, 5, 6] } });
    expect(rows.map(({ then }) => then)).toEqual(['2027-03-16', '2027-03-26']);
    expect(most?.name).toBe('Go-live');
    expect(by).toBe(-6);
  });

  it('measures lateness from the later of two dates the contract gives', () => {
    const two = plan([task('Build', 5), task('Go-live', 0, { deadline: '2027-03-11', deadlineSource: 'Clause 4.4', altDeadline: '2027-03-18', altDeadlineSource: 'Annex B' })]);
    const [row] = whatMoves(two, { calendar: { ...WEEK, holidays: ['2027-03-09'] } }).rows;
    expect(row).toMatchObject({ due: { on: '2027-03-11', or: '2027-03-18' }, late: 0 });
  });

  it('leaves out what is done, and moves nothing when only the past changes', () => {
    const done = plan([task('Design', 5, { status: 'done', percentComplete: 100 }), task('Design accepted', 0, { deadline: '2027-03-11', deadlineSource: 'Clause 4.2', status: 'done', percentComplete: 100 })]);
    expect(whatMoves(done, { calendar: { ...WEEK, holidays: ['2027-03-09'] } }).rows).toEqual([]);
    expect(whatMoves(plan(), { calendar: { ...WEEK, holidays: ['2027-03-01'] } })).toEqual({ rows: [], by: 0, most: null, finish: null });
  });

  it('says where the work finishes when no milestone has a contract date', () => {
    expect(whatMoves(plan([task('Build', 5)]), { calendar: { ...WEEK, holidays: ['2027-03-09'] } })).toEqual({ rows: [], by: 3, most: null, finish: '2027-03-14' });
  });
});

describe('what a new start moves', () => {
  it('moves what has not begun', () => {
    expect(whatMoves(plan(), { startsOn: '2027-03-14' }).by).toBe(7);
  });

  it('moves nothing when the project began before today', () => {
    expect(whatMoves(plan(undefined, '2027-02-07'), { startsOn: '2027-02-14' }).rows).toEqual([]);
  });
});

it('says where the key milestone lands as the plan stands', () => {
  expect(landsOn(plan())).toEqual({ name: 'Go-live', on: '2027-03-18' });
});

describe('holidays', () => {
  it('joins days that follow each other, across a weekend too', () => {
    expect(holidaysOf({ ...WEEK, holidays: ['2027-03-31', '2027-03-30', '2027-04-01', '2027-04-04', '2027-09-23'] })).toEqual([
      { from: '2027-03-30', to: '2027-04-04', days: ['2027-03-30', '2027-03-31', '2027-04-01', '2027-04-04'] },
      { from: '2027-09-23', to: '2027-09-23', days: ['2027-09-23'] },
    ]);
    expect(holidaysOf(WEEK)).toEqual([]);
  });

  it('refuses days in the wrong order, more than a year, and days nobody works', () => {
    expect(holidayProblem('2027-03-30', '2027-03-29', WEEK)).toBe('order');
    expect(holidayProblem('2027-03-30', '2028-06-01', WEEK)).toBe('long');
    expect(holidayProblem('2027-03-12', '2027-03-13', WEEK)).toBe('already');
    expect(holidayProblem('2027-03-30', '2027-03-30', { ...WEEK, holidays: ['2027-03-30'] })).toBe('already');
    expect(holidayProblem('2027-03-12', '2027-03-14', WEEK)).toBeNull();
  });

  it('counts every day of one', () => {
    expect(daysOff('2027-03-30', '2027-04-01')).toEqual(['2027-03-30', '2027-03-31', '2027-04-01']);
  });
});
