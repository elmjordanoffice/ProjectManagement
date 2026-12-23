import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { SAUDI_WEEK, createCalendar } from '@almodeer/schedule';
import type { PlanTask } from './data';
import { agreedDate, dueParts, landingPatch, taskDates } from './due';
import { weekStart } from './format';

const words = en.tasks;

const TODAY = '2027-03-10';

describe('"Due" is the agreed date and "planned" is the plan’s', () => {
  const said = (parts: ReturnType<typeof dueParts>) => parts.map((p) => (typeof p === 'object' && p ? p.text : p));

  it('the agreed date is the one rule’s due date, and nothing where only the plan gives one', () => {
    expect(agreedDate({ due: '2027-03-07', dueSource: 'deadline' })).toBe('2027-03-07');
    expect(agreedDate({ due: '2027-02-28', dueSource: 'baseline' })).toBe('2027-02-28');
    expect(agreedDate({ due: '2027-02-28', dueSource: 'plan' })).toBeNull();
    expect(agreedDate({ due: null, dueSource: null })).toBeNull();
  });

  it('shows both on one line when they differ, with the planned date in red only when it is later', () => {
    expect(dueParts('en', words, { due: '2027-04-18', planned: '2027-04-25', today: TODAY, overdue: false })).toEqual([
      { text: 'Due 18 Apr', late: false },
      { text: 'planned 25 Apr', late: true },
    ]);
    expect(dueParts('en', words, { due: '2027-04-25', planned: '2027-04-18', today: TODAY, overdue: false })).toEqual([
      { text: 'Due 25 Apr', late: false },
      { text: 'planned 18 Apr', late: false },
    ]);
  });

  it('shows "Due" alone when the dates agree, "Planned" alone when nothing was agreed, and the due date in red once it has passed', () => {
    expect(dueParts('en', words, { due: '2027-04-18', planned: '2027-04-18', today: TODAY, overdue: false })).toEqual([{ text: 'Due 18 Apr', late: false }]);
    expect(dueParts('en', words, { due: null, planned: '2027-04-25', today: TODAY, overdue: false })).toEqual([{ text: 'Planned 25 Apr', late: false }]);
    expect(dueParts('en', words, { due: '2027-02-28', planned: '2027-02-28', today: TODAY, overdue: true })).toEqual([{ text: 'Due 28 Feb', late: true }]);
  });

  it('gives both of the contract’s dates while neither is settled, never one of them as the date', () => {
    const release = { due: '2027-06-15', other: '2027-06-22', planned: '2027-06-17', today: TODAY, overdue: false };
    const plain = (parts: ReturnType<typeof dueParts>) => said(parts).map((x) => String(x).replace(/\u00a0/g, ' '));
    expect(plain(dueParts('en', words, release))).toEqual(['Due 15 Jun or 22 Jun; the contract gives two dates', 'planned 17 Jun']);
    expect(plain(dueParts('ar', ar.tasks, release))[0]).toBe('الاستحقاق 15 يونيو أو 22 يونيو؛ وفي العقد موعدان');
    expect(plain(dueParts('en', words, { ...release, other: null }))[0]).toBe('Due 15 Jun');
    const row = { id: 't', due: '2027-06-15', dueSource: 'deadline', deadlines: [{ date: '2027-06-15', source: 'Clause 4.3' }, { date: '2027-06-22', source: 'Annex B, M4' }], finish: '2027-06-15', status: 'not_started', late: false, doneOn: null };
    expect(plain(taskDates('en', en, { today: TODAY, keyDate: null }, row as unknown as PlanTask))).toEqual(['Due 15 Jun or 22 Jun; the contract gives two dates']);
  });

  it('says a planned day that has passed with the work undone as what it was, never as if it were coming', () => {
    const design = { due: '2027-03-07', planned: '2027-02-28', today: TODAY, overdue: true };
    expect(dueParts('en', words, design)).toEqual([
      { text: 'Due 7 Mar', late: true },
      { text: 'was planned for 28 Feb', late: false },
    ]);
    expect(dueParts('en', en.commitments, { ...design, due: null })).toEqual([{ text: 'Was planned for 28 Feb', late: true }]);
    expect(said(dueParts('ar', ar.tasks, design))).toEqual(['الاستحقاق 7 مارس', 'كان المخطط 28 فبراير']);
    // Today is still to come.
    expect(said(dueParts('en', words, { ...design, planned: TODAY }))).toEqual(['Due 7 Mar', 'planned 10 Mar']);
  });

  it('says no planned day of what is done, or of the key date', () => {
    expect(said(dueParts('en', words, { due: '2027-03-07', planned: '2027-02-28', today: TODAY, overdue: false, done: true }))).toEqual(['Due 7 Mar']);
    expect(said(dueParts('en', words, { due: null, planned: '2027-01-17', today: TODAY, overdue: false, done: true, doneOn: '2027-01-21' }))).toEqual([expect.stringMatching(/^Done 21\sJan$/)]);
    expect(dueParts('en', words, { due: null, planned: '2027-01-17', today: TODAY, overdue: false, done: true, doneOn: null })).toEqual([]);
    expect(said(dueParts('en', words, { due: '2027-08-31', planned: '2027-08-22', today: TODAY, overdue: false, key: true }))).toEqual(['Due 31 Aug']);
  });

  it('says a milestone delivered and waiting for its party, in place of the plan’s own day', () => {
    const m2 = { due: '2027-03-07', planned: '2027-04-04', today: TODAY, overdue: false, delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' as const } };
    const plain = (parts: ReturnType<typeof dueParts>) => said(parts).map((x) => String(x).replace(/\u00a0/g, ' '));
    expect(plain(dueParts('en', words, m2))).toEqual(['Due 7 Mar', 'Delivered on 10 Mar, 3 days after its date, waiting for the client']);
    expect(plain(dueParts('ar', ar.tasks, m2))).toEqual(['الاستحقاق 7 مارس', 'سُلِّم في 10 مارس، بعد موعده بـ3 أيام، وهو بانتظار العميل']);
  });

  it('reads in Arabic with Western digits', () => {
    expect(said(dueParts('ar', ar.tasks, { due: '2027-04-18', planned: '2027-04-25', today: TODAY, overdue: false }))).toEqual(['الاستحقاق 18 أبريل', 'المخطط 25 أبريل']);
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
