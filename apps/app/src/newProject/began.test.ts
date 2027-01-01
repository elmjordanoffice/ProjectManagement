import { describe, expect, it } from 'vitest';
import { beganOf } from './began';

const TODAY = '2027-03-10';
const made = { id: 'p', name: 'Rimal clinic, second floor', already: false };
const dates = { startsOn: '2027-03-01', finishesOn: '2027-08-30' };
const day = (on: string) => ({ on, places: [], said: null });
const open = (on: string | null) => ({ written: 'end of September 2027', because: 'no_day' as const, either: null, on, places: [] });

describe('what Today opens with once a project was started', () => {
  it('is its two days, the contract’s own between them, and how many of those are still open', () => {
    const kept = { days: ['2027-03-01', '2027-04-21', '2027-04-21', '2027-07-18', '2027-08-30', '2027-09-30'].map(day), open: [open(null), open('2027-05-04')] };
    expect(beganOf(made, dates, kept, TODAY)).toEqual({ id: 'p', name: made.name, start: '2027-03-01', finish: '2027-08-30', on: ['2027-04-21', '2027-07-18'], open: 1 });
  });

  it('is its last day alone where the first isn’t set', () => {
    expect(beganOf(made, { ...dates, startsOn: null }, null, TODAY)).toMatchObject({ start: null, finish: '2027-08-30', on: [], open: 0 });
  });

  it('is nothing without a last day, once that has passed, and for a project that was there already', () => {
    expect(beganOf(made, { ...dates, finishesOn: null }, null, TODAY)).toBeNull();
    expect(beganOf(made, { ...dates, finishesOn: TODAY }, null, TODAY)).toBeNull();
    expect(beganOf({ ...made, already: true }, dates, null, TODAY)).toBeNull();
  });
});
