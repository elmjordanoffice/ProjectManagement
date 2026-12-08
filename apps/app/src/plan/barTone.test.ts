import { describe, expect, it } from 'vitest';
import { barTone, lateStretch, milestoneTone } from './barTone';

const task = {
  status: 'in_progress' as const,
  critical: false,
  summary: false,
  milestone: false,
  progress: 'on_track' as const,
  waitingOn: [] as string[],
  deadlineMissed: false,
  finish: '2027-03-20',
};

describe('barTone', () => {
  it('is the plan’s tone for work on track, and done once done', () => {
    expect(barTone(task, false)).toBe('plan');
    expect(barTone({ ...task, status: 'done', progress: 'done' }, true)).toBe('done');
  });

  it('is critical for a critical task only while the critical path is shown', () => {
    expect(barTone({ ...task, critical: true }, false)).toBe('plan');
    expect(barTone({ ...task, critical: true }, true)).toBe('critical');
    expect(barTone({ ...task, critical: true, summary: true }, true)).toBe('plan');
  });

  it('is behind for work behind on its own, not for work waiting on something unfinished', () => {
    expect(barTone({ ...task, progress: 'behind' }, false)).toBe('behind');
    expect(barTone({ ...task, progress: 'behind', waitingOn: ['a'] }, false)).toBe('plan');
  });
});

describe('milestoneTone', () => {
  const milestone = { ...task, milestone: true };

  it('is late only while the milestone is late or past its deadline, not because it is critical', () => {
    expect(milestoneTone({ ...milestone, critical: true }, false)).toBe('plain');
    expect(milestoneTone({ ...milestone, progress: 'late' }, false)).toBe('late');
    expect(milestoneTone({ ...milestone, deadlineMissed: true }, false)).toBe('late');
  });

  it('marks a critical milestone while the critical path is shown, and a kept one done', () => {
    expect(milestoneTone({ ...milestone, critical: true }, true)).toBe('critical');
    expect(milestoneTone({ ...milestone, critical: true, status: 'done', progress: 'done' }, true)).toBe('done');
  });
});

describe('lateStretch', () => {
  it('runs from a late task’s finish to today', () => {
    expect(lateStretch({ ...task, progress: 'late', finish: '2027-02-14' }, '2027-03-10')).toEqual({ from: '2027-02-14', to: '2027-03-10' });
  });

  it('is absent for work on time, summaries and milestones', () => {
    expect(lateStretch(task, '2027-03-10')).toBeNull();
    expect(lateStretch({ ...task, progress: 'late', summary: true, finish: '2027-02-14' }, '2027-03-10')).toBeNull();
    expect(lateStretch({ ...task, progress: 'late', milestone: true, finish: '2027-02-14' }, '2027-03-10')).toBeNull();
  });
});
