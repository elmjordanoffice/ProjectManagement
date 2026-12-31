import { describe, expect, it } from 'vitest';
import { dateEffect } from './effect';

const row = (id: string, start: string, finish: string, summary = false) => ({ id, start, finish, summary });

const now = [row('phase', '2027-03-01', '2027-03-26', true), row('a', '2027-03-01', '2027-03-05'), row('b', '2027-03-08', '2027-03-12'), row('go', '2027-03-26', '2027-03-26')];
const key = { taskId: 'go', name: 'Go-live', deadline: '2027-03-31', planned: '2027-03-26' };

describe('dateEffect', () => {
  it('counts the other tasks that move, leaving out the task itself and summaries', () => {
    const after = [row('phase', '2027-03-01', '2027-03-29', true), row('a', '2027-03-01', '2027-03-08'), row('b', '2027-03-09', '2027-03-15'), row('go', '2027-03-26', '2027-03-26')];
    expect(dateEffect(now, after, 'a', key)).toEqual({ moved: 1, key: { name: 'Go-live', date: '2027-03-26', moves: false, late: false } });
  });

  it('says where the key date lands when it moves, and whether past its agreed date', () => {
    const after = [row('phase', '2027-03-01', '2027-04-02', true), row('a', '2027-03-01', '2027-03-12'), row('b', '2027-03-15', '2027-03-19'), row('go', '2027-04-02', '2027-04-02')];
    expect(dateEffect(now, after, 'a', key)).toEqual({ moved: 2, key: { name: 'Go-live', date: '2027-04-02', moves: true, late: true } });
  });

  it('has no key date to speak of when the plan has none', () => {
    expect(dateEffect(now, now, 'a', null)).toEqual({ moved: 0, key: null });
  });
});
