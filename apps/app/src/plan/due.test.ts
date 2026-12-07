import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { SAUDI_WEEK, createCalendar } from '@almodeer/schedule';
import { agreedDate, dueParts, landingPatch } from './due';
import { weekStart } from './format';

const words = en.tasks;

describe('"Due" is the agreed date and "planned" is the plan’s', () => {
  it('the agreed date is the contract deadline, else the baseline’s finish, else nothing', () => {
    expect(agreedDate({ deadline: '2027-03-07', baseline: { finish: '2027-02-28' } })).toBe('2027-03-07');
    expect(agreedDate({ deadline: null, baseline: { finish: '2027-02-28' } })).toBe('2027-02-28');
    expect(agreedDate({ deadline: null, baseline: null })).toBeNull();
  });

  it('shows both on one line when they differ, with the planned date in red only when it is later', () => {
    expect(dueParts('en', words, '2027-04-18', '2027-04-25', false)).toEqual([
      { text: 'Due 18 Apr', late: false },
      { text: 'planned 25 Apr', late: true },
    ]);
    expect(dueParts('en', words, '2027-04-25', '2027-04-18', false)).toEqual([
      { text: 'Due 25 Apr', late: false },
      { text: 'planned 18 Apr', late: false },
    ]);
  });

  it('shows "Due" alone when the dates agree, "Planned" alone when nothing was agreed, and the due date in red once it has passed', () => {
    expect(dueParts('en', words, '2027-04-18', '2027-04-18', false)).toEqual([{ text: 'Due 18 Apr', late: false }]);
    expect(dueParts('en', words, null, '2027-04-25', false)).toEqual([{ text: 'Planned 25 Apr', late: false }]);
    expect(dueParts('en', words, '2027-02-28', '2027-02-28', true)).toEqual([{ text: 'Due 28 Feb', late: true }]);
  });

  it('reads in Arabic with Western digits', () => {
    const parts = dueParts('ar', ar.tasks, '2027-04-18', '2027-04-25', false);
    expect(parts.map((p) => (typeof p === 'object' && p ? p.text : p))).toEqual(['الاستحقاق 18 أبريل', 'المخطط 25 أبريل']);
  });
});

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

describe('the week a prompt is put off for', () => {
  it('is the week from Sunday to Saturday, so it comes back the next Sunday', () => {
    expect(weekStart('2027-03-10')).toBe('2027-03-07');
    expect(weekStart('2027-03-07')).toBe('2027-03-07');
    expect(weekStart('2027-03-13')).toBe('2027-03-07');
    expect(weekStart('2027-03-14')).toBe('2027-03-14');
  });
});
