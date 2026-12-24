import { describe, expect, it } from 'vitest';
import { costMonths } from './costMonths';

const cost = (incurredOn: string, amountMinor: string) => ({ incurredOn, amountMinor });
const COSTS = [cost('2027-02-28', '19200000'), cost('2027-01-31', '9600000'), cost('2027-01-15', '11850000')];

describe('costs month by month', () => {
  it('adds up each month, newest first, a credit taking away', () => {
    const { months } = costMonths([...COSTS, cost('2027-01-10', '-50000')], { today: '2027-03-10' });
    expect(months.map(({ month, totalMinor, costs }) => [month, totalMinor, costs.length])).toEqual([
      ['2027-02', 19_200_000n, 1],
      ['2027-01', 21_400_000n, 3],
    ]);
  });

  it('waits for the months since the newest cost, this one with them', () => {
    expect(costMonths(COSTS, { today: '2027-03-10' }).awaited).toEqual({ from: '2027-03', to: '2027-03' });
    expect(costMonths(COSTS, { today: '2027-06-01' }).awaited).toEqual({ from: '2027-03', to: '2027-06' });
    expect(costMonths([cost('2026-12-04', '1')], { today: '2027-01-02' }).awaited).toEqual({ from: '2027-01', to: '2027-01' });
  });

  it('waits for nothing in the month of the newest cost, before the first cost, and once the project is finished', () => {
    expect(costMonths(COSTS, { today: '2027-02-28' }).awaited).toBeNull();
    expect(costMonths(COSTS, { today: '2027-01-20' }).awaited).toBeNull();
    expect(costMonths([], { today: '2027-03-10' })).toEqual({ months: [], awaited: null });
    expect(costMonths(COSTS, { today: '2027-06-01', finished: true }).awaited).toBeNull();
  });
});
