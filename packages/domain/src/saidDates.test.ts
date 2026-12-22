import { describe, expect, it } from 'vitest';
import { bearsOn, dateSaid, daysNamed, dueSaid, holdsPromise } from './saidDates';
import { saudiCalendar } from './test/saudiCalendar';

/** The demo's week: Sunday to Thursday. */
const calendar = saudiCalendar();
/** The day that words of a message name, the whole message quoted. */
const dateOfWords = (text: string, words: string, on: string, of: typeof calendar, editedOn: string | null = null) => dueSaid([{ text, quote: text, on, editedOn }], words, of);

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
    ['سنرسل البيانات في 15 أبريل.', '2027-04-15', 'في 15 أبريل'],
    ['سنرسل البيانات في ١٥ أبريل.', '2027-04-15', 'في ١٥ أبريل'],
    ['سنرسل البيانات يوم 15 من نيسان', '2027-04-15', 'يوم 15 من نيسان'],
    ['قبل 15 نيسان', '2027-04-14', 'قبل 15 نيسان'],
    ['20 آذار', '2027-03-20', '20 آذار'],
    ['3 تشرين الثاني', '2027-11-03', '3 تشرين الثاني'],
  ])('a day and a month is the next such date from the day it was said: %s', (text, day, words) => {
    expect(said(text)).toEqual({ on: day, words });
  });

  it('one that has passed this year is next year’s only when that is less than half a year away, and is otherwise the one just gone as likely as not', () => {
    expect(on('by 10 January', '2027-12-20')).toBe('2028-01-10');
    expect(on('10 كانون الثاني', '2027-12-20')).toBe('2028-01-10');
    expect(on('29 February', '2027-12-20')).toBe('2028-02-29');
    for (const text of ['7 March', '29 February', 'by 4 March', '10 كانون الثاني', 'في 4 مارس']) expect([text, on(text)]).toEqual([text, null]);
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

describe('a day that is not one to come', () => {
  /** Wednesday 10 March 2027: Thursday would be the next day. */
  const WEDNESDAY = '2027-03-10';
  it.each([
    'on Thursday the eighteenth',
    'Thursday, the eighth',
    'Thursday, eighteen',
    'the eighteenth, Thursday',
    'the eighth, Thursday',
    'The 18th is Thursday',
    'the 18th (Thursday)',
    'يوم الخميس الثامن عشر',
    'الخميس، الثامن عشر',
    'يوم الخميس الخامس والعشرين',
    'الخميس ثمانية عشر',
    'الخميس العاشر',
    'الثامن عشر، يوم الخميس',
    'في اليوم العاشر من الشهر',
    'في ١٨ الجاري يوم الخميس',
  ])('is left to the person: a number of the month in words, beside the weekday or beside «اليوم»: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'I met the vendor on Thursday and will send the notes.',
    'We met on Thursday. I will send the notes.',
    'As we agreed on Thursday, I will send the test plan.',
    'I will fix what broke on Thursday.',
    'I will send the list we agreed on Thursday',
    'I will write up what we discussed on Thursday',
    'On Thursday we met the vendor and I will send the notes',
    'Thursday was a mess, I will write it up',
    'I read it on Thursday and will reply',
    'We met on 14 March. I will send the notes.',
    'I finished the list today and will share it',
    'كما اتفقنا يوم الخميس، سأرسل الخطة.',
    'اجتمعنا يوم الخميس وسأرسل المحضر.',
    'سأصلح ما تعطل يوم الخميس.',
    'وصلتني الملاحظات يوم الخميس وسأرد عليها',
    'الاجتماع كان يوم الخميس وسأكتب المحضر',
    'استلمت القائمة اليوم وسأرسلها',
    'طلب العميل يوم الخميس تعديلًا وسأنفذه',
  ])('is left to the person: a day already past, which a verb of the past owns: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'I will send the report, but not on Thursday.',
    'I will not have it on Thursday',
    'I can’t on Thursday',
    'I doubt it will be ready by Thursday',
    'I am not sure I will send the test plan by Thursday',
    'Thursday does not work for me',
    'Thursday is too early',
    'I’m off on Thursday so not then',
    'I will not send it tomorrow',
    'لن أرسله يوم الخميس.',
    'لا أستطيع يوم الخميس',
    'الخميس لا يناسبني',
    'يوم الخميس لن أكون موجودًا',
    'لن أستطيع اليوم',
    'مش يوم الخميس',
  ])('is left to the person: a day refused or doubted: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'I will send the minutes of 14 March.',
    'the events of Thursday',
    'I will send the Thursday meeting notes',
    'I will send the notes of Thursday meeting',
    'سأرسل محضر اجتماع الخميس.',
    'سأرسل محضر اجتماع يوم الخميس.',
    'سأرسل تقرير الأحد',
    'سأرسل نتائج اختبارات الخميس',
    'سأجهز عرض اليوم العالمي للصحة.',
    'نجهز لليوم المفتوح',
    'سنحتفل في اليوم الوطني',
  ])('is left to the person: a day that only names a thing: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'Thursday. The 18th, not the 11th.',
    'Thursday. I mean next week.',
    'I will send it by Thursday. Sorry, I mean Thursday next week.',
    'by Thursday. No wait, the week after.',
    'by Thursday. Next week.',
    'Thursday? No, the eighteenth.',
    'Thursday, actually next one',
    'الخميس، أقصد القادم',
    'سأرسلها يوم الخميس. أعني الأسبوع القادم.',
    'سأرسلها يوم الخميس. عفوًا، الأحد.',
    'يوم الخميس. القادم.',
    'الخميس الي بعده',
    'الخميس اللي بعده',
  ])('is left to the person: a day that the words after it take back: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'I will send the interface list by Thursday.',
    'I’ll send you the updated plan on Thursday',
    'As we agreed, I will send the plan on Thursday',
    'As promised, the fix goes to staging by Thursday, I will deploy it.',
    'I promised to send it on Thursday',
    'The report will be finished on Thursday',
    'It is scheduled on Thursday',
    'We are launching on Thursday',
    'No problem, I will send it on Thursday',
    'No, by Thursday',
    'The signed copy goes out on Thursday',
    'I talked to the vendor and will send the notes on Thursday',
    'سأرسل القائمة الخميس',
    'سأرسلها الخميس',
    'سأرسل التقرير مساء الخميس',
    'كما اتفقنا، سأرسل الخطة يوم الخميس',
    'تحدثت مع المورد وسأرسل الملاحظات يوم الخميس',
    'موعدنا الخميس',
    'التسليم الخميس',
    'سيكون التقرير جاهزًا يوم الخميس',
    'لا مشكلة، سأرسلها يوم الخميس',
    'أرسل القائمة يوم الخميس',
    'سأرسله لكم يوم الخميس صباحًا',
    'سنطلق النسخة الجديدة يوم الخميس',
    'قررنا أن نطلق يوم الخميس',
    'Decided: we go live on Thursday',
    'I will send it by Thursday. Sorry for the delay.',
    'I’ll have it done by Thursday',
    'I’ll get it done Thursday',
    'Done, and I will send the rest Thursday',
    'The list was wrong. I will send a new one by Thursday.',
    'You asked for the list: you will have it by Thursday',
    'I have sent the draft, and the final comes by Thursday',
    'Got it. Thursday.',
    'I’m on it, you’ll have them on Thursday.',
    'سأعدّل التقرير حسب ملاحظاتكم وأرسله يوم الخميس',
    'أعتمد القائمة الخميس',
    'I will call them on Thursday morning',
    'I will send the load test plan by Thursday. I will use the new server.',
    'If the vendor does not reply I will call them on Thursday',
    'The clinics need it by Thursday',
    'I will review the hard copy on Thursday',
    'I will send the list to the clinics that asked for it by Thursday',
    'The new server is needed by Thursday',
    'Please send the signed form by Thursday',
    'Can you share the agreed list by Thursday?',
    'I will be back with an answer on Thursday',
    'We should have it on Thursday',
    'Everything is ready, the rest comes Thursday',
    'I’ll make sure the team gets it on Thursday',
    'I’ll run the review on Thursday',
    'Hana will meet the vendor on Thursday',
    'Let me finish the draft on Thursday',
    'The call with the ministry is on Thursday',
    'I will close the open issues on Thursday',
    'Good, thanks. By Thursday then.',
    'I will do it myself on Thursday',
    'Not a problem, I’ll send it on Thursday',
    'Nothing blocks us now, so we launch on Thursday',
    'I have no more questions, I will send it on Thursday',
    'سأنهي الاختبارات الخميس',
    'سأجهز العرض يوم الخميس إن شاء الله',
    'سيصلكم التقرير يوم الخميس',
    'أنا أتولى ذلك، يوم الخميس',
    'الإطلاق يوم الخميس',
    'سنجتمع مع المورد يوم الخميس',
    'سأحضّر العرض الخميس',
    'لن أتأخر، سأرسلها يوم الخميس',
    'أكمل القائمة يوم الخميس',
    'خلاص، نطلق يوم الخميس',
    'سأرسل نسخة منها يوم الخميس',
    'أنهي المراجعة وأرسلها الخميس',
  ])('and one that is to come is read, whatever else its sentence says: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBe('2027-03-11');
  });

  it.each([
    'I will send it by Thursday. Update: delayed to next week.',
    'I will send it by Thursday. No, forget it, I need longer.',
    'I will send it by Thursday. I need another week.',
    'I will send it by Thursday. It has been postponed.',
    'I will send it by Thursday. Expect a delay.',
    'I will send it by Thursday, but I may need a few more days.',
    'I will send it by Thursday. We need two more weeks.',
    'I will send it by Thursday. It will take longer.',
    'I will send it by Thursday. I can’t make it.',
    'I will send it by Thursday. It will not be ready by then.',
    'I will send it by Thursday. Not sure I can.',
    'I will send it by Thursday. That is too tight, let me come back to you.',
    'I will send it by Thursday. Change of plan, the vendor is out.',
    'I will send it by Thursday. Let’s push it.',
    'I will send it by Thursday. It will be next week.',
    'I will send it by Thursday. It will be Sunday.',
    'I will send it by Thursday. I’d rather do it next week.',
    'I will send it by Thursday. I will send it when the vendor replies.',
    'I will send it by Thursday. No, the server is down.',
    'I will send it by Thursday... or not.',
    'I will send it by Thursday. That is no longer possible.',
    'I will send it by Thursday. We got an extension.',
    'سأرسله يوم الخميس. تأجل إلى الأسبوع القادم.',
    'سأرسله يوم الخميس. لن أستطيع.',
    'سأرسله يوم الخميس. تم التأجيل.',
    'سأرسله يوم الخميس. سنؤجله.',
    'سأرسله يوم الخميس. سيتأخر التسليم.',
    'سأرسله يوم الخميس. أحتاج أسبوعًا آخر.',
    'سأرسله يوم الخميس. أحتاج إلى وقت أطول.',
    'سأرسله يوم الخميس. لن يكون جاهزًا.',
    'سأرسله يوم الخميس. لا أظن ذلك.',
    'سأرسله يوم الخميس. تغير الموعد.',
    'سأرسله يوم الخميس. غيرت رأيي.',
    'سأرسله يوم الخميس. انسوا الأمر.',
    'سأرسله يوم الخميس. لا، المورد متأخر.',
    'سأرسله يوم الخميس. سيكون الأسبوع القادم.',
    'سأرسله يوم الخميس. سأرسله الأسبوع القادم.',
    'سأرسله يوم الخميس. خليها الأسبوع الجاي.',
    'سأرسله يوم الخميس. تم تمديد الموعد.',
    'سأرسله يوم الخميس. لا تنتظروه.',
    'هبعته الخميس. مش هقدر.',
    'برسله الخميس. ما أقدر.',
  ])('is left to the person: a day put off, or taken back for want of time, by what is said next: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'I was going to send it on Thursday but the vendor is late, so I will send it when they answer.',
    'I hoped to send it by Thursday, but I will need more time.',
    'I was planning to send it on Thursday.',
    'I wanted to send it by Thursday.',
    'It was supposed to go out on Thursday.',
    'The plan was to send it by Thursday.',
    'I would have sent it by Thursday.',
    'I would send it by Thursday if I had the data.',
    'كنت سأرسله يوم الخميس لكن المورد تأخر.',
    'كنت أنوي إرساله يوم الخميس.',
    'كان من المفروض أن أرسله يوم الخميس.',
    'كنت هبعته الخميس.',
    'أردت أن أرسله يوم الخميس.',
    'حاولت أن أنهيه يوم الخميس.',
  ])('is left to the person: a day that was only meant: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'If the vendor replies by Thursday, I will send the plan.',
    'When the vendor replies on Thursday I will send the plan.',
    'Provided the vendor replies by Thursday, I will send the plan.',
    'I will send it once the review is done on Thursday.',
    'I will send it after the vendor comes on Thursday.',
    'I will send it early because I will be away on Thursday.',
    'Let me check if I can send it by Thursday.',
    'I will send the plan as the vendor visits on Thursday.',
    'إذا رد المورد يوم الخميس، سأرسل الخطة.',
    'إذا وصل الرد يوم الخميس سأرسل الخطة.',
    'عندما أعود يوم الخميس سأرسل الخطة.',
    'إن رد المورد يوم الخميس سأرسل الخطة.',
    'لما يرد المورد الخميس هبعته.',
    'سأرسلها بعدما يرد المورد يوم الخميس.',
    'سأرسله مبكرًا لأني سأكون غائبًا يوم الخميس.',
  ])('is left to the person: a day in a condition, a reason or a time that is not the promise’s own: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'I have a dentist appointment on Thursday, I will send it after that.',
    'I am at the ministry on Thursday, I will send it afterwards.',
    'The vendor visits on Thursday, I will send the plan.',
    'The vendor visits on Thursday. I will send the plan after that.',
    'The vendor visits on Thursday. I will send the plan.',
    'I will send the plan. The review is on Thursday.',
    'Hana will meet the vendor on Thursday, and I will send the notes.',
    'We have a meeting on Thursday.',
    'On Thursday I have an appointment, I will send it after.',
    'I will prepare the slides for the meeting on Thursday.',
    'I will send the figures for Thursday.',
    'عندي موعد طبيب يوم الخميس، سأرسله بعده.',
    'المورد يزورنا يوم الخميس. سأرسل الخطة بعد ذلك.',
    'الإطلاق يوم الخميس. سأكتب الملاحظات.',
    'هناء ترجع يوم الخميس، سأسألها.',
    'الخميس عندي طبيب، برسلها بعدين.',
    'الاجتماع يوم الخميس وسأكتب المحضر.',
    'لدينا اجتماع مع الوزارة يوم الخميس، وسأجهز العرض.',
    'سأجهز العرض للاجتماع يوم الخميس.',
    'سأرسل نتائج الاختبار ليوم الخميس.',
  ])('is left to the person: the day of something else than what is promised: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'سأرسل ملاحظات اليوم.',
    'سأرسل محضر 15 أبريل.',
    'سأرسل محضر اليوم.',
    'سأرسل محضر اجتماع بتاريخ 15 أبريل.',
    'سأرسل تقرير 15 أبريل.',
    'سأرسل صور 15 أبريل.',
    'سأرسل ملاحظات اجتماع غد.',
    'سأنهي أعمال اليوم.',
    'سأرسل نماذج الخميس.',
    'سأرسل تعديلات الخميس.',
    'I will send 15 April minutes.',
  ])('is left to the person: a thing named by its day, in every form of a day: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBeNull();
  });

  it.each([
    'هبعته الخميس.',
    'بخلصه الخميس.',
    'بسلمه الخميس.',
    'هيوصلك الخميس.',
    'حنسلمها الخميس.',
    'راح أرسله الخميس.',
    'برسل القائمة الخميس.',
    'خلاص الخميس.',
    'سأتصل بخالد الخميس.',
    'سأجتمع مع سلمى الخميس.',
    'سأسلم مسودة الخميس.',
    'سأرسلها لك الخميس.',
    'سأرسل نسخة جديدة الخميس.',
    'سأرسل تقريري الخميس.',
    'سأسلمه الخميس بدون تأخير.',
    'ولا يهمك، هبعته الخميس.',
    'I will send it by Thursday without fail.',
    'I will send it by Thursday no matter what.',
  ])('and an everyday promise of one is read: the verbs of speech, a name before the day, what it is done without: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBe('2027-03-11');
  });

  it.each([
    'I will send it by Thursday. Let me know if you need it sooner.',
    'I will send it by Thursday. I will let you know when it is sent.',
    'I will send it by Thursday. After that we review it.',
    'I will send it by Thursday. It is not ready yet.',
    'I will send it by Thursday so that we do not delay the clinics.',
    'I will send it by Thursday if the vendor replies.',
    'I will send the plan by Thursday. Hana, can you review it?',
    'I hoped to send it sooner, but I will send it by Thursday.',
    'I was ill, so I will send it on Thursday.',
    'I was hoping you could send it by Thursday.',
    'Let me know if you can send it by Thursday.',
    'If possible, send it by Thursday.',
    'I will meet the vendor on Thursday and send the notes.',
    'Thursday works, I will send it.',
    'سأرسله يوم الخميس. بعد ذلك نراجعه.',
    'سأنهيه يوم الخميس. هو شبه جاهز.',
    'سأرسله يوم الخميس دون تأخير.',
    'كنت مريضًا، وسأرسله يوم الخميس.',
    'لو سمحت أرسلها يوم الخميس.',
    'إذا لم يردوا سأتصل بهم يوم الخميس.',
    'سأتصل بالوزارة يوم الخميس لتأكيد الموعد.',
    'الخميس مناسب، سأرسله.',
  ])('and one that what stands around it leaves alone is read: %s', (text) => {
    expect(on(text, WEDNESDAY)).toBe('2027-03-11');
  });

  it('leaves each day of a message to its own sentence', () => {
    const text = 'We met on Sunday. I will send the notes by Thursday, and not by Tuesday.';
    expect(['on Sunday', 'by Thursday', 'by Tuesday'].map((words) => dateOfWords(text, words, WEDNESDAY, calendar)?.on ?? null)).toEqual([null, '2027-03-11', null]);
    expect(dateOfWords('سأرسل الخطة يوم الخميس. لن أرسل القائمة يوم الأحد.', 'يوم الأحد', WEDNESDAY, calendar)).toBeNull();
    expect(dateOfWords('سأرسل الخطة يوم الخميس. لن أرسل القائمة يوم الأحد.', 'يوم الخميس', WEDNESDAY, calendar)).toMatchObject({ on: '2027-03-11' });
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

describe('the day a quoted promise is to be kept by', () => {
  const quoted = (text: string, quote: string, on = '2027-03-10', editedOn: string | null = null) => ({ text, quote, on, editedOn });
  const due = (words: string, ...quotes: ReturnType<typeof quoted>[]) => dueSaid(quotes, words, calendar)?.on ?? null;

  it('is read where its words stand in the quote, and not where the message says them of something else', () => {
    const text = 'The list goes out by Thursday. I will send the plan by Thursday next week.';
    expect(due('by Thursday', quoted(text, 'The list goes out by Thursday.'))).toBe('2027-03-11');
    expect(due('by Thursday', quoted(text, 'I will send the plan by Thursday'))).toBeNull();
    const arabic = 'القائمة جاهزة يوم الخميس. سأرسل الخطة يوم الخميس القادم.';
    expect(due('يوم الخميس', quoted(arabic, 'القائمة جاهزة يوم الخميس.'))).toBe('2027-03-11');
    expect(due('يوم الخميس', quoted(arabic, 'سأرسل الخطة يوم الخميس'))).toBeNull();
  });

  it('is counted from the last of two quotes that name it, and is none when no quote does', () => {
    const [asks, yes] = [quoted('Can you send it by Thursday?', 'Can you send it by Thursday?', '2027-03-03'), quoted('Yes, by Thursday.', 'Yes, by Thursday.')];
    expect(due('by Thursday', asks, yes)).toBe('2027-03-11');
    expect(due('by Thursday', yes, asks)).toBe('2027-03-04');
    expect(due('by Sunday', asks, yes)).toBeNull();
    expect(due('by Thursday', quoted('Yes, on Thursday, 18 March.', 'Yes, by Thursday'))).toBeNull();
    expect(due(' ', yes)).toBeNull();
  });

  it('reads words that run on past the quote, and what an edit put after it', () => {
    expect(due('on Thursday, 18 March', quoted('I will send it on Thursday, 18 March.', 'I will send it on Thursday'))).toBe('2027-03-18');
    expect(due('by Thursday', quoted('I will send it by Thursday. Sorry, I mean Thursday next week.', 'I will send it by Thursday.'))).toBeNull();
    expect(due('by tomorrow', quoted('I will send it by tomorrow.', 'I will send it by tomorrow.', '2027-03-08', '2027-03-10'))).toBeNull();
  });

  it('is none when another is offered in its place, and stays when the other is the day of something else', () => {
    const [promise, words] = ['I will send the plan by Thursday', 'by Thursday'];
    for (const more of [' or Sunday.', '. Or maybe Sunday.', ', no, Sunday.', ' and Sunday.', ', Sunday.', '. Edit: Sunday, not Thursday.', '. Update: by Sunday.', ', or even Sunday.', '. Or maybe next week.'])
      expect([more, due(words, quoted(promise + more, promise))]).toEqual([more, null]);
    expect(due('Thursday', quoted('I will send the plan on Sunday or Thursday.', 'I will send the plan on Sunday or Thursday.'))).toBeNull();
    for (const more of ['. The review is on Sunday.', '. Sunday I am away.', ', and Hana presents it on Sunday.', ', not Sunday.', ', 11 March 2027.', '. By Thursday, yes.'])
      expect([more, due(words, quoted(promise + more, promise))]).toEqual([more, '2027-03-11']);
    const [arabic, day] = ['سأرسل الخطة يوم الخميس', 'يوم الخميس'];
    for (const more of [' أو الأحد.', '. أو ربما الأحد.', '، لا، الأحد.', ' والأحد.', '، الأحد.', '. تعديل: الأحد.', '. تحديث: يوم الأحد.', ' أو حتى الأحد.', '. أو ربما الأسبوع القادم.'])
      expect([more, due(day, quoted(arabic + more, arabic))]).toEqual([more, null]);
    for (const more of ['. المراجعة يوم الأحد.', '، وتعرضها هناء يوم الأحد.', '، ١١ مارس ٢٠٢٧.']) expect([more, due(day, quoted(arabic + more, arabic))]).toEqual([more, '2027-03-11']);
  });

  it('is none when the words around the quote doubt the promise', () => {
    for (const doubt of ['I am not sure ', "I don't think ", 'I doubt ', 'I cannot promise ']) expect([doubt, due('by Thursday', quoted(`${doubt}I will send the plan by Thursday.`, 'I will send the plan by Thursday'))]).toEqual([doubt, null]);
    for (const doubt of ['لست متأكدًا أني ', 'لا أظن أني ', 'أشك أني ', 'لا أعدكم بأني ']) expect([doubt, due('يوم الخميس', quoted(`${doubt}سأرسل الخطة يوم الخميس.`, 'سأرسل الخطة يوم الخميس'))]).toEqual([doubt, null]);
  });

  it.each([
    ['Can you send it by Thursday?', 'by Thursday', ['Yes, but not before Sunday.', 'Yes, but next week.', 'Yes, once the vendor replies.', 'Yes, after the review.', 'Yes, a bit later.', 'Yes, but I need more time.', 'Yes, on Sunday.', 'Yes, at the end of the month.', 'Yes, but it may take a few more days.'], ['Yes.', 'Yes, I will send it.', 'Yes, and I will book the training hall too.', 'Yes, by Thursday.', 'Sure, I will let you know when it is sent.', 'No problem.']],
    ['هل ترسلها يوم الخميس؟', 'يوم الخميس', ['نعم، لكن الأسبوع القادم.', 'نعم، لكن ليس قبل الأحد.', 'نعم، بعد المراجعة.', 'نعم، لما يرد المورد.', 'نعم، بس أحتاج وقتًا أطول.', 'نعم، نهاية الشهر.'], ['نعم.', 'نعم، سأرسلها.', 'نعم، وسأحجز قاعة التدريب أيضًا.', 'تمام، يوم الخميس.', 'لا مشكلة.']],
  ])('of a request is the one asked for only while the answer leaves it there: %s', (asks, words, moved, stands) => {
    for (const answer of moved) expect([answer, due(words, quoted(asks, asks), quoted(answer, answer))]).toEqual([answer, null]);
    for (const answer of stands) expect([answer, due(words, quoted(asks, asks), quoted(answer, answer))]).toEqual([answer, '2027-03-11']);
    // Whatever part of the answer Deputy quoted.
    expect(due(words, quoted(asks, asks), quoted(moved[0]!, moved[0]!.slice(0, 3)))).toBeNull();
  });

  it('is not read from an answer that only repeats a day the request says is another', () => {
    expect(due('by Thursday', quoted('Can you send it by Thursday next week?', 'Can you send it by Thursday next week?'), quoted('Yes, by Thursday.', 'Yes, by Thursday.'))).toBeNull();
    expect(due('يوم الخميس', quoted('هل ترسلها يوم الخميس القادم؟', 'هل ترسلها يوم الخميس القادم؟'), quoted('نعم، يوم الخميس.', 'نعم، يوم الخميس.'))).toBeNull();
    expect(due('by Thursday', quoted('Can you send it by Sunday?', 'Can you send it by Sunday?'), quoted('By Thursday, yes.', 'By Thursday, yes.'))).toBe('2027-03-11');
  });

  it('is the one asked for beside what the answer says of something else, and none once its next sentence takes it back', () => {
    const asks = quoted('Can you send the badge sheet by Thursday?', 'Can you send the badge sheet by Thursday?');
    for (const more of [' I am travelling on Sunday.', ' The lift was delayed again.', ' Thanks for asking.']) expect([more, due('by Thursday', asks, quoted(`Yes, I will.${more}`, 'Yes, I will.'))]).toEqual([more, '2027-03-11']);
    for (const more of [' Sorry, make that Sunday.', ' I need more time.', ' The badge sheet comes next week.']) expect([more, due('by Thursday', asks, quoted(`Yes, I will.${more}`, 'Yes, I will.'))]).toEqual([more, null]);
  });

  it('is never a day before the one it was said on', () => {
    expect(due('3 March 2027', quoted('I will send the minutes of 3 March 2027.', 'I will send the minutes of 3 March 2027.'))).toBeNull();
    expect(due('2027-03-10', quoted('I will send it on 2027-03-10.', 'I will send it on 2027-03-10.'))).toBe('2027-03-10');
  });
});

describe('what else the same person says, beside a promise for a day', () => {
  const bears = (promise: string, text: string, on = '2027-03-09') => bearsOn(promise, '2027-03-11', { text, on, editedOn: null }, calendar);

  it.each([
    ['I will send the interface list to Bayan by Thursday.', ['And I will call the hosting company on Sunday.', 'The stand-up is at nine on Sunday, by the way.', 'Unfortunately the lift is broken again.', 'The server delivery was delayed.', 'Can someone lend me a charger until tomorrow?', 'I am travelling on Sunday.', 'The list is long.', 'By Thursday, as I said.']],
    ["I'll have the slides ready by Thursday.", ['Room booking I will do tomorrow.', 'I am off on Sunday by the way.']],
    ['سأنهي فحص البيانات يوم الخميس.', ['وسأتصل بشركة الاستضافة غدا.', 'للأسف المصعد معطل.', 'سأكون في إجازة الأسبوع القادم.', 'هذا الجزء الأول.', 'البيانات كثيرة.']],
    ['سأجهز العرض قبل يوم الخميس.', ['وحجز القاعة علي، أخلصه يوم الأحد.']],
  ])('is nothing to it when it moves no day, or speaks of something else: %s', (promise, others) => {
    for (const text of others) expect([text, bears(promise, text)]).toEqual([text, null]);
  });

  it.each([
    ['I will send the food sheet by Thursday.', ['Sorry, make that Sunday.', 'Oh wait.', 'I mean Sunday.', 'Sorry, I meant Thursday next week.', 'I need more time.', 'It is delayed.', 'Sunday.', 'Next week.'], ['I will send the food sheet next week instead.', 'I need more time for the food sheet, I will send it next week.', 'I will send the food sheet by Sunday instead of Thursday.', 'I will send it next week.']],
    ['سأرسل كشف الإيجار يوم الخميس.', ['أقصد الأحد.', 'عفوا، الأحد.', 'أحتاج يومين إضافيين.', 'لن أستطيع.', 'الأسبوع القادم.'], ['سأرسل كشف الإيجار الأسبوع القادم.', 'سأرسل كشف الإيجار يوم الأحد بدلا من الخميس.']],
  ])('can only be about it when it says nothing of its own, and may be when it shares a word: %s', (promise, bare, shares) => {
    for (const text of bare) expect([text, bears(promise, text)]).toEqual([text, 0]);
    for (const text of shares) expect([text, bears(promise, text)! > 0]).toEqual([text, true]);
  });

  it('is counted from its own day: "by Thursday" said on Thursday is another', () => {
    expect([bears('I will send it by Thursday.', 'By Thursday.'), bears('I will send it by Thursday.', 'By Thursday.', '2027-03-11')]).toEqual([null, 0]);
  });

  // The ways nobody listed are a known limit (docs/conversation.md section 6.5): the promise's own words stand beside its day.
  it.each(["Let's say next week.", 'Better next week.', 'not this one but the next.', 'Hold on, I have to check with Hana first.', "Don't count on it though.", 'Maybe Sunday.', 'خلها الأسبوع الجاي.', 'اجعلها الأسبوع القادم.', 'قصدت الخميس القادم.'])('is missed where it takes a day back in a way that is on no list: %s', (text) => {
    expect(bears('I will send the food sheet by Thursday.', text)).toBeNull();
  });
});

describe('a day that is read though it should be asked for, which is a known limit too', () => {
  it.each([
    ['Maybe I will send it by Thursday.', 'by Thursday'],
    ['ربما أرسله يوم الخميس.', 'يوم الخميس'],
    ['I will send it and Hana will check it on Thursday.', 'on Thursday'],
  ])('%s', (text, words) => {
    expect(dateOfWords(text, words, MONDAY, calendar)).toEqual({ on: '2027-03-11', words });
  });
});

describe('a promise among other words', () => {
  it('is known by whoever says them speaking for themselves', () => {
    for (const text of ['I will book the hall.', "Thanks. I'll book the hall.", 'سأحجز القاعة.', 'شكرا، وسأحجز القاعة.']) expect([text, holdsPromise(text)]).toEqual([text, true]);
    for (const text of ['Hana will book the hall.', 'Thanks!', 'The hall is booked.', '', 'هناء ستحجز القاعة.', 'القاعة محجوزة.']) expect([text, holdsPromise(text)]).toEqual([text, false]);
  });
});
