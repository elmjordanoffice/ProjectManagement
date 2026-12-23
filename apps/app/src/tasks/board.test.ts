import { describe, expect, it } from 'vitest';
import type { PlanTask } from '../plan/data';
import { rowsOf } from '../schedule/work';
import { behindEach, boardOf, canStart, heldBy, inColumn, inPlanOrder, lanesOf, shouldHaveStarted, stacksOf, type Row } from './board';
import { plan, task, today } from './fixture';

const read = (tasks: PlanTask[], shown = tasks) => {
  const every = rowsOf(plan(tasks));
  const held = heldBy(tasks);
  return {
    every,
    held,
    board: boardOf(
      shown.map((x) => every.get(x.id)!),
      every,
      held,
      today,
    ),
  };
};
const ids = (rows: readonly Row[]) => rows.map((x) => x.task.id);

describe('what can start', () => {
  it('should have started once its day has passed, a milestone once its own has', () => {
    expect(shouldHaveStarted(task('a', { start: '2027-03-09' }), today)).toBe(true);
    expect(shouldHaveStarted(task('a', { start: today }), today)).toBe(false);
    expect(canStart(task('a', { start: today }), today)).toBe(true);
    expect(shouldHaveStarted(task('m', { milestone: true, start: '2027-03-09', finish: '2027-03-09' }), today)).toBe(true);
  });

  it('is never what waits, what has begun, or what was delivered', () => {
    for (const more of [{ waitingOn: ['x'] }, { status: 'in_progress' as const }, { delivered: { on: '2027-03-01', daysAfter: 0, to: 'client' as const } }]) {
      expect(canStart(task('a', { start: '2027-03-01', ...more }), today)).toBe(false);
      expect(shouldHaveStarted(task('a', { start: '2027-03-01', ...more }), today)).toBe(false);
    }
  });
});

describe('the stacks of what waits', () => {
  const tasks = [
    task('design', { status: 'in_progress' }),
    task('look', { status: 'in_progress' }),
    task('review', { waitingOn: ['design', 'look'], late: true, due: '2027-03-05' }),
    task('accept', { waitingOn: ['review'], late: true, due: '2027-03-01' }),
    task('build', { waitingOn: ['accept'] }),
    task('colours', { waitingOn: ['look'] }),
  ];

  it('stand behind the piece that holds the most, and each piece is in one', () => {
    const { every, held } = read(tasks);
    const waiting = tasks.filter((x) => held.has(x.id)).map((x) => every.get(x.id)!);
    const stacks = stacksOf(waiting, every, held);
    expect(stacks.map((s) => [s.root.task.id, ids(s.rows)])).toEqual([['look', ['accept', 'review', 'build', 'colours']]]);
  });

  it('leave to the next piece what the first doesn’t hold', () => {
    const more = [...tasks, task('data', { status: 'in_progress' }), task('load', { waitingOn: ['data'] })];
    const { board } = read(more);
    expect(board.waiting.stacks.map((s) => [s.root.task.id, s.rows.length, s.late])).toEqual([
      ['look', 4, 2],
      ['data', 1, 0],
    ]);
    expect(board.waiting.count).toBe(5);
  });

  it('put a piece that waits for itself in a loop behind the first it names, rather than lose it', () => {
    const { board } = read([task('a', { waitingOn: ['b'] }), task('b', { waitingOn: ['a'] })]);
    expect(board.waiting.stacks.flatMap((s) => ids(s.rows)).sort()).toEqual(['a', 'b']);
  });

  it('count how much waits behind each piece, however far on', () => {
    const behind = behindEach(heldBy(tasks));
    expect(behind.get('design')).toBe(3);
    expect(behind.get('look')).toBe(4);
    expect(behind.get('build')).toBeUndefined();
  });

  it('stay whole while a filter hides the piece they are behind', () => {
    const { board } = read(
      tasks,
      tasks.filter((x) => x.id === 'build'),
    );
    expect(board.waiting.stacks.map((s) => [s.root.task.id, ids(s.rows)])).toEqual([['design', ['build']]]);
  });
});

describe('the board', () => {
  it('puts a milestone that was delivered under what waits, never with the late (E168)', () => {
    const given = task('given', { milestone: true, delivered: { on: '2027-03-09', daysAfter: 2, to: 'client' } });
    const { board } = read([given, task('after', { waitingOn: ['given'] })]);
    expect(ids(board.waiting.given)).toEqual(['given']);
    expect(board.waiting.stacks.map((s) => s.root.task.id)).toEqual(['given']);
    expect(board.waiting.count).toBe(2);
    expect(board.can.length + board.toStart.length).toBe(0);
  });

  it('counts in its columns every piece once', () => {
    const tasks = [task('a'), task('b', { start: '2027-03-01' }), task('c', { waitingOn: ['a'] }), task('d', { status: 'in_progress' }), task('e', { status: 'done', doneOn: '2027-03-02' }), task('f', { status: 'done', doneOn: '2027-03-04' })];
    const { board } = read(tasks);
    expect([inColumn(board, 'not_started'), inColumn(board, 'in_progress'), inColumn(board, 'done')]).toEqual([3, 1, 2]);
    expect(ids(board.toStart)).toEqual(['b']);
    expect(ids(board.can)).toEqual(['a']);
    expect(ids(board.done)).toEqual(['f', 'e']);
    // Today is 10 March: the seventh day before it is over.
    expect(ids(board.recent)).toEqual(['f']);
  });

  it('is split by person or by phase in the plan’s own order, with nothing that is empty', () => {
    const tasks = [
      task('a', { assignees: [{ personId: 'q', allocation: 100 }] }),
      task('b', {
        assignees: [
          { personId: 'q', allocation: 100 },
          { personId: 'p', allocation: 50 },
        ],
      }),
      task('c'),
    ];
    const every = rowsOf(plan(tasks));
    const rows = [...every.values()];
    const people = [
      { id: 'p', name: 'P' },
      { id: 'r', name: 'R' },
      { id: 'q', name: 'Q' },
    ];
    expect(lanesOf(rows, 'person', people, [], () => null).map((lane) => [lane.name, ids(lane.rows)])).toEqual([
      ['P', ['b']],
      ['Q', ['a', 'b']],
      [null, ['c']],
    ]);
    expect(lanesOf(rows, 'phase', people, [{ id: 'x', name: 'X' }], (id) => (id === 'c' ? null : 'x')).map((lane) => [lane.name, ids(lane.rows)])).toEqual([
      ['X', ['a', 'b']],
      [null, ['c']],
    ]);
  });
});

it('puts under way first what the most waits behind, then what is due first', () => {
  const going = { status: 'in_progress' as const };
  const { board } = read([task('a', { ...going, due: '2027-03-01' }), task('b', { ...going, due: '2027-04-01' }), task('c', { ...going, due: '2027-02-01' }), task('d', { waitingOn: ['b'] })]);
  expect(ids(board.doing)).toEqual(['b', 'c', 'a']);
});

it('names people as the plan comes to them, and those with nothing in it last', () => {
  const has = (personId: string) => ({ assignees: [{ personId, allocation: 100 }] });
  const tasks = [task('a', { row: 2, ...has('omar') }), task('b', { row: 5, ...has('dana') }), task('c', { row: 7, ...has('omar') })];
  expect(inPlanOrder(['adam', 'dana', 'omar'], (x) => x, tasks)).toEqual(['omar', 'dana', 'adam']);
});
