import { describe, expect, it } from 'vitest';
import { todayState } from './todayState';

const TODAY = '2027-03-10';
const task = {
  start: '2027-03-01',
  finish: '2027-03-21',
  status: 'not_started' as const,
  percentComplete: 0,
  summary: false,
  milestone: false,
  progress: 'behind' as const,
};

describe('what a task is doing today', () => {
  it('is under way once it has started and today falls between its start and its finish', () => {
    expect(todayState({ ...task, percentComplete: 1, status: 'in_progress', progress: 'on_track' }, TODAY)).toBe('underway');
    // Started by its status alone, before anyone records a percent.
    expect(todayState({ ...task, status: 'in_progress' }, TODAY)).toBe('underway');
    expect(todayState({ ...task, percentComplete: 40 }, TODAY)).toBe('underway');
  });

  it('should have started when it is at 0% and today falls between its start and its finish', () => {
    expect(todayState(task, TODAY)).toBe('notStarted');
    // 0% against 1% is the line between the two.
    expect(todayState({ ...task, percentComplete: 1 }, TODAY)).toBe('underway');
  });

  it('counts both ends: a task starting today and a task finishing today', () => {
    expect(todayState({ ...task, start: TODAY, progress: 'on_track' }, TODAY)).toBe('notStarted');
    expect(todayState({ ...task, start: TODAY, percentComplete: 5, status: 'in_progress', progress: 'on_track' }, TODAY)).toBe('underway');
    expect(todayState({ ...task, finish: TODAY }, TODAY)).toBe('notStarted');
    expect(todayState({ ...task, finish: TODAY, percentComplete: 80, status: 'in_progress' }, TODAY)).toBe('underway');
  });

  it('is nothing for work that starts later', () => {
    expect(todayState({ ...task, start: '2027-03-11', progress: 'not_started' }, TODAY)).toBeNull();
  });

  it('is nothing for work already done, or for a phase', () => {
    expect(todayState({ ...task, status: 'done', percentComplete: 100, progress: 'done' }, TODAY)).toBeNull();
    expect(todayState({ ...task, percentComplete: 100, progress: 'done' }, TODAY)).toBeNull();
    expect(todayState({ ...task, summary: true }, TODAY)).toBeNull();
    expect(todayState({ ...task, summary: true, percentComplete: 30, status: 'in_progress' }, TODAY)).toBeNull();
  });

  it('leaves late work to its Late treatment alone', () => {
    expect(todayState({ ...task, finish: '2027-03-09', progress: 'late' }, TODAY)).toBeNull();
    expect(todayState({ ...task, finish: '2027-03-09', percentComplete: 60, status: 'in_progress', progress: 'late' }, TODAY)).toBeNull();
  });

  it('marks a milestone due today and not done, and no other milestone', () => {
    const milestone = { ...task, milestone: true, start: TODAY, finish: TODAY, progress: 'on_track' as const };
    expect(todayState(milestone, TODAY)).toBe('dueToday');
    expect(todayState({ ...milestone, status: 'done', percentComplete: 100, progress: 'done' }, TODAY)).toBeNull();
    expect(todayState({ ...milestone, start: '2027-03-12', finish: '2027-03-12', progress: 'not_started' }, TODAY)).toBeNull();
    expect(todayState({ ...milestone, start: '2027-03-08', finish: '2027-03-08', progress: 'late' }, TODAY)).toBeNull();
  });
});
