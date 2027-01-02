import { describe, expect, it } from 'vitest';
import { asksForDate, promisesClosureReport, releasingMilestone, undatedBy } from './contractBrief';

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

describe('a promise that asks for a date', () => {
  const promise = (of: Partial<Parameters<typeof asksForDate>[0]>) => asksForDate({ by: 'bare', twice: false, mode: null, doneOn: null, ...of });
  it('is one whose day a person takes or chooses', () => {
    expect([promise({ by: 'words', mode: 'once' }), promise({ by: 'bare' }), promise({ by: 'waits', twice: true, mode: 'once' }), promise({ by: 'waits', mode: 'repeats' })]).toEqual([true, true, true, true]);
  });

  it('is not one that waits for an event, always holds, or was kept', () => {
    expect(promise({ by: 'waits', mode: 'on_event' })).toBe(false);
    // "Within ten working days of the Supplier's request".
    expect(promise({ by: 'waits', mode: 'once' })).toBe(false);
    expect(promise({ by: 'always', mode: 'ongoing' })).toBe(false);
    expect([promise({ doneOn: '2026-11-26' }), promise({ by: 'words', mode: 'once', doneOn: '2027-03-10' })]).toEqual([false, false]);
  });

  it('knows a promise of ours to give the report that closes the project by its words', () => {
    const report = (description: string, of = {}) => promisesClosureReport({ kind: 'report', owedBy: 'supplier', recurrence: null, description, ...of });
    expect(['Send the Customer a milestone and closure report', 'A final report on the project', 'إرسال تقرير الإغلاق إلى العميل', 'تسليم التقرير الختامي'].map((d) => report(d))).toEqual([true, true, true, true]);
    expect([report('Monthly progress report'), report('Close the report of defects'), report('The closure report', { owedBy: 'client' }), report('A closing report of each month', { recurrence: 'Monthly' }), report('Closure report', { kind: 'approval' })]).toEqual([false, false, false, false, false]);
  });
});
