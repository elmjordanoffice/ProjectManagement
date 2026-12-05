import { describe, expect, it } from 'vitest';
import { localDate, positionIn, timeline } from './timeline';

describe('timeline', () => {
  it('counts the days until a project starts', () => {
    expect(timeline('2027-01-10', '2027-08-31', '2026-12-05')).toEqual({
      state: 'before',
      days: 36,
      months: ['2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01', '2027-07-01', '2027-08-01'],
    });
  });

  it('counts the days left, including today, and the time used', () => {
    const t = timeline('2027-01-01', '2027-01-11', '2027-01-06');
    expect(t).toMatchObject({ state: 'during', days: 6, fraction: 0.5 });
    expect(timeline('2027-01-01', '2027-01-11', '2027-01-11')).toMatchObject({ state: 'during', days: 1, fraction: 1 });
  });

  it('counts the days past the planned finish', () => {
    expect(timeline('2027-01-01', '2027-01-11', '2027-01-14')).toMatchObject({ state: 'after', days: 3 });
  });

  it('says nothing without both dates', () => {
    expect(timeline(null, '2027-01-11', '2027-01-01')).toEqual({ state: 'unset' });
  });

  it('spreads month marks over a long project', () => {
    const t = timeline('2027-01-15', '2029-12-20', '2027-01-01');
    expect(t.state === 'before' && t.months).toEqual(expect.arrayContaining(['2027-01-01', '2029-12-01']));
    expect(t.state === 'before' && t.months.length).toBe(8);
  });

  it('places a date along the span', () => {
    expect(positionIn('2027-01-01', '2027-01-11', '2027-01-06')).toBe(0.5);
    expect(positionIn('2027-01-01', '2027-01-11', '2026-12-01')).toBe(0);
  });

  it('reads today from the local clock', () => {
    expect(localDate(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05');
  });
});
