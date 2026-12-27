import { describe, expect, it } from 'vitest';
import { benefitTimeline, type TimelineOf } from './benefitTimeline';
import { nextPeriodEnd } from './benefits';

const TODAY = '2027-03-10';
const calls: TimelineOf = {
  every: 'month',
  baseline: { for: '2026-09-30', value: '4200' },
  measured: [
    { for: '2026-11-30', value: '3900' },
    { for: '2026-12-31', value: '3100' },
    { for: '2027-01-31', value: '2600' },
    { for: '2027-02-28', value: '2350' },
  ],
  startedOn: '2026-11-03',
  targetDate: '2027-04-30',
  closed: false,
};
const said = (of: TimelineOf, today = TODAY) => benefitTimeline(of, today).places.map((place) => `${place.for.slice(2, 7)} ${place.kind}${place.count ? ` ${place.count}` : ''}`);
/** So many months of values from one on. */
const months = (from: string, count: number) => {
  const out = [{ for: from, value: '100' }];
  while (out.length < count) out.push({ for: nextPeriodEnd('month', out.at(-1)!.for), value: '100' });
  return out;
};

describe('a benefit’s timeline', () => {
  it('keeps the place of every month, with a value or without, to the month of the target', () => {
    expect(said(calls)).toEqual(['26-09 before', '26-10 empty', '26-11 value', '26-12 value', '27-01 value', '27-02 value', '27-03 next', '27-04 target']);
    const { places, startsAfter } = benefitTimeline(calls, TODAY);
    expect(startsAfter).toBe(2);
    expect(places[6]).toEqual({ kind: 'next', for: '2027-03-31', from: '2027-04-01' });
  });

  it('says which months ended without a value', () => {
    expect(said({ ...calls, measured: calls.measured.slice(0, 2) })).toEqual(['26-09 before', '26-10 empty', '26-11 value', '26-12 value', '27-01 due', '27-02 due', '27-03 next', '27-04 target']);
  });

  it('ends at the last value once a verdict has closed it', () => {
    expect(said({ ...calls, closed: true })).toEqual(['26-09 before', '26-10 empty', '26-11 value', '26-12 value', '27-01 value', '27-02 value']);
  });

  it('stands a target’s month on its value once it has one, and goes past it', () => {
    expect(said({ ...calls, targetDate: '2026-12-31' }).slice(-3)).toEqual(['27-01 value', '27-02 value', '27-03 next']);
  });

  it('counts a long stretch with nothing in it as one place', () => {
    expect(said({ ...calls, targetDate: '2028-12-31' }).slice(-3)).toEqual(['27-03 next', '27-04 gap 20', '28-12 target']);
    expect(said({ ...calls, measured: [], startedOn: null })).toEqual(['26-09 before', '26-10 gap 6', '27-04 target']);
  });

  it('keeps the last values and counts the earlier ones where there is no room for all', () => {
    const long = benefitTimeline({ ...calls, measured: months('2025-01-31', 26), baseline: { for: '2024-12-31', value: '100' }, startedOn: '2025-01-05' }, TODAY);
    expect(long.places).toHaveLength(13);
    expect(long.places[1]).toMatchObject({ kind: 'earlier', count: 17 });
    expect(long.places.filter(({ kind }) => kind === 'value')).toHaveLength(9);
    expect(long.startsAfter).toBe(1);
  });

  it('reads quarters by their last day', () => {
    const quarters = { ...calls, every: 'quarter', measured: [{ for: '2026-12-31', value: '9' }], targetDate: '2027-08-31' } as const;
    expect(said(quarters)).toEqual(['26-09 before', '26-12 value', '27-03 next', '27-06 empty', '27-09 target']);
  });

  it('gives values with days of their own no empty places', () => {
    const days = { ...calls, every: 'recorded', measured: [{ for: '2026-11-12', value: '9' }, { for: '2027-02-02', value: '8' }] } as const;
    expect(said(days)).toEqual(['26-09 before', '26-11 value', '27-02 value', '27-04 target']);
  });

  it('marks the day it went live, days before the acceptance that measuring starts from', () => {
    const after = (liveOn: string | null, startedOn = calls.startedOn) => benefitTimeline({ ...calls, startedOn, liveOn }, TODAY).startsAfter;
    // Late in October stands at October's end, where measuring from 3 November stands too; early in it, before October.
    expect([after('2026-10-28'), after(null)]).toEqual([2, 2]);
    expect(after('2026-10-05')).toBe(1);
    // A day in the first month that is measured never stands after that month.
    expect(after('2026-11-28', '2026-11-28')).toBe(2);
  });

  it('is nothing while nothing is recorded', () => {
    expect(benefitTimeline({ ...calls, baseline: null, measured: [] }, TODAY)).toEqual({ places: [], startsAfter: null });
  });
});
