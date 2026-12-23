import { createCalendar } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import type { PlanTask } from '../plan/data';
import { canPull, changeOf } from './pull';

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
