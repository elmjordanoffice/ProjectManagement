import { describe, expect, it } from 'vitest';
import { dateOfWords, dateSaid, daysNamed } from './saidDates';
import { saudiCalendar } from './test/saudiCalendar';

/** The demo's week: Sunday to Thursday. */
const calendar = saudiCalendar();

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
    // The same with a comma, a bracket, a dash or a word between the day and what moves it to another week.
    'next week, Thursday',
    'I will send the list next week, on Thursday.',
    'next week (Thursday)',
    'next week - Thursday',
    'next week – Thursday',
    'Next week, by Tuesday',
    'Next week: Thursday',
    'Thursday, next week',
    'Thursday (next week)',
    'on Thursday, in the coming week',
    'Thursday of the following week',
    'On Thursday, not this week but the week after.',
    'the Thursday after',
    'In two weeks, on Sunday',
    'in 2 weeks, on Sunday',
    'in a fortnight, on Sunday',
    'three weeks from now, on Sunday',
    'on Thursday, next month',
    'last week, on Thursday',
    'سأرسل القائمة الأسبوع القادم، يوم الخميس',
    'الأسبوع القادم، الخميس',
    'الخميس الأسبوع القادم',
    'الخميس، الأسبوع المقبل',
    'الخميس (الأسبوع التالي)',
    'الخميس من الأسبوع القادم',
    'في الأسبوع بعد القادم، يوم الخميس',
    'بعد أسبوعين يوم الأحد',
    'بعد أسبوعين، يوم الأحد',
    'يوم الأحد بعد ثلاثة أسابيع',
    'خلال أسبوعين، يوم الأحد',
    'الشهر القادم، يوم الخميس',
    'الأسبوع الماضي، يوم الخميس',
    // A weekday with a number of the month beside it, which may be another week's.
    'Thursday the 18th',
    'Thursday, the 18th',
    'Thursday 18th',
    'Thursday 18',
    'Thursday (18)',
    'the 18th, Thursday',
    'الخميس 18',
    'الخميس ١٨',
    'الخميس الموافق 18',
    // The same with the month in digits, whichever stands first and whatever stands between.
    'by Thursday 18/3',
    'Thursday 3/18',
    'Thursday 18.3',
    'Thursday 18-3',
    'Thursday (18/3)',
    'Thursday, 18/3',
    'Thursday - 18/3',
    'Thursday: 18/3',
    'Thursday the 18/3',
    'on 18/3, Thursday',
    '18.3 (Thursday)',
    'by Thursday, that is 18/3',
    'by Thursday, that is the 18th',
    'Thursday 18/3/27',
    'Thursday 2027/3/18',
    'thursday 18 march',
    'thursday march 18',
    'يوم الخميس ١٨/٣',
    'الخميس ١٨/٣',
    'الخميس (18/3)',
    'الخميس الموافق 18/3',
    'الخميس بتاريخ 18/3',
    'الخميس المصادف 18',
    'الخميس الموافق ل18/3',
    'في 18/3 يوم الخميس',
    'الخميس 18-3',
    'tomorrow 18/3',
    'tomorrow the 18th',
    'غدًا 18/3',
    // A weekday of a month, or of a week that is counted or numbered.
    'In April, on Thursday',
    'on Thursday in April',
    'the first Thursday of April',
    'the second Thursday in May',
    'the last Thursday of the month',
    'by the third Thursday',
    'first Thursday',
    'Thursday at the end of the month',
    'at the end of the month, on Thursday',
    'the middle of the month, on Thursday',
    'this month, on Thursday',
    'in the third week of March, on Thursday',
    'in the third week, on Thursday',
    'in week 11, on Thursday',
    'week 11, Thursday',
    'wk 11, Thursday',
    'next working week, on Thursday',
    'the coming calendar week, on Thursday',
    'next wk, on Thursday',
    'on Thursday, nxt week',
    'in two wks, on Thursday',
    'not this week, on Thursday',
    'on Thursday, this week or next',
    'in Q2, on Thursday',
    'Thursday (EOM)',
    'at the end of the quarter, on Thursday',
    'at the end of the phase, on Thursday',
    'in Apr. on Thursday',
    'في أبريل يوم الخميس',
    'يوم الخميس في نيسان',
    'أول يوم الخميس من أبريل',
    'الخميس الأول من أبريل',
    'الخميس الرابع من الشهر',
    'نهاية الشهر يوم الخميس',
    'في منتصف الشهر، يوم الخميس',
    'أواخر الشهر، الخميس',
    'هذا الشهر، يوم الخميس',
    'في الأسبوع الثالث من مارس يوم الخميس',
    'في الأسبوع الثالث، يوم الخميس',
    'أسبوع العمل القادم، يوم الخميس',
    'ليس هذا الأسبوع، يوم الخميس',
    'في الربع الثاني، يوم الخميس',
    'في نهاية المرحلة، يوم الخميس',
    'في رمضان، يوم الخميس',
    'in Ramadan, on Thursday',
    // A weekday counted from something that is to happen first, or from a number of days or weeks.
    'the Thursday after the review',
    'on Thursday after the review',
    'the Thursday before the go-live',
    'the Thursday we go live',
    'by the Thursday',
    'the Thursday of the go-live',
    'after the review, on Thursday',
    'After Eid, on Thursday',
    'I will send it after the meeting on Thursday',
    'a week on Thursday',
    'two weeks on Thursday',
    'Thursday fortnight',
    "in a week's time, on Thursday",
    'in ten days, on Thursday',
    'in 10 working days, on Thursday',
    'ten days from now, on Thursday',
    'the same Thursday',
    'a Thursday',
    'يوم الخميس بعد المراجعة',
    'الخميس الذي يلي المراجعة',
    'الخميس قبل الإطلاق',
    'بعد المراجعة يوم الخميس',
    'بعد العيد، يوم الخميس',
    'بعد عشرة أيام، يوم الخميس',
    'خلال 10 أيام، يوم الخميس',
    // The sentence before it speaks of another week.
    'Next week we close the tests. On Thursday I send the report.',
    'الأسبوع القادم نغلق الاختبارات. يوم الخميس أرسل التقرير.',
    // Some days before the day, or a day to start from.
    'two days before Thursday',
    'the day before Sunday',
    'a week before 15 April',
    'قبل الخميس بيومين',
    'قبل 15 أبريل بأسبوع',
    'starting Thursday',
    'Thursday or later',
    'Thursday, the one after the launch',
    'once the review is done, on Thursday',
    'بمجرد انتهاء المراجعة، يوم الخميس',
    'Thursday at the earliest',
    'الخميس فصاعدًا',
    'in the week of 15 April',
    'around 15 April',
    'حوالي 15 أبريل',
    // A day and a month of another year.
    '15 April, next year',
    'Next year, on 15 April',
    'in 2028, on 15 April',
    '15 أبريل من العام القادم',
    'العام القادم، في 15 أبريل',
    // A weekday beside a short one, which this list does not read.
    'by Thurs, not Sunday',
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

  it('reads the day while the week named is this one, is in another sentence, or the number beside it is an hour', () => {
    expect(said('This week, by Thursday.')).toEqual({ on: '2027-03-11', words: 'by Thursday' });
    expect(said('I will send it by Thursday. Next week I am at the client’s office.')).toEqual({ on: '2027-03-11', words: 'by Thursday' });
    expect(said('سأرسلها يوم الخميس. الأسبوع القادم نراجعها.')).toEqual({ on: '2027-03-11', words: 'يوم الخميس' });
    expect(said('On Thursday at 10.')).toEqual({ on: '2027-03-11', words: 'On Thursday' });
    for (const text of ['by Thursday 10 am', 'by Thursday 10:30', 'by Thursday, 4pm']) expect([text, on(text)]).toEqual([text, '2027-03-11']);
    for (const text of ['الخميس 10 صباحًا', 'الخميس، 4 مساءً']) expect([text, on(text)]).toEqual([text, '2027-03-11']);
    expect(on('April 15th, Thursday')).toBe('2027-04-15');
    expect(on('Thursday 18/3/2027')).toBe('2027-03-18');
    expect(on('الخميس ١٨/٣/٢٠٢٧')).toBe('2027-03-18');
    expect(on('Thursday 2027-03-18')).toBe('2027-03-18');
    expect(on('the Thursday, 18 March 2027')).toBe('2027-03-18');
    expect(on('today 8 March')).toBe('2027-03-08');
    expect(on('tomorrow, the 9th of March')).toBe('2027-03-09');
    expect(on('Thu 18 March')).toBe('2027-03-18');
    expect(on('Thu 19 March')).toBeNull();
    for (const text of [
      'this week on Thursday',
      'on Thursday of this week',
      'by the end of Thursday',
      'by Thursday, at the end of the day',
      'Thursday after lunch',
      'Thursday before noon',
      'on Thursday after 3 pm',
      'by Thursday 10.30 am',
      'Thursday 4-5 pm',
      'first thing on Thursday',
      'I will finish section 3.2 by Thursday',
      'I will send the 2nd draft by Thursday',
      'I will send the first half on Thursday',
      'I will send the weekly report by Thursday',
      'We may be late, but it goes out on Thursday',
      'May I send it by Thursday?',
      'The sprint ends on Thursday',
      'I will send the risks of the project by Thursday',
      'I will list what is late in the project on Thursday',
      'After the call with the ministry, I will send the list by Thursday',
      'By Thursday, before the review',
      'هذا الأسبوع، يوم الخميس',
      'يوم الخميس من هذا الأسبوع',
      'الأسبوع الحالي، يوم الخميس',
      'الخميس بعد الظهر',
      'بعد ظهر يوم الخميس',
      'الخميس قبل الساعة 4',
      'سأرسل التقرير الأسبوعي يوم الخميس',
      'سأرسلها إلى المدير العام يوم الخميس',
      'سأرسل النصف الأول يوم الخميس',
      'سأرسل قائمة المخاطر في المشروع يوم الخميس',
    ])
      expect([text, on(text)]).toEqual([text, '2027-03-11']);
    expect(on('بعد غد الأربعاء')).toBe('2027-03-10');
    // A date in full, or a day counted from the one it was said on, is that day whatever week is named beside it.
    expect(on('next week, on 15 April')).toBe('2027-04-15');
    expect(on('tomorrow, for next week’s review')).toBe('2027-03-09');
  });

  it('reads "on or before" a day as that day', () => {
    expect(said('I will send it on or before Thursday.')).toEqual({ on: '2027-03-11', words: 'on or before Thursday' });
    expect(on('by or before Thursday')).toBe('2027-03-11');
    expect(on('في أو قبل يوم الخميس')).toBe('2027-03-11');
    expect(on('يوم الخميس أو قبله')).toBe('2027-03-11');
    expect(on('I will not send it on or before Thursday.')).toBeNull();
  });

  it('gives a message edited on a later day a date only when both days agree on it', () => {
    const edited = (text: string, on: string) => dateSaid(text, MONDAY, calendar, on)?.on ?? null;
    // Written on Monday, edited on Wednesday: "tomorrow" may be Tuesday or Thursday.
    expect(edited('I will send it tomorrow.', '2027-03-10')).toBeNull();
    expect(edited('سأرسلها غدًا.', '2027-03-10')).toBeNull();
    expect(edited('I will send it by Thursday.', '2027-03-10')).toBe('2027-03-11');
    expect(edited('I will send it by Tuesday.', '2027-03-10')).toBeNull();
    expect(edited('I will send it by 15 April.', '2027-03-10')).toBe('2027-04-15');
    expect(edited('I will send it tomorrow.', MONDAY)).toBe('2027-03-09');
    expect(dateOfWords('I will send it tomorrow.', 'tomorrow', MONDAY, calendar, '2027-03-10')).toBeNull();
    expect(dateOfWords('I will send it by Thursday.', 'Thursday', MONDAY, calendar, '2027-03-10')).toMatchObject({ on: '2027-03-11' });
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
    // Beside a date that is itself a Thursday, "Thursday" may be that one; beside another date it is the next.
    expect(dateOfWords('I will send it by Thursday (I mean 18 March).', 'by Thursday', MONDAY, calendar)).toBeNull();
    expect(dateOfWords('أرسلها يوم الخميس، أعني 18 مارس.', 'يوم الخميس', MONDAY, calendar)).toBeNull();
    expect(dateOfWords('I will send the list by Thursday, and the data on 14 April.', 'by Thursday', MONDAY, calendar)).toMatchObject({ on: '2027-03-11' });
    expect(dateOfWords('The review is in April, on Thursday.', 'Thursday', MONDAY, calendar)).toBeNull();
    expect(dateOfWords(text, 'Tuesday', MONDAY, calendar)).toBeNull();
    expect(dateOfWords(text, ' ', MONDAY, calendar)).toBeNull();
    expect(dateOfWords(text, text, MONDAY, calendar)).toBeNull();
    expect(dateOfWords('أرسل القائمة يوم الخميسِ', 'الخميس', MONDAY, calendar)).toMatchObject({ on: '2027-03-11' });
  });
});
