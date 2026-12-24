import { afterEach, describe, expect, it, vi } from 'vitest';
import { intlTag, scheduleWords } from './index';

const en = scheduleWords('en', '2027-03-10');
const ar = scheduleWords('ar', '2027-03-10');
/** Without the marks that keep a name or a figure in its own direction. */
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '');

describe('the days of the Schedule', () => {
  afterEach(() => vi.restoreAllMocks());

  it('leaves out this year and writes any other year in full, never as two digits', () => {
    expect(en.day('2027-01-10')).toBe('10 Jan');
    expect(en.day('2028-01-10')).toBe('10 Jan 2028');
    expect(ar.day('2027-01-10')).toBe('10 يناير');
    expect(ar.day('2028-01-10')).toBe('10 يناير 2028');
  });

  it('are in Western digits and the Gregorian calendar in Arabic, on the axis and in its months too', () => {
    const dates = vi.spyOn(Intl, 'DateTimeFormat');
    ar.day('2028-03-10');
    ar.month('2027-03-01');
    ar.month('2027-03-01', true);
    for (const [tag] of dates.mock.calls) expect(tag).toBe(intlTag('ar'));
    expect(ar.day('2028-03-10')).not.toMatch(/[٠-٩]/);
  });

  it('are one day where work begins and ends on it, else both', () => {
    expect(en.between('2027-03-10', '2027-03-10')).toBe('10 Mar');
    expect(bare(en.between('2027-03-10', '2027-03-14'))).toMatch(/^10 Mar .* 14 Mar$/);
  });
});

describe('what a row says', () => {
  it('names the one piece it waits for, and counts more', () => {
    expect(bare(en.because(['Access to the lab']))).toContain('Access to the lab');
    expect(en.because(['A', 'B'])).toContain('2');
    expect(bare(ar.because(['الدخول إلى المختبر']))).toContain('الدخول إلى المختبر');
  });

  it('says a late task in the feminine in Arabic and a late milestone in the masculine', () => {
    expect(bare(ar.past(24))).toContain('متأخرة');
    expect(bare(ar.past(24, undefined, true))).toMatch(/متأخر(?!ة)/);
  });

  it('says a milestone that was delivered, how late that was and whom it waits for', () => {
    const d = { on: '2027-03-10', daysAfter: 3, to: 'party' as const };
    expect(bare(en.delivered(d, 'Bayan Hosting')).replaceAll('\u00A0', ' ')).toBe('Delivered on 10 Mar, 3 days after its date, waiting for Bayan Hosting');
    expect([bare(en.deliveredOn(d.on)).replaceAll('\u00A0', ' '), bare(en.answerOf(d, 'Bayan Hosting'))]).toEqual(['Delivered on 10 Mar', 'waiting for Bayan Hosting']);
    expect(en.answerOf({ ...d, to: 'client' })).toBe('waiting for the client');
    expect([ar.answerOf({ ...d, to: 'client' }), ar.answerOf({ ...d, to: null }), ar.answerOf({ ...d, to: undefined })]).toEqual(['بانتظار العميل', 'لم يُسجَّل منجزًا بعد', 'بانتظار القبول']);
    expect(en.deliveredOn('2026-12-30')).toContain('2026');
  });

  it('gives both lengths while the contract holds two dates', () => {
    expect(bare(en.past(24, 17))).toMatch(/17.*24/);
    expect(bare(en.past(24, 24))).toBe(bare(en.past(24)));
  });

  it('counts a phase only once some of it is done, and says when all of it is', () => {
    expect(en.phase(0, 4)).toBe('');
    expect(en.phase(2, 4)).toContain('2');
    expect(en.phase(4, 4)).not.toContain('4');
  });
});
