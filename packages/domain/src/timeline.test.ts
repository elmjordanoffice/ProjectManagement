import { describe, expect, it } from 'vitest';
import { monthMarks, positionIn, timeline } from './timeline';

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
});

describe('where the months stand under the project’s track', () => {
  it('puts each month where its first day falls, as the other marks are', () => {
    const { months } = timeline('2027-01-10', '2027-08-31', '2027-03-10') as { months: string[] };
    const marks = monthMarks('2027-01-10', '2027-08-31', months);
    expect(marks.map((m) => m.month)).toEqual(['2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01', '2027-07-01', '2027-08-01']);
    for (const m of marks) expect(m.at).toBe(positionIn('2027-01-10', '2027-08-31', m.month));
    // Today, 10 March, stands after March and before April.
    const today = positionIn('2027-01-10', '2027-08-31', '2027-03-10');
    expect(marks[2]!.at).toBeLessThan(today);
    expect(marks[3]!.at).toBeGreaterThan(today);
  });

  it('leaves out a name that the next one, or the end of the track, would run into', () => {
    expect(monthMarks('2027-01-30', '2027-06-30', ['2027-01-01', '2027-02-01', '2027-03-01']).map((m) => m.month)).toEqual(['2027-02-01', '2027-03-01']);
    expect(monthMarks('2027-01-10', '2027-06-02', ['2027-01-01', '2027-05-01', '2027-06-01']).map((m) => m.month)).toEqual(['2027-01-01', '2027-05-01']);
  });
});
