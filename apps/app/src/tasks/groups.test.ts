import { describe, expect, it } from 'vitest';
import { behindOwnWork, dueGroup, groupByDue, lateOrBehind, RECENT_DONE } from './groups';

const task = (id: string, finish: string, extra: Partial<{ status: 'not_started' | 'in_progress' | 'done'; progress: 'not_started' | 'on_track' | 'behind' | 'late' | 'done'; ready: boolean; row: number }> = {}) => ({
  id,
  start: finish,
  finish,
  status: extra.status ?? ('not_started' as const),
  progress: extra.progress ?? ('not_started' as const),
  ready: extra.ready ?? true,
  row: extra.row ?? 1,
});

// Wednesday 10 March 2027; the week starts on Sunday, so it ends after Saturday 13 March.
const today = '2027-03-10';

describe('due groups', () => {
  it('puts each task in the week it is due', () => {
    expect(dueGroup(task('a', '2027-03-09'), today, 0)).toBe('late');
    expect(dueGroup(task('b', '2027-03-10'), today, 0)).toBe('today');
    expect(dueGroup(task('c', '2027-03-13'), today, 0)).toBe('thisWeek');
    expect(dueGroup(task('d', '2027-03-14'), today, 0)).toBe('nextWeek');
    expect(dueGroup(task('e', '2027-03-20'), today, 0)).toBe('nextWeek');
    expect(dueGroup(task('f', '2027-03-21'), today, 0)).toBe('later');
  });

  it('calls a task late when the plan says so, even before its finish', () => {
    expect(dueGroup(task('a', '2027-03-20', { progress: 'late' }), today, 0)).toBe('late');
    expect(dueGroup(task('b', '2027-03-01', { status: 'done' }), today, 0)).toBe('done');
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

describe('late, behind, and waiting', () => {
  it('counts a task behind on its own work, never one behind only because what it waits for is unfinished', () => {
    expect(behindOwnWork({ progress: 'behind', waitingOn: [] })).toBe(true);
    expect(behindOwnWork({ progress: 'behind', waitingOn: ['m2'] })).toBe(false);
    expect(behindOwnWork({ progress: 'late', waitingOn: [] })).toBe(false);
  });

  it('keeps late tasks and those behind on their own work under "Late"; waiting tasks are not among them', () => {
    expect(lateOrBehind({ progress: 'late', waitingOn: ['m2'] })).toBe(true);
    expect(lateOrBehind({ progress: 'behind', waitingOn: [] })).toBe(true);
    expect(lateOrBehind({ progress: 'behind', waitingOn: ['m2'] })).toBe(false);
    expect(lateOrBehind({ progress: 'on_track', waitingOn: [] })).toBe(false);
  });
});
