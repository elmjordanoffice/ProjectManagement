import { describe, expect, it } from 'vitest';
import { releasingMilestone, undatedBy } from './contractBrief';

const PLAN = ['Project kick-off', 'Solution design accepted', 'Integration complete', 'Release for user acceptance testing', 'User acceptance testing complete', 'Go-live'].map((name) => ({ name }));

describe('the milestone that releases a share of the fee', () => {
  it('is the one the trigger names, or comes nearest to', () => {
    expect(releasingMilestone('Go-live', PLAN)?.name).toBe('Go-live');
    expect(releasingMilestone('Acceptance of the release for user acceptance testing', PLAN)?.name).toBe('Release for user acceptance testing');
    expect(releasingMilestone('Acceptance of the solution design document', PLAN)?.name).toBe('Solution design accepted');
  });

  it('is nobody’s guess: a trigger that names none has none', () => {
    expect(releasingMilestone('Signature', PLAN)).toBeNull();
    expect(releasingMilestone('End of the warranty period', PLAN)).toBeNull();
  });
});

describe('what would date a promise', () => {
  const day = { on: '2027-01-17', candidates: null };
  it('is its own words where they give one day, and something else where they give two', () => {
    expect(undatedBy({ mode: 'once' }, day)).toBe('words');
    const two = [{ date: '2027-06-15' }, { date: '2027-06-22' }].map((c) => ({ ...c, clause: null, document: null, nonWorking: false }));
    expect(undatedBy({ mode: 'once' }, { on: '2027-06-15', candidates: two })).toBe('waits');
  });

  it('is what comes first where the words give none', () => {
    expect(undatedBy({ mode: 'repeats' }, null)).toBe('waits');
    expect(undatedBy({ mode: 'on_event', event: 'delivery' }, null)).toBe('waits');
    expect(undatedBy({ mode: 'once', offset: { n: 10, unit: 'working_days', direction: 'before' } }, null)).toBe('waits');
    expect(undatedBy({}, null)).toBe('bare');
  });

  it('is nothing for what always holds', () => {
    expect(undatedBy({ mode: 'ongoing' }, null)).toBe('always');
    expect(undatedBy({ mode: 'on_event', event: 'other' }, null)).toBe('always');
  });
});
