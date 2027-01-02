import { describe, expect, it } from 'vitest';
import type { Lane } from './contract';
import { blend, seenBefore, shareOf } from './shares';

const time: Lane = { kind: 'time', start: '2027-01-10', today: '2027-03-10', due: { on: '2027-08-31' }, lands: { plan: '2027-09-26', pace: '2027-12-08' } };
const money: Lane = { kind: 'money', currency: 'SAR', digits: 2, budget: '360000000', spent: '40650000', spentTo: '2027-02-28', lands: { plan: '363210000', pace: '390865385' } };
const work: Lane = { kind: 'work', currency: 'SAR', digits: 2, whole: '360000000', done: '37440000' };

describe('the shares of a promise', () => {
  it('are days of its days, money of its budget and work of all the work', () => {
    expect(shareOf(time)).toEqual({ used: 59 / 233, plan: 259 / 233, pace: 332 / 233 });
    expect(shareOf(money)).toEqual({ used: 0.112916666666666664, plan: 1.008916666666666667, pace: 390865385 / 360000000 });
    expect(shareOf(work)).toEqual({ used: 0.104, plan: null, pace: null });
  });

  it('are of the time to the contract’s own day, a day off or not', () => {
    expect(shareOf({ ...time, due: { on: '2027-08-26', off: { on: '2027-08-31', by: '2027-08-26', holiday: true } } })).toEqual(shareOf(time));
  });

  it('have no landing before there is a forecast, and none used before the start', () => {
    expect(shareOf({ ...time, today: '2027-01-08', lands: { plan: null, pace: null } })).toEqual({ used: 0, plan: null, pace: null });
  });

  it('travel from what the person saw, and a lane or a landing that is new is simply there', () => {
    const before = seenBefore([time, money], [{ ...time, today: '2027-02-10', lands: { plan: '2027-09-26', pace: null } }]);
    const to = [time, money].map(shareOf);
    expect(before).toEqual([{ used: 31 / 233, plan: 259 / 233, pace: null }, shareOf(money)]);
    const [half] = blend(before, to, 0.5);
    expect(half!.used).toBeCloseTo(45 / 233);
    expect([half!.plan, half!.pace]).toEqual([259 / 233, 332 / 233]);
    expect(blend(before, to, 1)).toEqual(to);
  });
});
