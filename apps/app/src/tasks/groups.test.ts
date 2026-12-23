import { describe, expect, it } from 'vitest';
import { dueGroup, groupByDue, headerCounts, RECENT_DONE } from './groups';

const task = (id: string, finish: string, extra: Partial<{ status: 'not_started' | 'in_progress' | 'done'; late: boolean; waiting: boolean; ready: boolean; row: number }> = {}) => ({
  id,
  start: finish,
  finish,
  status: extra.status ?? ('not_started' as const),
  late: extra.late ?? false,
  waiting: extra.waiting ?? false,
  ready: extra.ready ?? true,
  row: extra.row ?? 1,
});

// Wednesday 10 March 2027; the week starts on Sunday, so it ends after Saturday 13 March.
const today = '2027-03-10';

describe('due groups', () => {
  it('puts each task in the week it is due', () => {
    expect(dueGroup(task('b', '2027-03-10'), today, 0)).toBe('today');
    expect(dueGroup(task('c', '2027-03-13'), today, 0)).toBe('thisWeek');
    expect(dueGroup(task('d', '2027-03-14'), today, 0)).toBe('nextWeek');
    expect(dueGroup(task('e', '2027-03-20'), today, 0)).toBe('nextWeek');
    expect(dueGroup(task('f', '2027-03-21'), today, 0)).toBe('later');
  });

  it('puts a milestone delivered and waiting for its party under Waiting, never late or past its day', () => {
    expect(dueGroup({ ...task('m2', '2027-02-28'), delivered: { on: '2027-03-05', daysAfter: 0 } }, today, 0)).toBe('waiting');
  });

  it('calls a task late by its due date, and one past only its planned day says so', () => {
    expect(dueGroup(task('a', '2027-03-20', { late: true }), today, 0)).toBe('late');
    expect(dueGroup(task('b', '2027-03-09'), today, 0)).toBe('pastPlannedDay');
    expect(dueGroup(task('c', '2027-03-01', { status: 'done' }), today, 0)).toBe('done');
  });

  it('tells the owner of work that cannot start yet that it waits, never that it is late', () => {
    expect(dueGroup(task('a', '2027-02-28', { late: true, waiting: true }), today, 0)).toBe('waiting');
    expect(dueGroup(task('b', '2027-02-28', { waiting: true }), today, 0)).toBe('waiting');
    // Its day is still ahead: it sits in its week, as it may be able to start by then.
    expect(dueGroup(task('c', '2027-03-13', { waiting: true }), today, 0)).toBe('thisWeek');
  });

  it('lists what can start now first, then by finish', () => {
    const groups = groupByDue(
      [task('waits', '2027-03-11', { ready: false, row: 1 }), task('ready-late', '2027-03-12', { row: 2 }), task('ready-early', '2027-03-11', { row: 3 })],
      today,
      0,
    );
    expect(groups.map((g) => g.group)).toEqual(['thisWeek']);
    expect(groups[0]!.tasks.map((t) => t.id)).toEqual(['ready-early', 'ready-late', 'waits']);
  });

  it('keeps only the most recent finished tasks', () => {
    const done = Array.from({ length: RECENT_DONE + 3 }, (_, i) => task(`d${i}`, `2027-02-${String(10 + i).padStart(2, '0')}`, { status: 'done' }));
    const groups = groupByDue(done, today, 0);
    expect(groups[0]!.tasks).toHaveLength(RECENT_DONE);
    expect(groups[0]!.tasks[0]!.id).toBe(`d${RECENT_DONE + 2}`);
  });
});

describe('the page header', () => {
  const row = (personId: string, extra: { late?: boolean; waiting?: boolean; summary?: boolean } = {}) => ({ summary: extra.summary ?? false, late: extra.late ?? false, waiting: extra.waiting ?? false, assignees: [{ personId, allocation: 100 }] });
  const plan = {
    myPersonId: 'yousef',
    counts: { tasks: 28, late: 5 },
    tasks: [row('yousef', { late: true }), row('yousef', { late: true, waiting: true }), row('yousef'), row('dana', { late: true }), row('yousef', { summary: true })],
  };

  it('counts only the person’s own tasks on My tasks, and theirs that wait are not told them as late', () => {
    expect(headerCounts(plan, 'mine')).toEqual({ count: 3, late: 1 });
  });

  it('counts the whole plan on the other views', () => {
    expect(headerCounts(plan, 'list')).toEqual({ count: 28, late: 5 });
    expect(headerCounts(plan, 'board')).toEqual({ count: 28, late: 5 });
  });
});
