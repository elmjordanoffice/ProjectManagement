import { createCalendar } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import type { PlanTask } from '../plan/data';
import { canPull, changeOf, fixedBy, stepped } from './pull';

// Sunday to Thursday. 7 March 2027 is a Sunday.
const calendar = createCalendar({ workingWeekdays: [0, 1, 2, 3, 4], holidays: [] });
const task = (more: Partial<PlanTask> = {}) => ({ id: 'a', mode: 'auto', milestone: false, summary: false, sprintDated: false, inSprints: false, status: 'not_started', start: '2027-03-07', finish: '2027-03-11', duration: 5, ...more }) as PlanTask;
const pulled = (kind: 'start' | 'length', days: number, more: Partial<PlanTask> = {}) => changeOf({ tasks: [task(more)] }, calendar, { id: 'a', kind, days });

describe('changeOf', () => {
  it('moves a start by whole days, on to a working day', () => {
    expect(pulled('start', 2)).toEqual({ taskId: 'a', start: '2027-03-09' });
    expect(pulled('start', 5)).toEqual({ taskId: 'a', start: '2027-03-14' });
    expect(pulled('start', 5, { mode: 'manual' })).toEqual({ taskId: 'a', start: '2027-03-14' });
  });
  it('changes a length, to a working day at least', () => {
    expect(pulled('length', 3)).toEqual({ taskId: 'a', duration: 6 });
    expect(pulled('length', -30)).toEqual({ taskId: 'a', duration: 1 });
  });
  it('asks nothing where nothing would change', () => {
    expect(pulled('start', 0)).toBeNull();
    expect(pulled('length', 1)).toBeNull();
    expect(pulled('length', 4, { milestone: true })).toBeNull();
    expect(changeOf({ tasks: [task()] }, calendar, { id: 'a', kind: 'link', to: 'b' })).toBeNull();
  });
  it('leaves alone what has its days from its pieces, its sprint or the past', () => {
    expect(canPull(task({ summary: true }))).toBe(false);
    expect(canPull(task({ sprintDated: true }))).toBe(false);
    expect(canPull(task({ status: 'done' }))).toBe(false);
    expect(canPull(task({ milestone: true, delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' } }))).toBe(false);
  });
});

describe('stepped, a working day at a time', () => {
  const step = (kind: 'start' | 'length', from: number, by: 1 | -1, more: Partial<PlanTask> = {}, holidays: string[] = []) => stepped({ tasks: [task(more)] }, createCalendar({ workingWeekdays: [0, 1, 2, 3, 4], holidays }), 'a', kind, from, by);

  it('goes on from where the last press left it, over the days off in one press', () => {
    expect(step('start', 0, 1)).toEqual({ id: 'a', kind: 'start', days: 1 });
    // From Thursday to Sunday, which is there already on Friday.
    expect(changeOf({ tasks: [task()] }, calendar, step('start', 4, 1)!)).toEqual({ taskId: 'a', start: '2027-03-14' });
    const eid = ['2027-03-14', '2027-03-15', '2027-03-16', '2027-03-17', '2027-03-18'];
    expect(changeOf({ tasks: [task()] }, createCalendar({ workingWeekdays: [0, 1, 2, 3, 4], holidays: eid }), step('start', 4, 1, {}, eid)!)).toEqual({ taskId: 'a', start: '2027-03-21' });
  });

  it('back to the day it began on is no change', () => {
    expect(changeOf({ tasks: [task()] }, calendar, step('start', 1, -1)!)).toBeNull();
  });

  it('stops at one day of length, and where a row has no days of its own', () => {
    expect(changeOf({ tasks: [task()] }, calendar, step('length', 0, -1)!)).toEqual({ taskId: 'a', duration: 4 });
    expect(step('length', -4, -1)).toBeNull();
    expect(step('length', 0, 1, { milestone: true })).toBeNull();
  });
});

it('a row without days of its own says what gives it them', () => {
  expect([fixedBy(task({ summary: true })), fixedBy(task({ sprintDated: true })), fixedBy(task({ inSprints: true, summary: true })), fixedBy(task())]).toEqual(['phase', 'sprint', 'sprint', null]);
});
