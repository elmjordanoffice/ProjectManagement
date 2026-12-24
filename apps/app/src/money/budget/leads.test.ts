import { budgetForecast } from '@almodeer/domain';
import { describe, expect, it } from 'vitest';
import type { BudgetSeen } from './contract';
import { leads, monthsBehind } from './leads';

/** A budget of 1,000 with work worth `earned` done for `spent`, its last cost on `costsTo`. */
function seen({ lines = 1, spent = 100, earned = 100, costsTo = '2027-02-28' as string | null, today = '2027-03-10', readOnly = false, finished = false } = {}): BudgetSeen {
  const costs = costsTo ? [{ id: 'c', incurredOn: costsTo, amountMinor: String(spent) }] : [];
  return {
    page: { costs } as unknown as BudgetSeen['page'],
    forecast: budgetForecast({ lines, plannedMinor: 1000n, spentMinor: BigInt(costsTo ? spent : 0), earnedMinor: BigInt(earned), costs: costs.length, costsTo, digits: 0 }),
    today,
    finished,
    readOnly,
  };
}

describe('what leads Budget', () => {
  it('is that the cost ends over the budget, before anything else', () => {
    expect(leads(seen({ spent: 120 }))).toBe('over');
    expect(leads(seen({ spent: 120, today: '2027-05-10' }))).toBe('over');
    expect(leads(seen({ spent: 120, readOnly: true }))).toBe('over');
  });

  it('is what has to be entered first where there is no budget, or no cost', () => {
    expect(leads(seen({ lines: 0, costsTo: null }))).toBe('begin');
    expect(leads(seen({ costsTo: null }))).toBe('costs');
  });

  it('is a month that is over and has no costs, and never the month that runs', () => {
    expect(leads(seen())).toBeNull();
    expect(monthsBehind(seen({ today: '2027-04-01' }))).toEqual({ from: '2027-03', to: '2027-03' });
    expect(leads(seen({ today: '2027-04-01' }))).toBe('behind');
    expect(monthsBehind(seen({ costsTo: '2026-11-30', today: '2027-03-10' }))).toEqual({ from: '2026-12', to: '2027-02' });
  });

  it('asks nothing of an archived project, and no more costs of one that is live', () => {
    expect(leads(seen({ readOnly: true, today: '2027-05-10' }))).toBeNull();
    expect(leads(seen({ lines: 0, costsTo: null, readOnly: true }))).toBeNull();
    expect(leads(seen({ finished: true, today: '2027-05-10' }))).toBeNull();
  });
});
