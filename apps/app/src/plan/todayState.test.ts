import { describe, expect, it } from 'vitest';
import { ar, en, troubleLabel } from '@almodeer/i18n';
import { rowState, stateTone, stateWord, todayState } from './todayState';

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
const word = (t: typeof task) => stateWord(en, t, TODAY);

describe('the one state a row says', () => {
  it('reads waiting first: a task past its planned start with a late task before it waits, and nobody should have started it', () => {
    const held = { ...notStarted, waiting: true, behind: false };
    expect(rowState(held, TODAY)).toBe('waiting');
    expect(word(held)).toBe('Waiting');
    expect(stateTone(held, TODAY)).toBe('grey');
    expect(todayState(held, TODAY)).toBeNull();
    // Its planned finish has passed too, though not its due date: it still only waits.
    expect(word({ ...held, finish: '2027-03-05', progress: 'late' })).toBe('Waiting');
  });

  it('says a late piece that also waits is both, in red, as it counts among the late', () => {
    const both = { ...notStarted, waiting: true, late: true, behind: false };
    expect(word(both)).toBe('Late · Waiting');
    expect(stateWord(ar, both, TODAY)).toBe('فات موعدها · تنتظر');
    expect(stateTone(both, TODAY)).toBe('red');
  });

  it('says that a milestone waiting for its party is delivered, whatever its planned day, and washes no row for it', () => {
    const m2 = { ...task, milestone: true, start: '2027-02-28', finish: '2027-02-28', delivered: { on: '2027-03-05', daysAfter: 0, to: 'client' as const } };
    expect([word(m2), stateWord(ar, m2, TODAY), stateTone(m2, TODAY), todayState(m2, TODAY)]).toEqual(['Delivered', 'سُلِّم', 'grey', null]);
    // Sent back, it is late again.
    expect(word({ ...m2, delivered: null, late: true } as typeof task)).toBe('Late');
  });

  it('calls work late by its due date, and work past only the day it was planned for says so', () => {
    expect(word({ ...task, late: true })).toBe('Late');
    expect(word({ ...task, finish: '2027-03-09', progress: 'late', behind: true })).toBe('Past its planned day');
    expect(stateTone({ ...task, finish: '2027-03-09', progress: 'late', behind: true }, TODAY)).toBe('amber');
  });

  it('says work that nothing holds up should have started once its planned start has passed, and starts today on the day', () => {
    expect(word(notStarted)).toBe('Should have started');
    expect(word({ ...notStarted, start: TODAY, behind: false, progress: 'on_track' })).toBe('Starts today');
    expect(word({ ...notStarted, start: '2027-03-11', behind: false, progress: 'not_started' })).toBe('Not started');
    // 0% against 1%, or a status alone, is the line between the two.
    expect(word({ ...notStarted, percentComplete: 1, status: 'in_progress' })).toBe('Behind');
    expect(word({ ...notStarted, status: 'in_progress', behind: false })).toBe('On track');
  });

  it('gives a phase the word its pieces have: behind only when one of them is, waiting when they all wait', () => {
    const phase = { ...task, summary: true, status: 'not_started' as const, percentComplete: 0, progress: 'behind' as const };
    expect(word({ ...phase, waiting: true })).toBe('Waiting');
    expect(word({ ...phase, behind: true })).toBe('Behind');
    expect(word({ ...phase, late: true, behind: true })).toBe('Late');
    expect(word({ ...phase, progress: 'not_started', start: '2027-04-01', finish: '2027-05-01' })).toBe('Not started');
  });

  it('uses the shared words, and Arabic ones that agree with a task', () => {
    expect([en.plan.rowState.waiting, en.plan.rowState.pastPlannedDay, en.plan.rowState.shouldHaveStarted]).toEqual([
      troubleLabel('en', 'waiting'),
      troubleLabel('en', 'pastPlannedDay'),
      troubleLabel('en', 'shouldHaveStarted'),
    ]);
    expect(stateWord(ar, notStarted, TODAY)).toBe('كان ينبغي أن تبدأ');
  });
});

describe('what a row is doing today', () => {
  it('is under way once it has started and today falls between its start and its finish, both ends counted', () => {
    expect(todayState(task, TODAY)).toBe('underway');
    expect(todayState({ ...task, start: TODAY, percentComplete: 5 }, TODAY)).toBe('underway');
    expect(todayState({ ...task, finish: TODAY, behind: true }, TODAY)).toBe('underway');
  });

  it('starts today, or should have started', () => {
    expect(todayState({ ...notStarted, start: TODAY, behind: false }, TODAY)).toBe('startsToday');
    expect(todayState(notStarted, TODAY)).toBe('shouldHaveStarted');
    expect(todayState({ ...notStarted, finish: TODAY }, TODAY)).toBe('shouldHaveStarted');
  });

  it('is nothing for work that starts later, work done, a phase, and work late or past its planned day', () => {
    expect(todayState({ ...notStarted, start: '2027-03-11', behind: false, progress: 'not_started' }, TODAY)).toBeNull();
    expect(todayState({ ...task, status: 'done', percentComplete: 100, progress: 'done' }, TODAY)).toBeNull();
    expect(todayState({ ...task, summary: true }, TODAY)).toBeNull();
    expect(todayState({ ...task, late: true }, TODAY)).toBeNull();
    expect(todayState({ ...task, finish: '2027-03-09', progress: 'late', behind: true }, TODAY)).toBeNull();
  });

  it('marks a milestone due today and not done, and no other milestone', () => {
    const milestone = { ...task, status: 'not_started' as const, percentComplete: 0, milestone: true, start: TODAY, finish: TODAY };
    expect(todayState(milestone, TODAY)).toBe('dueToday');
    expect(word(milestone)).toBe('Due today');
    expect(todayState({ ...milestone, status: 'done', percentComplete: 100, progress: 'done' }, TODAY)).toBeNull();
    expect(todayState({ ...milestone, start: '2027-03-12', finish: '2027-03-12', progress: 'not_started' }, TODAY)).toBeNull();
    expect(todayState({ ...milestone, start: '2027-03-08', finish: '2027-03-08', late: true }, TODAY)).toBeNull();
    expect(todayState({ ...milestone, waiting: true }, TODAY)).toBeNull();
  });
});
