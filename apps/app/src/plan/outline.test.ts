import { describe, expect, it } from 'vitest';
import { todayRow, type OutlineTask } from './outline';

const task = (id: string, status: OutlineTask['status'], start: string, summary = false): OutlineTask => ({ id, status, start, summary });

const plan: OutlineTask[] = [
  task('p1', 'done', '2027-01-04', true),
  task('a', 'done', '2027-01-04'),
  task('b', 'done', '2027-01-11'),
  task('p2', 'in_progress', '2027-02-01', true),
  task('c', 'in_progress', '2027-02-01'),
  task('g', 'not_started', '2027-02-08', true),
  task('d', 'not_started', '2027-02-08'),
  task('e', 'done', '2027-02-15'),
  task('f', 'not_started', '2027-04-01'),
];

describe('todayRow', () => {
  it('opens on the first unfinished task that should have started, late work first', () => {
    expect(todayRow(plan, '2027-02-10')?.id).toBe('c');
  });

  it('opens on the first unfinished task when nothing should have started yet', () => {
    expect(todayRow(plan, '2026-12-01')?.id).toBe('c');
  });

  it('opens nowhere when everything is done', () => {
    expect(todayRow([task('a', 'done', '2027-01-04')], '2027-02-10')).toBeNull();
  });
});
