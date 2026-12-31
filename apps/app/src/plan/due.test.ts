import { describe, expect, it } from 'vitest';
import { SAUDI_WEEK, createCalendar } from '@almodeer/schedule';
import { landingPatch } from './due';

describe('using the owner’s expected date in the plan', () => {
  const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: [] });

  it('moves a milestone to that day', () => {
    expect(landingPatch(calendar, { milestone: true, percentComplete: 0, start: '2027-02-28', duration: 0 }, '2027-03-24')).toEqual({ start: '2027-03-24' });
  });

  it('starts work not yet begun so it ends that day, keeping its length', () => {
    // Ten working days ending on Wednesday 24 March start on Thursday 11 March.
    expect(landingPatch(calendar, { milestone: false, percentComplete: 0, start: '2027-02-15', duration: 10 }, '2027-03-24')).toEqual({ start: '2027-03-11' });
  });

  it('keeps the start of work under way and runs it until that day, or the last working day before it', () => {
    expect(landingPatch(calendar, { milestone: false, percentComplete: 60, start: '2027-03-14', duration: 5 }, '2027-03-18')).toEqual({ duration: 5 });
    // Friday 19 March is not a working day: the work ends on Thursday 18 March.
    expect(landingPatch(calendar, { milestone: false, percentComplete: 60, start: '2027-03-14', duration: 5 }, '2027-03-19')).toEqual({ duration: 5 });
  });
});
