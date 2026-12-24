import { describe, expect, it } from 'vitest';
import { scheduleWords } from '@almodeer/i18n';
import { nextSort, sorted } from '../kit/parts/sort';
import type { PlanTask } from '../plan/data';
import { rowsOf, standingOf } from '../schedule/work';
import { plan, task, today } from './fixture';
import { foldedAtFirst, groupsOf, valueOf, type PhaseGroup } from './list';

const w = scheduleWords('en', today);
const phase = (id: string) => task(id, { summary: true });
const read = (tasks: PlanTask[], kept: readonly string[] = tasks.map((x) => x.id)): PhaseGroup[] => {
  const every = rowsOf(plan(tasks));
  const of = new Map(tasks.map((x) => [x.id, x.parentId]));
  return groupsOf({ tasks, every, kept: new Set(kept), phaseOf: (id) => of.get(id) ?? null, stoneOf: (row) => standingOf(row, today, w).stone });
};

describe('the phases of the list', () => {
  const tasks = [
    phase('start'),
    task('kick', { parentId: 'start', status: 'done', start: '2027-01-11', finish: '2027-01-15', actualStartOn: '2027-01-12', actualFinishOn: '2027-01-21' }),
    task('off', { parentId: 'start', status: 'done', milestone: true, start: '2027-01-15', finish: '2027-01-15', doneOn: '2027-01-18' }),
    phase('build'),
    task('late', { parentId: 'build', late: true, due: '2027-03-01', start: '2027-02-10', finish: '2027-03-01' }),
    task('slow', { parentId: 'build', start: '2027-03-01', finish: '2027-04-25' }),
    task('ready1', { parentId: 'build', milestone: true, start: '2027-04-25', finish: '2027-04-25' }),
    task('ready2', { parentId: 'build', milestone: true, start: '2027-04-25', finish: '2027-04-25' }),
    phase('run'),
    task('help', { parentId: 'run', start: '2027-06-01', finish: '2027-06-20' }),
    task('alone'),
  ];

  it('each have a stone for every piece, the days they really took once they are over, and the milestone they end with', () => {
    const [start, build, , none] = read(tasks);
    expect(start).toMatchObject({ id: 'start', stones: ['done', 'done'], done: 2, days: ['2027-01-12', '2027-01-21'] });
    expect(start!.closes!.task.id).toBe('off');
    expect(build).toMatchObject({ stones: ['late', 'risk', 'open', 'open'], late: 1, risk: 1, days: ['2027-02-10', '2027-04-25'] });
    expect(build!.closes!.task.id).toBe('ready1');
    expect(none).toMatchObject({ id: 'none', phase: null });
  });

  it('are left out where a filter leaves nothing of them, and still say how all of them stand', () => {
    const some = read(tasks, ['late']);
    expect(some.map((g) => [g.id, g.rows.length, g.all.length])).toEqual([['build', 1, 4]]);
  });

  it('open folded where they are done or still ahead', () => {
    expect([...foldedAtFirst(read(tasks), today)]).toEqual(['start', 'run']);
    // Before anything has begun, the first is open.
    const ahead = [phase('a'), task('x', { parentId: 'a' }), phase('b'), task('y', { parentId: 'b' })];
    expect([...foldedAtFirst(read(ahead), today)]).toEqual(['b']);
  });

  it('are a done one while a delivered milestone in it only waits for its party', () => {
    const given = [phase('a'), task('x', { parentId: 'a', milestone: true, start: '2027-03-01', finish: '2027-03-01', delivered: { on: '2027-03-02', daysAfter: 1, to: 'client' } }), phase('b'), task('y', { parentId: 'b', status: 'in_progress' })];
    expect([...foldedAtFirst(read(given), today)]).toEqual(['a']);
  });
});

describe('the order a heading asks for', () => {
  const people = [
    { id: 'p', name: 'Yousef' },
    { id: 'q', name: 'Dana' },
  ];
  const tasks = [
    task('done', { status: 'done', due: '2027-02-01' }),
    task('b', { due: '2027-03-05', late: true, assignees: [{ personId: 'p', allocation: 100 }] }),
    task('a', { due: '2027-03-01', late: true }),
    task('c', { due: '2027-03-30', waitingOn: ['a'], assignees: [{ personId: 'q', allocation: 100 }] }),
  ];
  const rows = [...rowsOf(plan(tasks, { people } as never)).values()];
  const by = (id: Parameters<typeof valueOf>[0], down = false) => sorted(rows, valueOf(id, (row) => standingOf(row, today, w).stone), down, 'en').map((row) => row.task.id);

  it('puts the latest first by state, and nobody last by person, either way', () => {
    expect(by('state')).toEqual(['a', 'b', 'c', 'done']);
    expect(by('person')).toEqual(['c', 'b', 'done', 'a']);
    expect(by('person', true)).toEqual(['b', 'c', 'done', 'a']);
    expect(by('due')).toEqual(['done', 'a', 'b', 'c']);
    expect(by('waits')[0]).toBe('c');
  });

  it('turns round at a second press and goes back to the plan’s at a third', () => {
    const once = nextSort(null, 'due');
    const twice = nextSort(once, 'due');
    expect([once, twice, nextSort(twice, 'due')]).toEqual([{ id: 'due', down: false }, { id: 'due', down: true }, null]);
  });
});
