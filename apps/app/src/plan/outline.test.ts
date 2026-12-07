import { describe, expect, it } from 'vitest';
import { donePhases, todayRow, workUnder, type OutlineTask } from './outline';

const task = (id: string, wbs: string, parentId: string | null, status: OutlineTask['status'], start: string, summary = false): OutlineTask => ({
  id,
  wbs,
  parentId,
  status,
  start,
  summary,
});

const plan: OutlineTask[] = [
  task('p1', '1', null, 'done', '2027-01-04', true),
  task('a', '1.1', 'p1', 'done', '2027-01-04'),
  task('b', '1.2', 'p1', 'done', '2027-01-11'),
  task('p2', '2', null, 'in_progress', '2027-02-01', true),
  task('c', '2.1', 'p2', 'in_progress', '2027-02-01'),
  task('g', '2.2', 'p2', 'not_started', '2027-02-08', true),
  task('d', '2.2.1', 'g', 'not_started', '2027-02-08'),
  task('e', '2.2.2', 'g', 'done', '2027-02-15'),
  task('f', '3', null, 'not_started', '2027-04-01'),
];

describe('todayRow', () => {
  it('opens on the first unfinished task that should have started, late work first', () => {
    expect(todayRow(plan, '2027-02-10')?.id).toBe('c');
  });

  it('opens on the first unfinished task when nothing should have started yet', () => {
    expect(todayRow(plan, '2026-12-01')?.id).toBe('c');
  });

  it('opens nowhere when everything is done', () => {
    expect(todayRow([task('a', '1', null, 'done', '2027-01-04')], '2027-02-10')).toBeNull();
  });
});

describe('donePhases', () => {
  it('folds summaries whose every task is done, and only those', () => {
    expect([...donePhases(plan)]).toEqual(['p1']);
  });

  it('leaves a summary with nothing under it open', () => {
    expect(donePhases([task('p', '1', null, 'done', '2027-01-04', true)]).size).toBe(0);
  });
});

describe('workUnder', () => {
  it('counts the work under a summary at any depth, without summaries', () => {
    expect(workUnder(plan, plan[3]!).map((x) => x.id)).toEqual(['c', 'd', 'e']);
  });
});
