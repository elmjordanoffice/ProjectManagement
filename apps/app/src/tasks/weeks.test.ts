import { describe, expect, it } from 'vitest';
import type { PlanTask } from '../plan/data';
import { ahead, task, today } from './fixture';
import { clearNames, loadsOf, namedWeeks, uncounted, weeksIn, whatGives, type LoadPerson } from './weeks';

const person = (id: string, days: number[], taskIds: string[][] = []): LoadPerson =>
  ({ personId: id, name: id, roleTitle: '', partyName: '', cells: days.map((assignedDays, i) => ({ assignedDays, capacityDays: 5, waitingDays: 0, percent: assignedDays * 20, peakPercent: 100, taskIds: taskIds[i] ?? [] })) }) as unknown as LoadPerson;

describe('the people', () => {
  it('stand in the plan’s order, those with nothing in these weeks apart', () => {
    const { busy, idle } = loadsOf([person('a', [0, 0]), person('b', [5, 10]), person('c', [0, 1])]);
    expect(busy.map((x) => [x.person.personId, x.worst?.over ?? 0])).toEqual([['b', 5], ['c', 0]]);
    expect(idle.map((x) => x.personId)).toEqual(['a']);
  });
});

describe('work no week counts', () => {
  const mine = { assignees: [{ personId: 'p', allocation: 100 }] };
  it('is what has no days ahead of it, and never a milestone, what is done, or what was delivered', () => {
    const tasks = [
      task('gone', { ...mine, ...ahead('2027-02-08', '2027-02-21') }),
      task('partly', { ...mine, ...ahead('2027-02-22', '2027-03-21') }),
      task('stone', { ...mine, ...ahead('2027-02-28', '2027-02-28'), milestone: true }),
      task('done', { ...mine, status: 'done' }),
      task('given', { ...mine, ...ahead('2027-02-08', '2027-02-21'), delivered: { on: '2027-02-21', daysAfter: 0, to: 'client' } }),
      task('theirs', { ...ahead('2027-02-08', '2027-02-21'), assignees: [{ personId: 'q', allocation: 100 }] }),
    ];
    expect(uncounted(tasks, 'p', today).map((x) => x.id)).toEqual(['gone']);
  });
});

describe('what could give', () => {
  const works = (...tasks: PlanTask[]) => new Map(tasks.map((x) => [x.id, x]));
  const [load] = loadsOf([person('a', [5, 10, 5], [['x'], ['a', 'b'], ['c']])]).busy;

  it('is the work of the weeks over the line that has the most room, and how late it can start', () => {
    const tasks = works(task('a', { critical: true, totalSlack: 0, lateStart: '2027-03-20' }), task('b', { totalSlack: 12, lateStart: '2027-04-08' }), task('c', { totalSlack: 40, lateStart: '2027-05-01' }));
    expect(whatGives(load!, tasks, today)).toEqual({ canWait: { name: 'b', until: '2027-04-08' }, decide: [] });
  });

  it('is nothing where all of it decides the end date, or has begun', () => {
    const tasks = works(task('a', { critical: true, totalSlack: 0, lateStart: '2027-03-20' }), task('b', { critical: true, totalSlack: 0, lateStart: '2027-03-20' }));
    expect(whatGives(load!, tasks, today)).toEqual({ canWait: null, decide: ['a', 'b'] });
    // While no work leads to go-live, none of it is said to hold it.
    expect(whatGives(load!, tasks, today, false)).toBeNull();
    expect(whatGives(load!, works(task('b', { status: 'in_progress', totalSlack: 3, lateStart: '2027-04-01' })), today)).toBeNull();
  });

  it('isn’t asked of somebody who has the days', () => {
    expect(whatGives(loadsOf([person('a', [5, 5])]).busy[0]!, works(), today)).toBeNull();
  });
});

describe('the weeks shown', () => {
  it('are as many as fit, from eight to the most the server gives', () => {
    expect([weeksIn(300, 1), weeksIn(792, 1), weeksIn(900, 1), weeksIn(900, 1.5), weeksIn(4000, 1)]).toEqual([8, 10, 12, 8, 26]);
  });

  it('are named all, or where they matter', () => {
    const weeks = ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04', '2027-04-11', '2027-04-18', '2027-04-25'].map((start) => ({ start }));
    expect(namedWeeks(weeks, true).every(Boolean)).toBe(true);
    expect(namedWeeks(weeks, false)).toEqual([true, false, false, false, true, false, false, true]);
  });

  it('lose a name that would touch the one beside it, never the first or the last', () => {
    const named = [true, false, false, false, true, false, false, true];
    expect(clearNames(named, 35, [60, 0, 0, 0, 40, 0, 0, 40])).toEqual(named);
    expect(clearNames(named, 35, [130, 0, 0, 0, 80, 0, 0, 80])).toEqual([true, false, false, false, false, false, false, true]);
    expect(clearNames([true, true, true, true], 50, [40, 40, 90, 40])).toEqual([true, true, false, true]);
  });
});
