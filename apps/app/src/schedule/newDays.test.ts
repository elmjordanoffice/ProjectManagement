import { describe, expect, it } from 'vitest';
import { withDates } from '../lib/instant/kinds/taskDates';
import { calendarOf, fromToday } from '../plan/engine';
import type { PlanSnapshot, PlanTask, Preview } from '../plan/data';
import { plan as planOf, task } from '../tasks/fixture';
import { newDays } from './newDays';

// Sunday to Thursday, and today is Wednesday 10 March 2027. The build is two weeks behind: from today everything lands later than planned.
const asap = { type: 'ASAP' as const, date: null };
const work = (id: string, days: number, more: Partial<PlanTask> = {}) => task(id, { mode: 'auto', duration: days, milestone: days === 0, constraint: asap, manualStart: null, contractDate: false, sprintDated: false, inSprints: false, ...more });
const due = (...on: string[]): Partial<PlanTask> => ({ deadline: on[0]!, deadlines: on.map((date) => ({ date, source: null })) as unknown as PlanTask['deadlines'], contractDate: true });
const link = (predecessorId: string, successorId: string) => ({ id: `${predecessorId}${successorId}`, predecessorId, successorId, type: 'FS', lag: 0, lagUnit: 'd', version: 1 }) as PlanSnapshot['links'][number];
const who = (...ids: string[]) => ({ assignees: ids.map((personId) => ({ personId, allocation: 100 })) });
const person = (id: string, partyKind: string, onProject = true) => ({ id, name: id, roleTitle: null, partyId: partyKind, partyName: `${partyKind} company`, partyKind, hasAccount: true, onProject });

/** The snapshot as the server would send it: planned by the engine, and `expected` from today. */
function snapshot(more: Partial<PlanSnapshot> = {}, change: (tasks: PlanTask[]) => PlanTask[] = (tasks) => tasks): PlanSnapshot {
  const tasks = change([
    work('design', 10, { status: 'done', percentComplete: 100 }),
    work('build', 10, who('lina', 'me')),
    work('test', 5, who('salma', 'lina')),
    work('accepted', 0, { ...due('2027-03-30'), ...who('salma') }),
    work('train', 5, who('dana', 'gone')),
    work('live', 0, due('2027-04-08', '2027-04-15')),
    work('party', 1, who('rami')),
  ]);
  const bare = planOf(tasks, {
    projectStart: '2027-02-14',
    calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] } as unknown as PlanSnapshot['calendar'],
    links: [link('design', 'build'), link('build', 'test'), link('test', 'accepted'), link('accepted', 'train'), link('train', 'live')],
    agile: null,
    myPersonId: 'me',
    contractFinish: '2027-04-08',
    keyDate: { taskId: 'live', name: 'Go-live', deadline: '2027-04-08' } as PlanSnapshot['keyDate'],
    people: [person('me', 'internal'), person('lina', 'internal'), person('dana', 'internal'), person('gone', 'internal', false), person('rami', 'internal'), person('salma', 'client')] as PlanSnapshot['people'],
    ...more,
  });
  const planned = new Map(withDates(bare, { taskId: '' }).tasks.map((x) => [x.id, x]));
  const next = new Map(fromToday(bare, calendarOf(bare), null).tasks.map((x) => [x.id, x.finish]));
  return { ...bare, tasks: bare.tasks.map((x) => ({ ...x, start: planned.get(x.id)!.start, finish: planned.get(x.id)!.finish, expected: x.status === 'done' ? null : next.get(x.id)! })) };
}
const tried = (preview: Preview, reading: 'plan' | 'today', was = snapshot()) => newDays({ was, now: withDates(was, preview), taskId: preview.taskId, reading, calendar: calendarOf(was) });

describe('what new days do to the plan', () => {
  it('stands on a plan that is behind', () => {
    const was = snapshot();
    expect(was.tasks.map((x) => [x.id, x.start, x.finish, x.expected])).toEqual([
      ['design', '2027-02-14', '2027-02-25', null],
      ['build', '2027-02-28', '2027-03-11', '2027-03-23'],
      ['test', '2027-03-14', '2027-03-18', '2027-03-30'],
      ['accepted', '2027-03-18', '2027-03-18', '2027-03-30'],
      ['train', '2027-03-21', '2027-03-25', '2027-04-06'],
      ['live', '2027-03-25', '2027-03-25', '2027-04-06'],
      ['party', '2027-02-14', '2027-02-14', '2027-03-10'],
    ]);
  });

  it('answers by the days that are shown: a week on testing moves go-live from today', () => {
    const of = tried({ taskId: 'test', start: '2027-03-31' }, 'today');
    expect(of).toMatchObject({ reading: 'today', others: 3, live: { was: '2027-04-06', now: '2027-04-13', milestone: true, due: { on: '2027-04-08', or: '2027-04-15' } }, fromToday: null, met: [] });
    expect(of.missed).toEqual([{ taskId: 'accepted', name: 'accepted', milestone: true, was: '2027-03-30', now: '2027-04-06', due: { on: '2027-03-30', or: null } }]);
  });

  it('says by the plan what today says otherwise', () => {
    // Four days on in the plan, which from today changes nothing: testing can't begin before the build is done.
    const by = tried({ taskId: 'test', start: '2027-03-18' }, 'plan');
    expect(by.live).toMatchObject({ was: '2027-03-25', now: '2027-03-31' });
    expect(by.fromToday).toEqual({ was: '2027-04-06', now: '2027-04-06' });
    expect(tried({ taskId: 'test', start: '2027-03-18' }, 'today')).toMatchObject({ others: 0, live: { was: '2027-04-06', now: '2027-04-06' }, missed: [], people: [] });
  });

  it('names who has to be told: another company first, neither the reader nor who has left', () => {
    const { people } = tried({ taskId: 'build', start: '2027-03-14' }, 'today');
    expect(people.map(({ id, company, side }) => [id, company, side])).toEqual([
      ['salma', 'client company', 'client'],
      ['lina', null, 'us'],
      ['dana', null, 'us'],
    ]);
    expect(people[1]!.days.map(({ taskId, was, now }) => [taskId, was, now])).toEqual([
      ['build', ['2027-03-10', '2027-03-23'], ['2027-03-14', '2027-03-25']],
      ['test', ['2027-03-24', '2027-03-30'], ['2027-03-28', '2027-04-01']],
    ]);
  });

  it('is the same for a length, and for a day to end on', () => {
    const longer = tried({ taskId: 'train', duration: 9 }, 'today');
    expect(longer.live).toMatchObject({ was: '2027-04-06', now: '2027-04-12' });
    expect(tried({ taskId: 'train', lands: '2027-04-12' }, 'today').live).toEqual(longer.live);
  });

  it('says that a date is met again, and nothing of one that goes on being met', () => {
    const late = snapshot({}, (tasks) => tasks.map((x) => (x.id === 'test' ? { ...x, duration: 8 } : x)));
    const of = tried({ taskId: 'test', duration: 5 }, 'today', late);
    expect(of.missed).toEqual([]);
    expect(of.met).toMatchObject([{ taskId: 'accepted', was: '2027-04-04', now: '2027-03-30' }]);
  });

  it('puts the dates that are missed by it before those it had missed already', () => {
    const was = snapshot({}, (tasks) => tasks.map((x) => (x.id === 'accepted' ? { ...x, ...due('2027-03-25') } : x.id === 'train' ? { ...x, milestone: true, duration: 0, ...due('2027-03-31') } : x)));
    expect(tried({ taskId: 'test', start: '2027-04-04' }, 'today', was).missed.map((x) => x.taskId)).toEqual(['train', 'accepted']);
  });

  it('has nothing to say of go-live once it is behind, nor of what was delivered', () => {
    const was = snapshot({}, (tasks) => tasks.map((x) => (x.id === 'live' ? { ...x, status: 'done' as const, percentComplete: 100 } : x)));
    expect(tried({ taskId: 'test', start: '2027-04-04' }, 'today', was)).toMatchObject({ live: null, others: 2 });
  });

  it('gives go-live no day while no work leads to it, and still says who has new days', () => {
    const was = snapshot();
    const apart = { ...was, links: was.links.filter((one) => one.successorId !== 'live'), keyDate: { ...was.keyDate!, unlinked: { workEnds: '2027-04-06', work: true } } as PlanSnapshot['keyDate'] };
    const of = tried({ taskId: 'test', start: '2027-03-31' }, 'today', apart);
    expect(of).toMatchObject({ live: null, fromToday: null, others: 2 });
    expect(of.people.map((x) => x.id)).toEqual(['salma', 'lina', 'dana']);
    expect(tried({ taskId: 'test', start: '2027-03-31' }, 'plan', apart)).toMatchObject({ live: null, fromToday: null });
  });

  it('is measured to the last day of the work where no milestone carries go-live', () => {
    const was = { ...snapshot(), keyDate: null };
    expect(tried({ taskId: 'test', start: '2027-03-31' }, 'today', was).live).toEqual({ was: '2027-04-06', now: '2027-04-13', milestone: false, due: { on: '2027-04-08', or: null } });
    // A milestone that nothing leads to stands on its own date in the plan, whatever the work does.
    const apart = snapshot({ keyDate: null, links: was.links.filter((one) => one.successorId !== 'live') }, (tasks) => tasks.map((one) => (one.id === 'live' ? { ...one, unlinked: true } : one)));
    expect(apart.tasks.find((one) => one.id === 'live')!.finish).toBe('2027-04-08');
    expect(tried({ taskId: 'test', start: '2027-03-31' }, 'plan', apart).live).toMatchObject({ was: '2027-03-25', now: '2027-04-13' });
  });
});
