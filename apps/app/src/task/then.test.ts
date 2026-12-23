import { describe, expect, it } from 'vitest';
import type { PlanSnapshot } from '../plan/data';
import { calendarOf } from '../plan/engine';
import { thenBy } from './then';

const TODAY = '2027-03-10';
type Task = { id: string; days?: number; milestone?: boolean; status?: 'not_started' | 'in_progress' | 'done'; percent?: number; from: string; deadline?: string };
/** Two late designs, the client's review of both, its acceptance, and a piece that follows the first design alone. */
const TASKS: Task[] = [
  { id: 'doc', days: 15, status: 'in_progress', percent: 60, from: '2027-01-25' },
  { id: 'proto', days: 10, status: 'in_progress', percent: 50, from: '2027-01-28' },
  { id: 'review', days: 10, from: '2027-02-15' },
  { id: 'accepted', milestone: true, from: '2027-02-28', deadline: '2027-03-07' },
  { id: 'build', days: 20, from: '2027-03-01' },
];
type Link = [before: string, after: string, lag?: number];
const LINKS: Link[] = [
  ['doc', 'review'],
  ['proto', 'review'],
  ['review', 'accepted'],
  ['accepted', 'build'],
];
const plan = (tasks = TASKS, links = LINKS) => {
  const snapshot = {
    today: TODAY,
    projectStart: '2027-01-03',
    calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
    agile: null,
    tasks: tasks.map((t, i) => ({
      id: t.id,
      parentId: null,
      row: i + 1,
      name: t.id,
      summary: false,
      milestone: !!t.milestone,
      duration: t.milestone ? 0 : t.days,
      mode: 'auto',
      manualStart: null,
      constraint: { type: 'SNET', date: t.from },
      deadline: t.deadline ?? null,
      deadlines: t.deadline ? [{ date: t.deadline }] : [],
      percentComplete: t.percent ?? 0,
      status: t.status ?? 'not_started',
      sprintDated: false,
      inSprints: false,
    })),
    links: links.map(([predecessorId, successorId, lag = 0], i) => ({ id: `l${i}`, predecessorId, successorId, type: 'FS', lag, lagUnit: 'd' })),
  } as unknown as PlanSnapshot;
  return { snapshot, calendar: calendarOf(snapshot) };
};
const then = (day: string, { snapshot, calendar } = plan(), id = 'doc') => thenBy(snapshot, calendar, id, day);

describe('what a day does to the ones that wait', () => {
  it('is said of the next piece and of the next date in the contract', () => {
    // A Wednesday, and the review begins on the next working day: a Thursday. Ten working days, Friday and Saturday off.
    expect(then('2027-03-24')).toEqual([
      { taskId: 'review', from: '2027-03-25', to: '2027-04-07', long: true, also: null },
      { taskId: 'accepted', from: '2027-04-07', to: '2027-04-07', long: false, also: null },
    ]);
  });

  it('says what else holds the next piece where that ends later', () => {
    const [review] = then('2027-03-11');
    // Half of ten working days is left of the prototype, from today.
    expect(review).toEqual({ taskId: 'review', from: '2027-03-17', to: '2027-03-30', long: true, also: { taskId: 'proto', on: '2027-03-16' } });
  });

  it('names what starts once it has landed before what only leans on it and starts sooner', () => {
    const tasks = [...TASKS, { id: 'tools', days: 10, from: '2027-02-21' }];
    expect(then('2027-03-24', plan(tasks, [...LINKS, ['doc', 'tools', -5]]))[0]!.taskId).toBe('review');
  });

  it('carries work that lands on a day off to the next working day', () => {
    expect(then('2027-03-19')[0]!.from).toBe('2027-03-22');
  });

  it('leaves out what is done, and says nothing where nothing waits', () => {
    const done = plan(TASKS.map((t) => (t.id === 'review' ? { ...t, status: 'done' as const, percent: 100 } : t)));
    expect(then('2027-03-24', done)).toEqual([]);
    expect(then('2027-03-24', plan(), 'build')).toEqual([]);
  });

  it('gives the next two pieces where no date in the contract comes after', () => {
    const tasks = TASKS.map(({ deadline: _none, ...t }) => t);
    expect(then('2027-03-24', plan(tasks, [...LINKS, ['doc', 'build']])).map((r) => r.taskId)).toEqual(['review', 'build']);
  });
});
