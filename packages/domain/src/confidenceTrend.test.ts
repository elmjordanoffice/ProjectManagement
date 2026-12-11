import { describe, expect, it } from 'vitest';
import { atRiskOn, atRiskSeries, confidenceTrend, weekOf, weekStartOf, type TrendCommitment } from './confidenceTrend';
import { planId, SEED_IDS, seedCommitments as commitmentsOf, seedProject } from './test/seedProject';

describe("the project's confidence trend", () => {
  it('draws no line on the seed: 5 check-ins over 2 weeks (section 5.5)', async () => {
    const seed = await seedProject();
    const trend = confidenceTrend({ today: seed.plan.today, weekStartsOn: weekStartOf([0, 1, 2, 3, 4]), commitments: commitmentsOf(seed) });
    expect(trend).toEqual({ checkins: 5, weeks: 2, enough: false, points: [] });
  });

  it("draws one point a week once Dana Yassin's answer, still at risk, lands in a third week: 0, 0, 1 and 1 (section 1, item 16)", async () => {
    const seed = await seedProject();
    const dana = { taskId: planId('ux'), personId: SEED_IDS.people.dana, confidence: 'at_risk' as const, percent: null, checkedOn: '2027-03-10' };
    const trend = confidenceTrend({ today: seed.plan.today, weekStartsOn: 0, commitments: commitmentsOf(seed, [dana]) });
    expect(trend).toEqual({
      checkins: 6,
      weeks: 3,
      enough: true,
      points: [
        { weekOf: '2027-02-14', count: 0 },
        { weekOf: '2027-02-21', count: 0 },
        { weekOf: '2027-02-28', count: 1 },
        { weekOf: '2027-03-07', count: 1 },
      ],
    });
    // Counts and weeks only: no person, task or check-in.
    expect(JSON.stringify(trend)).not.toMatch(/person|01a2309e|ux/);
  });

  it("reads a commitment's lowest owner, each by their latest answer, ordered within a day", () => {
    const shared: TrendCommitment = {
      doneOn: null,
      checkins: [
        { owner: 'a', on: '2027-03-01', confidence: 'sure' },
        { owner: 'b', on: '2027-03-02', at: '2027-03-02T08:00:00Z', confidence: 'will_miss' },
        { owner: 'b', on: '2027-03-02', at: '2027-03-02T09:00:00Z', confidence: 'likely' },
        { owner: 'a', on: '2027-03-04', confidence: 'at_risk' },
      ],
    };
    expect(atRiskOn([shared], '2027-03-01')).toBe(0);
    expect(atRiskOn([shared], '2027-03-03')).toBe(0);
    expect(atRiskOn([shared], '2027-03-04')).toBe(1);
    // Done on 7 March: no longer at risk from that day.
    expect(atRiskOn([{ ...shared, doneOn: '2027-03-07' }], '2027-03-07')).toBe(0);
    expect(atRiskSeries([{ ...shared, doneOn: '2027-03-07' }], '2027-03-31')).toEqual([
      { from: '2027-03-01', count: 0 },
      { from: '2027-03-04', count: 1 },
      { from: '2027-03-07', count: 0 },
    ]);
  });

  it('starts the week on the first working day after a day off', () => {
    expect(weekStartOf([0, 1, 2, 3, 4])).toBe(0);
    expect(weekStartOf([1, 2, 3, 4, 5])).toBe(1);
    expect(weekStartOf([6, 0, 1, 2, 3])).toBe(6);
    expect(weekOf('2027-03-10', 0)).toBe('2027-03-07');
    expect(weekOf('2027-03-07', 0)).toBe('2027-03-07');
    expect(weekOf('2027-03-07', 1)).toBe('2027-03-01');
  });
});
