import { afterEach, describe, expect, it, vi } from 'vitest';
import { ar, en, interpolate, intlTag } from '@almodeer/i18n';
import { SAUDI_WEEK, createCalendar } from '@almodeer/schedule';
import { countOf, dayAndTime, dayCompact, durationToFinish, isolate, joinList, linkLabel, names, parseLag, personName, quotedName, readPredecessors, taskNames, weekdayName } from './format';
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
    dayCompact('ar', '2027-03-10', '2027-03-10');
    dayAndTime('ar', '2027-03-10', '2027-03-10T10:00:00Z');
    weekdayName('ar', 0);
    ticks(makeScale({ zoom: 'months', from: '2027-01-10', to: '2027-03-10', rtl: true, weekStart: 0 }), 'ar', 0);
    expect(dates).toHaveBeenCalled();
    expect(new Set(localesOf(dates))).toEqual(new Set([intlTag('ar')]));

    if (typeof Intl.ListFormat === 'function') {
      // Arabic lists are joined by hand (see joinList); English ones use the platform's list format.
      const lists = vi.spyOn(Intl, 'ListFormat');
      names('en', ['Layla', 'Omar']);
      expect(localesOf(lists)).toEqual([intlTag('en')]);
    }
  });

  it('so the digits are Western even where an engine would write bare Arabic with Arabic-Indic digits', () => {
    expect(dayCompact('ar', '2027-03-10', '2027-03-10')).toMatch(/10/);
    expect(dayCompact('ar', '2028-03-10', '2027-03-10')).not.toMatch(/[٠-٩]/);
  });

  it('leaves out this year and writes any other year in full, never as two digits', () => {
    expect(dayCompact('en', '2027-01-10', '2027-03-10')).toBe('10 Jan');
    expect(dayCompact('en', '2028-01-10', '2027-03-10')).toBe('10 Jan 2028');
    expect(dayCompact('ar', '2027-01-10', '2027-03-10')).toBe('10 يناير');
    expect(dayCompact('ar', '2028-01-10', '2027-03-10')).toBe('10 يناير 2028');
  });
});

describe('names inside a sentence (UX-49)', () => {
  const FSI = '\u2068';
  const PDI = '\u2069';

  it('isolates a name only where its direction differs from the page', () => {
    expect(isolate('ar', 'Build secure messaging')).toBe(`${FSI}Build secure messaging${PDI}`);
    expect(isolate('ar', 'بناء الرسائل')).toBe('بناء الرسائل');
    expect(isolate('en', 'Build secure messaging')).toBe('Build secure messaging');
    expect(isolate('en', 'ريم عون')).toBe(`${FSI}ريم عون${PDI}`);
  });

  it('keeps a person’s name on one line on an Arabic page', () => {
    expect(personName('ar', 'Rami Aoun')).toBe(`${FSI}Rami\u00A0Aoun${PDI}`);
    expect(personName('en', 'Rami Aoun')).toBe('Rami Aoun');
    expect(names('en', ['Layla Haddad', 'Omar Saleh', 'Sara Ali'])).toBe('Layla Haddad, Omar Saleh and Sara Ali');
    expect(names('ar', ['Layla Haddad', 'Omar Saleh'])).toBe(`${FSI}Layla\u00A0Haddad${PDI} و ${FSI}Omar\u00A0Saleh${PDI}`);
    expect(names('ar', ['ليلى', 'عمر', 'سارة'])).toBe('ليلى، عمر وسارة');
  });

  it('quotes task names «…» in Arabic, attaches "و", and joins a choice with "أم"', () => {
    const a = `«${FSI}UX design${PDI}»`;
    const b = `«${FSI}Write the SDD${PDI}»`;
    const c = `«${FSI}Build messaging${PDI}»`;
    expect(taskNames('ar', ['UX design', 'Write the SDD'])).toBe(`${a} و${b}`);
    expect(taskNames('ar', ['UX design', 'Write the SDD', 'Build messaging'])).toBe(`${a}، ${b} و${c}`);
    expect(taskNames('ar', ['UX design', 'Write the SDD'], 'or')).toBe(`${a} أم ${b}`);
    expect(taskNames('ar', ['UX design'])).toBe(a);
    expect(taskNames('en', ['UX design', 'Write the SDD', 'Build messaging'], 'or')).toBe('UX design, Write the SDD or Build messaging');
    expect(joinList('en', ['A', 'B'])).toBe('A and B');
  });

  it('sets an Arabic line’s quotation marks inside the name’s own direction where the name may wrap', () => {
    expect(quotedName('ar', 'Load the clinic list')).toBe(`${FSI}«Load the clinic list»${PDI}`);
    expect(quotedName('en', 'Load the clinic list')).toBe('Load the clinic list');
    expect(interpolate(ar.today.yourNext, { name: quotedName('ar', 'Book a slot'), date: '17 مارس' })).toBe(`التالي: ${FSI}«Book a slot»${PDI} (17 مارس)`);
    expect(interpolate(ar.sprints.close.choiceLabel, { name: quotedName('ar', 'Book a slot') })).toBe(`إلى أين ينتقل ${FSI}«Book a slot»${PDI}`);
  });
});

describe('a count out of a total (UX-70)', () => {
  const words = { of: ar.today.yourPast, ofTwo: ar.today.yourPastOfTwo };

  it('says "of the two" in Arabic when the total is two, and "of them" otherwise', () => {
    expect(countOf('ar', words, 1, 2)).toBe('واحد منهما فات موعده');
    expect(countOf('ar', words, 2, 2)).toBe('كلاهما فات موعده');
    expect(countOf('ar', words, 1, 3)).toBe('واحد منها فات موعده');
    expect(countOf('ar', words, 3, 5)).toBe('3 منها فاتت مواعيدها');
  });

  it('reads naturally in English too', () => {
    const english = { of: en.today.yourPast, ofTwo: en.today.yourPastOfTwo };
    expect(countOf('en', english, 1, 2)).toBe('1 past its due date');
    expect(countOf('en', english, 2, 2)).toBe('both past their due dates');
    expect(countOf('en', english, 3, 5)).toBe('3 past their due dates');
  });
});

describe('typed predecessors, read against the rows the person saw', () => {
  // Rows 4 and 5 when the edit began; then a teammate added a task after row 3, so the kick-off moved to row 5.
  const then = new Map([[3, 'mobilise'], [4, 'kickoff'], [5, 'workshops']]);
  const now = new Map([[3, 'mobilise'], [4, 'visit'], [5, 'kickoff'], [6, 'workshops']]);

  it('links the task that was on the row, when the rows typed still hold the same tasks', () => {
    const read = readPredecessors('3FS+2d', then, now);
    expect(read).toEqual({ ok: true, links: [{ predecessorId: 'mobilise', type: 'FS', lag: { value: 2, unit: 'd' } }] });
  });

  it('refuses to guess when a row typed holds another task now than when the edit began', () => {
    expect(readPredecessors('3, 4', then, now)).toEqual({ ok: false, error: { code: 'moved', at: '4' } });
    // A row that appeared while they typed is just as unclear.
    expect(readPredecessors('6', then, now)).toEqual({ ok: false, error: { code: 'moved', at: '6' } });
  });

  it('still says what is wrong with the text itself', () => {
    expect(readPredecessors('3, 3', then, then)).toEqual({ ok: false, error: { code: 'duplicate_row', at: '3' } });
    expect(readPredecessors('9', then, then)).toEqual({ ok: false, error: { code: 'unknown_row', at: '9' } });
  });
});
