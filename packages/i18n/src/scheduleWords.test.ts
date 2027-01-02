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
    ar.wholeMonth('2027-03-01');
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

  it('says the contract’s dates that were missed first and in their own colour, then those met late, and that none was only where that is so', () => {
    const say = (w: typeof en, missed: number, late: number, none = false) => w.keptDates({ missed, late, none }).map(({ words, tone }) => [bare(words).replaceAll('\u00A0', ' '), tone]);
    expect(say(en, 1, 0)).toEqual([['1 contract date missed', 'lateInk']]);
    expect(say(en, 3, 1)).toEqual([['3 contract dates missed', 'lateInk'], [', 1 met late', 'mute']]);
    expect([say(en, 0, 1), say(en, 0, 2)]).toEqual([[['1 contract date met late', 'mute']], [['2 contract dates met late', 'mute']]]);
    expect([say(en, 0, 0, true), say(en, 0, 0)]).toEqual([[['No contract date missed', 'mute']], []]);
    expect([say(ar, 1, 0), say(ar, 2, 1)]).toEqual([[['فات موعد واحد في العقد', 'lateInk']], [['فات موعدان في العقد', 'lateInk'], ['، وأُنجز عمل موعد آخر بعد فواته', 'mute']]]);
    expect([say(ar, 0, 1), say(ar, 0, 2)]).toEqual([[['موعد واحد في العقد أُنجز عمله بعد فواته', 'mute']], [['موعدان في العقد أُنجز عملهما بعد فواتهما', 'mute']]]);
  });

  it('counts those that would be missed apart from the ones that are', () => {
    const says = (w: typeof en, n: number) => [w.foot.wouldMiss, w.foot.wouldMissToo].map((words) => bare(w.count(words, n)).replaceAll('\u00A0', ' '));
    expect(says(en, 5)).toEqual(['5 contract dates would be missed.', '5 more contract dates would be missed.']);
    expect(says(ar, 3)).toEqual(['تفوت 3 مواعيد في العقد.', 'تفوت 3 مواعيد أخرى في العقد.']);
  });

  it('gives the contract\u2019s own day where that is a day off, and with the working day before it where there is room', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const says = (w: typeof en) => [w.dueDays({ on: off.by, off }), w.dueDays({ on: off.by, off }, true), w.workingBy(off), w.dueDays({ on: off.by }, true)].map((words) => bare(words).replaceAll('\u00A0', ' '));
    expect(says(en)).toEqual(['15 May', '15 May (a Saturday, so by 13 May)', 'so by 13 May', '13 May']);
    expect(says(ar)).toEqual(['15 مايو', '15 مايو (يوم السبت، أي بحلول 13 مايو)', 'أي بحلول 13 مايو', '13 مايو']);
    // Two days that nobody has settled are said as they are.
    expect(bare(en.dueDays({ on: '2027-05-13', or: '2027-05-20', off }, true)).replaceAll('\u00A0', ' ')).toBe('13 or 20 May');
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
