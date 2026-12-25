import { describe, expect, it } from 'vitest';
import { rowState } from './todayState';

const TODAY = '2027-03-10';
/** Under way over today, on its plan. */
const task = {
  start: '2027-03-01',
  finish: '2027-03-21',
  status: 'in_progress' as 'not_started' | 'in_progress' | 'done',
  percentComplete: 40,
  summary: false,
  milestone: false,
  progress: 'on_track' as 'not_started' | 'on_track' | 'behind' | 'late' | 'done',
  late: false,
  waiting: false,
  behind: false,
};
const notStarted = { ...task, status: 'not_started' as const, percentComplete: 0, progress: 'behind' as const, behind: true };
const state = (t: Parameters<typeof rowState>[0]) => rowState(t, TODAY);

describe('the one state a row says', () => {
  it('reads waiting first: a task past its planned start with a late task before it waits, and nobody should have started it', () => {
    const held = { ...notStarted, waiting: true, behind: false };
    expect(state(held)).toBe('waiting');
    // Its planned finish has passed too, though not its due date: it still only waits.
    expect(state({ ...held, finish: '2027-03-05', progress: 'late' })).toBe('waiting');
  });

  it('says that a milestone waiting for its party is delivered, whatever its planned day', () => {
    const m2 = { ...task, milestone: true, start: '2027-02-28', finish: '2027-02-28', delivered: { on: '2027-03-05', daysAfter: 0, to: 'client' as const } };
    expect(state(m2)).toBe('delivered');
    // Sent back, it is late again.
    expect(state({ ...m2, delivered: null, late: true })).toBe('late');
  });

  it('calls work late by its due date, and work past only the day it was planned for says so', () => {
    expect(state({ ...task, late: true })).toBe('late');
    expect(state({ ...task, finish: '2027-03-09', progress: 'late', behind: true })).toBe('pastPlannedDay');
  });

  it('says work that nothing holds up should have started once its planned start has passed, and starts today on the day', () => {
    expect(state(notStarted)).toBe('shouldHaveStarted');
    expect(state({ ...notStarted, finish: TODAY })).toBe('shouldHaveStarted');
    expect(state({ ...notStarted, start: TODAY, behind: false, progress: 'on_track' })).toBe('startsToday');
    expect(state({ ...notStarted, start: '2027-03-11', behind: false, progress: 'not_started' })).toBe('not_started');
    // 0% against 1%, or a status alone, is the line between the two.
    expect(state({ ...notStarted, percentComplete: 1, status: 'in_progress' })).toBe('behind');
    expect(state({ ...notStarted, status: 'in_progress', behind: false })).toBe('on_track');
  });

  it('gives a phase the state its pieces have: behind only when one of them is, waiting when they all wait', () => {
    const phase = { ...task, summary: true, status: 'not_started' as const, percentComplete: 0, progress: 'behind' as const };
    expect(state({ ...phase, waiting: true })).toBe('waiting');
    expect(state({ ...phase, behind: true })).toBe('behind');
    expect(state({ ...phase, late: true, behind: true })).toBe('late');
    expect(state({ ...phase, progress: 'not_started', start: '2027-04-01', finish: '2027-05-01' })).toBe('not_started');
  });

  it('says a milestone due today and not done, and no other milestone', () => {
    const milestone = { ...task, status: 'not_started' as const, percentComplete: 0, milestone: true, start: TODAY, finish: TODAY };
    expect(state(milestone)).toBe('dueToday');
    expect(state({ ...milestone, status: 'done', percentComplete: 100, progress: 'done' })).toBe('done');
    expect(state({ ...milestone, start: '2027-03-12', finish: '2027-03-12', progress: 'not_started' })).toBe('not_started');
    expect(state({ ...milestone, waiting: true })).toBe('waiting');
  });
});
