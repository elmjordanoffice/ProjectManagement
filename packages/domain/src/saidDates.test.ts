import { describe, expect, it } from 'vitest';
import { dateOfWords, dateSaid, daysNamed } from './saidDates';
import { addCalendarDays, weekdayOf, type WorkCalendar } from './workCalendar';

/** The demo's week: Sunday to Thursday. */
const calendar: WorkCalendar = {
  isWorkday: (d) => weekdayOf(d) < 5,
  addWorkdays: (d, n) => {
    let on = d;
    for (let left = Math.abs(n); left > 0; ) {
      on = addCalendarDays(on, Math.sign(n));
      if (weekdayOf(on) < 5) left--;
    }
    return on;
  },
  previousWorkday: (d) => {
    let on = addCalendarDays(d, -1);
    while (weekdayOf(on) > 4) on = addCalendarDays(on, -1);
    return on;
  },
  nextWorkday: (d) => {
    let on = addCalendarDays(d, 1);
    while (weekdayOf(on) > 4) on = addCalendarDays(on, 1);
    return on;
  },
};

/** Monday 8 March 2027, when Yousef wrote. */
const MONDAY = '2027-03-08';
const said = (text: string, on = MONDAY) => dateSaid(text, on, calendar);
const on = (text: string, day = MONDAY) => said(text, day)?.on ?? null;

describe('dates people say, form by form', () => {
  it.each([
    ['I will send it today.', '2027-03-08', 'today'],
    ['I will send it tomorrow.', '2027-03-09', 'tomorrow'],
    ['I will send it by tomorrow', '2027-03-09', 'by tomorrow'],
    ['It is ready the day after tomorrow.', '2027-03-10', 'the day after tomorrow'],
    ['سأرسلها اليوم.', '2027-03-08', 'اليوم'],
    ['سأرسلها غدًا.', '2027-03-09', 'غدًا'],
    ['سأرسلها غداً إن شاء الله', '2027-03-09', 'غداً'],
    ['سأرسلها بعد غد.', '2027-03-10', 'بعد غد'],
    ['وغدًا أرسل القائمة', '2027-03-09', 'وغدًا'],
  ])('counted from the day it was said: %s', (text, day, words) => {
    expect(said(text)).toEqual({ on: day, words });
  });

  it.each([
    ['Section 5 is half written. I will send the interface list by Thursday.', '2027-03-11', 'by Thursday'],
    ['Thursday works for me.', '2027-03-11', 'Thursday'],
    ['We send it on Sunday', '2027-03-14', 'on Sunday'],
    ['I will finish it before Thursday.', '2027-03-10', 'before Thursday'],
    // Sunday's working day before is Thursday, over the weekend.
    ['I will finish it before Sunday.', '2027-03-11', 'before Sunday'],
    ['سأرسل القائمة الخميس', '2027-03-11', 'الخميس'],
    ['سأرسل القائمة يوم الخميس.', '2027-03-11', 'يوم الخميس'],
    ['سأرسل القائمة قبل الخميس.', '2027-03-10', 'قبل الخميس'],
    ['سأرسل القائمة قبل يوم الخميس.', '2027-03-10', 'قبل يوم الخميس'],
    ['سأرسل القائمة في يوم الأحد.', '2027-03-14', 'في يوم الأحد'],
    ['سأرسل القائمة بحلول الثلاثاء', '2027-03-09', 'بحلول الثلاثاء'],
    ['نلتقي يوم الأربعاء', '2027-03-10', 'يوم الأربعاء'],
  ])('a weekday is the next such day after the day it was said: %s', (text, day, words) => {
    expect(said(text)).toEqual({ on: day, words });
  });

  it.each([
    ['The data comes on 15 April.', '2027-04-15', 'on 15 April'],
    ['by the 15th of April', '2027-04-15', 'by the 15th of April'],
    ['by April 15', '2027-04-15', 'by April 15'],
    ['by 15 Apr.', '2027-04-15', 'by 15 Apr'],
    ['by Apr. 15', '2027-04-15', 'by Apr. 15'],
    ['8 March', '2027-03-08', '8 March'],
    ['7 March', '2028-03-07', '7 March'],
    ['29 February', '2028-02-29', '29 February'],
    ['سنرسل البيانات في 15 أبريل.', '2027-04-15', 'في 15 أبريل'],
    ['سنرسل البيانات في ١٥ أبريل.', '2027-04-15', 'في ١٥ أبريل'],
    ['سنرسل البيانات يوم 15 من نيسان', '2027-04-15', 'يوم 15 من نيسان'],
    ['قبل 15 نيسان', '2027-04-14', 'قبل 15 نيسان'],
    ['20 آذار', '2027-03-20', '20 آذار'],
    ['3 تشرين الثاني', '2027-11-03', '3 تشرين الثاني'],
    ['10 كانون الثاني', '2028-01-10', '10 كانون الثاني'],
  ])('a day and a month is the next such date from the day it was said: %s', (text, day, words) => {
    expect(said(text)).toEqual({ on: day, words });
  });

  it('reads every month in English, and in both Arabic sets of names', () => {
    const sets = [
      ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
      ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'],
    ];
    for (const set of sets) expect(set.map((m) => on(`12 ${m}`, '2027-01-01'))).toEqual(set.map((_, i) => `2027-${String(i + 1).padStart(2, '0')}-12`));
  });

  it.each([
    ['The go-live is 15 April 2027.', '2027-04-15'],
    ['April 15, 2027', '2027-04-15'],
    ['2027-04-15', '2027-04-15'],
    ['by 15/4/2027', '2027-04-15'],
    ['في ١٥/٤/٢٠٢٧', '2027-04-15'],
    ['15 أبريل 2028', '2028-04-15'],
    ['the minutes of 3 March 2027', '2027-03-03'],
  ])('a full date is itself: %s', (text, day) => {
    expect(on(text)).toBe(day);
  });

  it('a weekday beside its own date is one day, and none when the two disagree', () => {
    expect(said('by Thursday 11 March')).toEqual({ on: '2027-03-11', words: 'by Thursday 11 March' });
    expect(on('Thursday, 15 April 2027')).toBe('2027-04-15');
    expect(on('يوم الخميس 11 مارس')).toBe('2027-03-11');
    expect(on('today, Monday')).toBe('2027-03-08');
    expect(on('اليوم الاثنين')).toBe('2027-03-08');
    expect(on('before Thursday 15 April')).toBe('2027-04-14');
    expect(on('Thursday 12 March')).toBeNull();
    expect(on('tomorrow, Thursday')).toBeNull();
  });

  it('counts from the day the words were said, not from today', () => {
    expect(on('by Thursday', '2027-03-11')).toBeNull();
    expect(on('by Thursday', '2027-03-12')).toBe('2027-03-18');
    expect(on('tomorrow', '2027-12-31')).toBe('2028-01-01');
  });
});

describe('what gives no date, so that the sheet asks', () => {
  it.each([
    'I will send it next week.',
    'I will send it soon.',
    'If the test environments are not open by the end of the month, we cannot test messaging with real data.',
    'I will send it in April.',
    'in two days',
    'Does anyone have the list of clinics?',
    'سأرسلها الأسبوع القادم',
    'سأرسلها قريبًا',
    'في نهاية الشهر',
    'كل خميس',
    // The weekday it was said on.
    'by Monday',
    'يوم الاثنين',
    // Two dates.
    'On Tuesday or Wednesday.',
    'I start tomorrow and finish on Thursday.',
    'الأربعاء والخميس',
    '15 April or 20 April',
    'from 15 to 20 April',
    'April 15-20',
    'من 15 إلى 20 أبريل',
    '15 و20 أبريل',
    // Another day than the one named.
    'next Thursday',
    'this Thursday',
    'every Thursday',
    'after Thursday',
    'until Thursday',
    'from tomorrow',
    'Thursday next week',
    'next week on Thursday',
    'Thursday week',
    'I will send it after tomorrow’s meeting',
    'الخميس القادم',
    'الخميس الماضي',
    'بعد الخميس',
    'حتى الخميس',
    'الأسبوع القادم يوم الخميس',
    'في اليوم التالي',
    // A day to come after, not one to finish by.
    'I will not finish before Thursday.',
    "I can't send it before Thursday",
    'لن أنتهي قبل الخميس',
    // Read two ways, or not a date at all.
    'by 3/4/2027',
    '31 April',
    '30 February 2027',
    'clause 2.3.2027.1',
    'we may 5 times out of 10 fail',
    'march 3 kilometres',
  ])('%s', (text) => {
    expect(said(text)).toBeNull();
  });

  it('names a day it does not read beside one it does as two', () => {
    expect(daysNamed('by Thursday, or next Sunday', MONDAY, calendar).map((d) => d.on)).toEqual(['2027-03-11', null]);
    expect(said('by Thursday, or next Sunday')).toBeNull();
  });

  it('reads the same day named twice as one', () => {
    expect(said('Can you by Thursday? Yes, Thursday.')).toEqual({ on: '2027-03-11', words: 'by Thursday' });
  });
});

describe('the words Deputy points to', () => {
  it('are read where they stand in the message', () => {
    const text = 'I will send the interface list by Thursday, and the rest on Sunday.';
    expect(dateOfWords(text, 'by Thursday', MONDAY, calendar)).toEqual({ on: '2027-03-11', words: 'by Thursday' });
    expect(dateOfWords(text, 'Sunday', MONDAY, calendar)).toEqual({ on: '2027-03-14', words: 'on Sunday' });
    expect(dateOfWords('I will send it next Thursday.', 'Thursday', MONDAY, calendar)).toBeNull();
    expect(dateOfWords('I will send it next week.', 'next week', MONDAY, calendar)).toBeNull();
    expect(dateOfWords(text, 'Tuesday', MONDAY, calendar)).toBeNull();
    expect(dateOfWords(text, ' ', MONDAY, calendar)).toBeNull();
    expect(dateOfWords(text, text, MONDAY, calendar)).toBeNull();
    expect(dateOfWords('أرسل القائمة يوم الخميسِ', 'الخميس', MONDAY, calendar)).toMatchObject({ on: '2027-03-11' });
  });
});
