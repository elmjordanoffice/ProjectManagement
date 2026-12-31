import { describe, expect, it } from 'vitest';
import { logDays, shared } from './logDays';

const did = (id: number, on: string, task: string, by = 'Layla') => ({ id, on, task, by });

describe('the days of what Deputy did', () => {
  it('keeps the newest first, and puts several of one kind on one day together', () => {
    const log = [did(6, '2027-03-10', 'draft_report'), did(5, '2027-03-08', 'challenge_plan'), did(4, '2027-03-08', 'draft_plan'), did(3, '2027-03-08', 'challenge_plan'), did(2, '2027-03-07', 'challenge_plan')];
    expect(logDays(log).map(({ on, did: kinds }) => [on, kinds.map((some) => some.map((a) => a.id))])).toEqual([
      ['2027-03-10', [[6]]],
      ['2027-03-08', [[5, 3], [4]]],
      ['2027-03-07', [[2]]],
    ]);
    expect(logDays([])).toEqual([]);
  });

  it('says of several only what is true of each', () => {
    const two = [did(1, '2027-03-08', 'draft_plan'), did(2, '2027-03-08', 'draft_plan')];
    expect(shared(two, (a) => a.by)).toBe('Layla');
    expect(shared([...two, did(3, '2027-03-08', 'draft_plan', 'Hana')], (a) => a.by)).toBeNull();
    expect(shared([], () => 'Layla')).toBeNull();
  });
});
