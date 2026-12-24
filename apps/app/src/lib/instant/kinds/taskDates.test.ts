import { describe, expect, it } from 'vitest';
import type { PlanSnapshot, PlanTask } from '../../../plan/data';
import { plan as planOf, task } from '../../../tasks/fixture';
import { taskDates, withDates } from './taskDates';

// Sunday to Thursday. 7 March 2027 is a Sunday: design takes that week, building the next, and the handover ends it.
const asap = { type: 'ASAP' as const, date: null };
const work = (id: string, start: string, finish: string, more: Partial<PlanTask> = {}) => task(id, { mode: 'auto', duration: 5, constraint: asap, manualStart: null, start, finish, version: 3, ...more });
const link = (predecessorId: string, successorId: string) => ({ id: `${predecessorId}${successorId}`, predecessorId, successorId, type: 'FS', lag: 0, lagUnit: 'd', version: 1 }) as PlanSnapshot['links'][number];
const plan = (first: Partial<PlanTask> = {}) =>
  planOf(
    [
      work('design', '2027-03-07', '2027-03-11', first),
      work('build', '2027-03-14', '2027-03-18'),
      work('handover', '2027-03-18', '2027-03-18', { duration: 0, milestone: true }),
      work('hiring', '2027-03-07', '2027-03-11'),
    ],
    { projectStart: '2027-03-07', calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] } as unknown as PlanSnapshot['calendar'], links: [link('design', 'build'), link('build', 'handover')], agile: null },
  );
const days = (of: PlanSnapshot) => Object.fromEntries(of.tasks.map((x) => [x.id, [x.start, x.finish, x.proposed ?? false]]));

describe('days moved on the Schedule, drawn before the server has answered', () => {
  it('takes along what follows, marked as proposed, and leaves every other row as it is', () => {
    const was = plan();
    const drawn = withDates(was, { taskId: 'design', start: '2027-03-09' });
    expect(days(drawn)).toMatchObject({ design: ['2027-03-09', '2027-03-15', false], build: ['2027-03-16', '2027-03-22', true], handover: ['2027-03-22', '2027-03-22', true] });
    expect(drawn.tasks[3]).toBe(was.tasks[3]);
    expect(drawn.tasks.map((x) => x.version)).toEqual([3, 3, 3, 3]);
  });

  it('makes a piece of work longer from its end', () => {
    expect(days(withDates(plan(), { taskId: 'design', duration: 7 }))).toMatchObject({ design: ['2027-03-07', '2027-03-15', false], build: ['2027-03-16', '2027-03-22', true] });
  });

  it.each([
    ['a start that follows from others', {}, { start: '2027-03-09' }],
    ['a start it had to keep to', { constraint: { type: 'FNLT' as const, date: '2027-03-11' } }, { start: '2027-03-09' }],
    ['a start set by hand', { mode: 'manual' as const, manualStart: '2027-03-07' }, { start: '2027-03-09' }],
    ['a length', {}, { duration: 9 }],
  ])('puts back %s as it was, and everything after it', (_, first, change) => {
    const was = plan(first);
    const input = { taskId: 'design', ...change };
    const again = withDates(withDates(was, input), taskDates.back(was, input)!);
    expect(again.tasks.map(({ proposed: _drawn, ...x }) => x)).toEqual(was.tasks);
  });

  it('knows its own fields from those another person changed beside them', () => {
    const input = { taskId: 'design', start: '2027-03-09' };
    expect(taskDates.see(plan({ name: 'Renamed', version: 4 }), input)!.set).toEqual(taskDates.see(plan(), input)!.set);
    expect(taskDates.see(plan({ duration: 8, version: 4 }), input)!.set).not.toEqual(taskDates.see(plan(), input)!.set);
  });
});
