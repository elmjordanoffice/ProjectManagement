import { afterEach, describe, expect, it, vi } from 'vitest';
import { ar, en, intlTag } from '@almodeer/i18n';
import { SAUDI_WEEK, createCalendar } from '@almodeer/schedule';
import { dateTime, dayCompact, durationToFinish, linkLabel, names, parseLag, weekdayName } from './format';
import { makeScale, ticks } from './scale';

describe('how a link reads in words', () => {
  it('says how long the second task waits', () => {
    expect(linkLabel('en', en, { type: 'FS', lag: 2, lagUnit: 'd' })).toBe('Finish to start, wait 2 days');
    expect(linkLabel('en', en, { type: 'SS', lag: 50, lagUnit: '%' })).toBe('Start to start, wait 50%');
  });

  it('says a lead (a negative lag) is early, never a wait, in both languages', () => {
    expect(linkLabel('en', en, { type: 'FS', lag: -1, lagUnit: 'd' })).toBe('Finish to start, 1 day early');
    expect(linkLabel('en', en, { type: 'FF', lag: -3, lagUnit: 'd' })).toBe('Finish to finish, 3 days early');
    // Arabic's forms for one and two carry no number, so the wording itself has to say which way.
    expect(linkLabel('ar', ar, { type: 'FS', lag: -1, lagUnit: 'd' })).toBe('نهاية إلى بداية، والتبكير يوم واحد');
    expect(linkLabel('ar', ar, { type: 'FS', lag: -2, lagUnit: 'd' })).toBe('نهاية إلى بداية، والتبكير يومان');
    expect(linkLabel('ar', ar, { type: 'FS', lag: 2, lagUnit: 'd' })).toBe('نهاية إلى بداية، والانتظار يومان');
    for (const label of [linkLabel('en', en, { type: 'FS', lag: -1, lagUnit: 'd' }), linkLabel('ar', ar, { type: 'FS', lag: -2, lagUnit: 'd' })]) {
      expect(label).not.toMatch(new RegExp(`${en.plan.lag.toLowerCase()}|${ar.plan.lag}`));
    }
  });
});

describe('reading a lag as typed', () => {
  it('reads whole numbers, with a sign for a lead', () => {
    expect(parseLag('2')).toBe(2);
    expect(parseLag('+4')).toBe(4);
    expect(parseLag('-3')).toBe(-3);
    expect(parseLag('  ')).toBe(0);
  });

  it('reads Arabic-Indic digits, the typographic minus and the direction marks an Arabic keyboard adds', () => {
    expect(parseLag('٢')).toBe(2);
    expect(parseLag('-٢')).toBe(-2);
    expect(parseLag('‏-١٠')).toBe(-10);
    expect(parseLag('−5')).toBe(-5);
    expect(parseLag('۳')).toBe(3);
  });

  it('refuses anything else', () => {
    expect(parseLag('two')).toBeNull();
    expect(parseLag('1.5')).toBeNull();
    expect(parseLag('12345')).toBeNull();
    expect(parseLag('--2')).toBeNull();
  });
});

describe('the length a typed finish date gives', () => {
  // Sunday to Thursday, as in Saudi Arabia: Friday 12 and Saturday 13 March 2027 are the weekend.
  const calendar = createCalendar({ workingWeekdays: [...SAUDI_WEEK], holidays: [] });
  const start = '2027-03-07';

  it('counts the working days from the start to the finish, both included', () => {
    expect(durationToFinish(calendar, start, '2027-03-11')).toBe(5);
    expect(durationToFinish(calendar, start, '2027-03-07')).toBe(1);
  });

  it('reads a weekend finish as the last working day before it, not the next one', () => {
    expect(durationToFinish(calendar, start, '2027-03-12')).toBe(5);
    expect(durationToFinish(calendar, start, '2027-03-13')).toBe(5);
  });

  it('has no length for a finish before the start', () => {
    expect(durationToFinish(calendar, start, '2027-03-06')).toBeNull();
  });
});

describe('plan dates use the app’s locale tag: Western digits and the Gregorian calendar in Arabic', () => {
  afterEach(() => vi.restoreAllMocks());

  const localesOf = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map((c) => c[0]);

  it('for the grid’s dates, comment times, weekday names, timeline labels and lists of names', () => {
    const dates = vi.spyOn(Intl, 'DateTimeFormat');
    dayCompact('ar', '2027-03-10');
    dateTime('ar', '2027-03-10T10:00:00Z');
    weekdayName('ar', 0);
    ticks(makeScale({ zoom: 'months', from: '2027-01-10', to: '2027-03-10', rtl: true, weekStart: 0 }), 'ar', 0);
    expect(dates).toHaveBeenCalled();
    expect(new Set(localesOf(dates))).toEqual(new Set([intlTag('ar')]));

    if (typeof Intl.ListFormat === 'function') {
      const lists = vi.spyOn(Intl, 'ListFormat');
      names('ar', ['Layla', 'Omar']);
      expect(localesOf(lists)).toEqual([intlTag('ar')]);
    }
  });

  it('so the digits are Western even where an engine would write bare Arabic with Arabic-Indic digits', () => {
    expect(dayCompact('ar', '2027-03-10')).toMatch(/10/);
    expect(dayCompact('ar', '2027-03-10')).not.toMatch(/[٠-٩]/);
  });
});
