import { describe, expect, it } from 'vitest';
import { tasksWords } from '@almodeer/i18n';
import { rowsOf } from '../schedule/work';
import { ahead, plan, task, today } from './fixture';
import { dueOf, lineOf, plannedLate } from './say';

const w = tasksWords('en', today);
const rowOf = (tasks: ReturnType<typeof task>[], id: string) => rowsOf(plan(tasks)).get(id)!;
const words = (...of: Parameters<typeof lineOf>) =>
  lineOf(...of)
    .map((part) => part.words)
    .join('')
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/\u00a0/g, ' ');

describe('what a piece of work says of itself', () => {
  it('says the day it ended', () => {
    const row = rowOf([task('a', { status: 'done', doneOn: '2027-02-04' })], 'a');
    expect(words(row, today, w)).toBe('Done 4 Feb');
  });

  it('says how late it is and what it waits for, unless the list it stands in says that', () => {
    const tasks = [task('a', { name: 'Design' }), task('b', { name: 'Review', late: true, due: '2027-02-28', waiting: true, waitingOn: ['a'], finish: '2027-02-28' })];
    const row = rowOf(tasks, 'b');
    expect(words(row, today, w)).toBe('10 days late, waits for Design');
    expect(words(row, today, w, { behind: 'Design' })).toBe('10 days late');
    expect(lineOf(row, today, w)[0]!.tone).toBe('lateInk');
  });

  it('says a delivered milestone in ink with whom it waits for, and never that it is late', () => {
    const row = rowOf([task('m', { milestone: true, due: '2027-03-07', finish: '2027-03-07', delivered: { on: today, daysAfter: 3, to: 'client' } })], 'm');
    const said = lineOf(row, today, w);
    expect(said).toHaveLength(1);
    expect(said[0]!.tone).toBe('ink');
    expect(said[0]!.words).toContain('waiting for the client');
  });

  it('says its day, the plan\u2019s own where that is later, and that nothing keeps it from starting', () => {
    const next = { start: '2027-04-01', finish: '2027-04-25', ...ahead('2027-04-01', '2027-04-25') };
    expect(words(rowOf([task('a', { ...next, due: '2027-04-18', dueSource: 'baseline' })], 'a'), today, w)).toBe('Due 18 Apr, planned 25 Apr, 7 days late, can start');
    expect(words(rowOf([task('a', { ...next, due: null })], 'a'), today, w)).toBe('Planned 25 Apr, can start');
    expect(words(rowOf([task('a', { ...next, due: '2027-04-25', status: 'in_progress', percentComplete: 40 })], 'a'), today, w, { share: true })).toBe('Due 25 Apr, 40% done');
  });

  it('gives both of the contract\u2019s days while it holds two, and none where the project holds none', () => {
    const two = task('a', { due: '2027-06-15', deadlines: [{ date: '2027-06-15' }, { date: '2027-06-22' }] as never });
    expect(
      dueOf({ task: two }, w)!
        .replace(/[\u2066-\u2069]/g, '')
        .replace(/\u00a0/g, ' '),
    ).toBe('15 or 22 Jun');
    expect(dueOf({ task: task('a', { due: null }) }, w)).toBeNull();
    // On a day off it is the contract's own, and with the working day before it in a sentence.
    const off = task('a', { due: '2027-05-13', deadlines: [{ date: '2027-05-13' }] as never, off: { on: '2027-05-15', by: '2027-05-13', holiday: false } });
    expect([dueOf({ task: off }, w), dueOf({ task: off }, w, true)]).toEqual(['15 May', '15 May (a Saturday, so by 13 May)']);
  });

  it('says in red how many days after its day the plan ends it, the contract’s day or its own, and not of what was delivered', () => {
    const late = { due: '2027-04-18', start: '2027-04-01', finish: '2027-04-25' };
    const said = (more: Parameters<typeof task>[1]) => plannedLate(rowOf([task('a', { ...late, ...more })], 'a'), w);
    expect(said({ dueSource: 'baseline' })!.map((part) => [part.words.replace(/\u00a0/g, ' '), part.tone])).toEqual([
      ['planned 25 Apr, ', 'mute'],
      ['7 days late', 'lateInk'],
    ]);
    expect(said({ dueSource: 'deadline', deadlines: [{ date: '2027-04-18' }] as never })).not.toBeNull();
    expect(said({ dueSource: 'baseline', due: '2027-04-25' })).toBeNull();
    expect(said({ dueSource: 'baseline', delivered: { on: today, daysAfter: null, to: null } as never })).toBeNull();
  });
});
