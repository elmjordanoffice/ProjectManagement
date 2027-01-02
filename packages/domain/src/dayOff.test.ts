import { describe, expect, it } from 'vitest';
import { dayOffBehind, dayOffOf, fromOwnDay } from './dayOff';
import { saudiCalendar } from './test/saudiCalendar';

// Sunday to Thursday, with Wednesday 24 March 2027 off.
const cal = saudiCalendar(['2027-03-24']);

describe('a contract date on a day off', () => {
  it('is due by the last working day before it', () => {
    expect(dayOffOf('2027-05-15', cal)).toEqual({ on: '2027-05-15', by: '2027-05-13', holiday: false });
    expect(dayOffOf('2027-03-24', cal)).toEqual({ on: '2027-03-24', by: '2027-03-23', holiday: true });
    expect(dayOffOf('2027-05-13', cal)).toBeNull();
  });

  it('is counted from by what names it, while lateness counts from the working day before', () => {
    const off = dayOffOf('2027-05-15', cal);
    expect([7, 2, 0, -3].map((late) => fromOwnDay(late, '2027-05-13', off))).toEqual([5, 0, -2, -5]);
    expect(fromOwnDay(7, '2027-05-13')).toBe(7);
  });

  it('is found behind the working day the Schedule carries, in what the clause writes', () => {
    expect(dayOffBehind('2027-05-13', ['2027-05-15'], cal)).toEqual({ on: '2027-05-15', by: '2027-05-13', holiday: false });
    // The clause writes the day itself, another day off, a working day, or nothing.
    expect(dayOffBehind('2027-05-13', ['2027-05-15', '2027-05-13'], cal)).toBeNull();
    expect(dayOffBehind('2027-05-13', ['2027-05-22'], cal)).toBeNull();
    expect(dayOffBehind('2027-05-13', ['2027-05-16'], cal)).toBeNull();
    expect(dayOffBehind('2027-05-13', [], cal)).toBeNull();
    // A Schedule that carries the day off itself.
    expect(dayOffBehind('2027-05-15', ['2027-05-15'], cal)).toEqual({ on: '2027-05-15', by: '2027-05-13', holiday: false });
  });
});
