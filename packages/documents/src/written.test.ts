import { describe, expect, it } from 'vitest';
import { dateAppears, dayOrders, writtenDates } from './values';

/** Each date with the words it stands in. */
const read = (text: string) => writtenDates(text).map((d) => [d.on, text.slice(d.start, d.end)]);

describe('the dates a contract writes', () => {
  it('stand each in their own sentence', () => {
    expect(read('M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration complete: 30 April 2027.')).toEqual([
      ['2027-01-17', 'M1 Project kick-off: 17 January 2027.'],
      ['2027-03-07', 'M2 Solution design document accepted: 7 March 2027.'],
      ['2027-04-30', 'M3 Integration complete: 30 April 2027.'],
    ]);
  });
  it('are read in Arabic, with Arabic digits, and two of one sentence are both given', () => {
    const clause = 'تبدأ المجموعة الأولى في ٧ مارس ٢٠٢٧، على أن تنتهي جميع المجموعات في موعد أقصاه ٣٠ مايو ٢٠٢٧. وتُصرف الدفعة بعد ذلك.';
    const sentence = 'تبدأ المجموعة الأولى في ٧ مارس ٢٠٢٧، على أن تنتهي جميع المجموعات في موعد أقصاه ٣٠ مايو ٢٠٢٧.';
    expect(read(clause)).toEqual([
      ['2027-03-07', sentence],
      ['2027-05-30', sentence],
    ]);
  });
  it('keep a sentence whole where a point only shortens a word, and end it at a line’s end', () => {
    expect(read('Under Order No. 5 of Gulf Co. Ltd the site opens on 3 May 2027.\nNothing else is dated.')).toEqual([['2027-05-03', 'Under Order No. 5 of Gulf Co. Ltd the site opens on 3 May 2027.']]);
  });
  it('cut a long sentence between words, around the date', () => {
    const long = `The Supplier shall, having regard to every requirement of the Client that is set out in the schedules and in any instruction given in writing before that day, deliver the portal by 31 August 2027, together with its manuals, its test records and everything else that the Client reasonably asks for in order to use it.`;
    const [[on, words]] = read(long) as [[string, string]];
    expect(on).toBe('2027-08-31');
    expect(words).toContain('31 August 2027');
    expect(words.length).toBeLessThanOrEqual(140);
    expect(writtenDates(long)[0]!.cut).toEqual([true, true]);
    expect(writtenDates('Go-live is on 3 May 2027.')[0]!.cut).toEqual([false, false]);
    expect(long).toMatch(new RegExp(`(^| )${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(,| |$)`));
  });
  it('say of a Hijri date only that it is there', () => {
    expect(read('يبدأ العمل في 15/06/1448هـ. وينتهي في 1 رمضان 1448.')).toEqual([
      [null, 'يبدأ العمل في 15/06/1448هـ.'],
      [null, 'وينتهي في 1 رمضان 1448.'],
    ]);
    expect(read('It starts on 1448-06-15.')).toEqual([[null, 'It starts on 1448-06-15.']]);
  });
  it('say where in the text the day itself stands', () => {
    const text = 'Go-live shall take place no later than 31 August 2027.';
    expect(writtenDates(text).map((d) => text.slice(...d.at))).toEqual(['31 August 2027']);
  });
  it('are none where a text has none', () => {
    expect(writtenDates('Payment is due within 30 days of the invoice, in May.')).toEqual([]);
  });
});

/** 5 June or 6 May: a day in figures is taken only where the contract itself, or somebody who knows it, says which. */
describe('a day written in figures', () => {
  const both = ['2027-06-05', '2027-05-06'];
  const either = (text: string, order?: 'day_first' | 'month_first') => writtenDates(text, order).map((d) => d.on ?? d.either);

  it('is given both ways where it can be read two ways, and as itself where it can’t', () => {
    expect(either('Work starts on 05/06/2027.')).toEqual([both]);
    expect(either('يبدأ العمل في ٠٥/٠٦/٢٠٢٧.')).toEqual([both]);
    expect(either('Payments fall on 31/03/2027, 03/31/2028, 05.05.2027 and 2027-06-05.')).toEqual(['2027-03-31', '2028-03-31', '2027-05-05', '2027-06-05']);
  });
  it('takes the order that it is known to be written in', () => {
    expect(either('Work starts on 05/06/2027.', 'day_first')).toEqual(['2027-06-05']);
    expect(either('Work starts on 05/06/2027.', 'month_first')).toEqual(['2027-05-06']);
    // A day that one order can't read stays the day it is.
    expect(either('Work ends on 31/03/2028.', 'month_first')).toEqual(['2028-03-31']);
  });
  it('is no Gregorian day, however it is read, in a Hijri year', () => {
    expect(writtenDates('Work starts on 05/06/1448.').map((d) => [d.on, d.either])).toEqual([[null, null]]);
  });
  it('is read as the contract’s other days in figures are', () => {
    expect(dayOrders(['Work starts on 05/06/2027 and ends on 31/03/2028.'])).toEqual(['day_first']);
    expect(dayOrders(['Work starts on 05/06/2027 and ends on 03/31/2028.'])).toEqual(['month_first']);
    // The annex settles it for the contract, and what a contract shows of itself isn't changed by an answer.
    expect(dayOrders(['Work starts on 05/06/2027.', 'It ends on 31/03/2028.'], 'month_first')).toEqual(['day_first', 'day_first']);
  });
  it('is asked where nothing settles it, or two days settle it differently', () => {
    expect(dayOrders(['Work starts on 05/06/2027, signed on 4 March 2027 and 05/05/2027.'])).toEqual([null]);
    expect(dayOrders(['Paid on 31/03/2027 and 03/31/2028.'])).toEqual([null]);
    expect(dayOrders(['Paid on 31/03/2027.', 'Paid on 03/31/2028.', 'Paid on 05/06/2027.'])).toEqual(['day_first', 'month_first', null]);
    expect(dayOrders(['Work starts on 05/06/2027.'], 'month_first')).toEqual(['month_first']);
    // A Hijri day says nothing of the others.
    expect(dayOrders(['Signed on 25/06/1448, work starts on 05/06/2027.'])).toEqual([null]);
  });
  it('is found in a quote the way its contract writes it', () => {
    expect(dateAppears('2027-06-05', ['Work starts on 05/06/2027.'])).toBe(true);
    expect(dateAppears('2027-06-05', ['Work starts on 05/06/2027.'], 'month_first')).toBe(false);
    expect(dateAppears('2028-03-31', ['Work ends on 03/31/2028.'])).toBe(true);
  });
});

/** A form that nobody thought of costs a line, and not a missed date. */
describe('what looks like a date', () => {
  const open = (text: string) => writtenDates(text).flatMap((d) => (d.open ? [[text.slice(...d.at), d.open]] : []));
  const seen = (text: string) => writtenDates(text).map((d) => d.on ?? d.either ?? d.open ?? 'hijri');

  it('is read where its parts are joined by dashes', () => {
    expect(seen('Starts 3-Mar-2027, 03-MAR-2027 and 3-Mar-27; ends 30-November-2027.')).toEqual(['2027-03-03', '2027-03-03', '2027-03-03', '2027-11-30']);
    expect(dateAppears('2027-03-03', ['Commencement date: 3-Mar-2027'])).toBe(true);
    expect(seen('3-Mar-275 and 13-3-Marble')).toEqual([]);
  });
  it('is given as it is written where it is not read', () => {
    for (const date of [
      '3/Mar/2027', '3.Mar.2027', '3-Mar.-2027', "3 March '27", '3/Mar/27', 'the 3rd day of March 2027', '3rd day of March, in the year 2027', '2027 March 3', '2027, 3 March', 'March/3/2027',
      '2027/03/05', '2027-3-5', '5 / 6 / 2027', '5/6/27', '05-06-27', '05.06.27', '3 من شهر مارس عام 2027', '3 مارس (آذار) 2027', '٢٠٢٧/٣/٥',
    ])
      expect([date, open(`Work starts on ${date}, as agreed.`)]).toEqual([date, [[date.replace(/^the /, ''), 'unread']]]);
  });
  it('says so where it is clear and there is no such day', () => {
    for (const date of ['31/04/2027', '13/14/2027', '2027-02-30', '31 April 2027', 'February 30, 2027', '31-Apr-2027', '٣١/٠٤/٢٠٢٧']) expect([date, open(`Work starts on ${date}, as agreed.`)]).toEqual([date, [[date, 'no_such_day']]]);
  });
  it('is a month with no day where something is due in it', () => {
    for (const [text, date] of [
      ['The portal goes live by the end of June 2027.', 'end of June 2027'], ['It is handed over no later than end June 2027.', 'end June 2027'], ['Payment before the end of June, 2027.', 'end of June, 2027'],
      ['The report is due by June 2027.', 'June 2027'], ['Training takes place during the month of June 2027.', 'June 2027'], ['Ready not later than Sept. 2027.', 'Sept. 2027'],
      ['يُسلَّم التطبيق بنهاية يونيو 2027.', 'بنهاية يونيو 2027'], ['ينتهي العمل قبل نهاية شهر يونيو من عام 2027.', 'نهاية شهر يونيو من عام 2027'], ['يُقدَّم التقرير في موعد أقصاه يونيو ٢٠٢٧.', 'يونيو ٢٠٢٧'], ['تُعقد الدورة خلال شهر يونيو 2027.', 'يونيو 2027'],
    ] as const)
      expect([text, open(text)]).toEqual([text, [[date, 'no_day']]]);
    // A day of that month is that day, and a Hijri month is in its own calendar.
    expect(seen('Payment by 4 June 2027 and before June 5, 2027.')).toEqual(['2027-06-04', '2027-06-05']);
    expect(seen('يُسلَّم قبل نهاية رمضان 1448.')).toEqual(['hijri']);
  });
  it('is no more than a line for each, and never one that is read already', () => {
    expect(seen('M1: 17 January 2027. M2: 05/06/2027. M3: 3/Mar/2027. M4: 2027-06-05.')).toEqual(['2027-01-17', ['2027-06-05', '2027-05-06'], 'unread', '2027-06-05']);
  });
  it('is a Hijri date where its year or its month is', () => {
    for (const date of ['1448/9/15', '15 رمضان سنة 1448', '30/02/1448', '1448/9/15هـ']) expect([date, seen(`يبدأ العمل في ${date}`)]).toEqual([date, ['hijri']]);
  });
  it('is no number, clause, telephone or amount', () => {
    for (const text of [
      'Under clause 12.4.21 and clause 3.3.27, read with 4.1.2.20', 'Version 1.2.27 of the portal', 'Call 011-234-5678, 050 123 4567 or 966-11-234-5678', 'The fee is SAR 1,800,000.00 or SAR 41.400.000', 'Tender No. 4417/12/2027 and CT-2027-03-118',
      'ISO 9001:2015, 2027 and 2028', 'within 30 days of March 2027', 'March 2027 and the 15 clinics', 'The report for March 2027', 'Prices as published in June 2026', 'In May 12 people came', 'at most 24/7/365', '45/60/2027', 'from 10:30 to 12:45', '192.168.10.20', 'Rooms 3-4-5', 'The 2027 plan, section 4', 'A ratio of 1/2/3',
    ])
      expect([text, writtenDates(text).map((d) => text.slice(...d.at))]).toEqual([text, []]);
  });
});

it('are looked for in one go, however long a paragraph is and whatever it repeats', () => {
  // The time it takes grows with the length of the words, never with its square: one small file would keep the server busy for hours.
  const time = (words: string) => {
    const began = performance.now();
    expect(writtenDates(words)).toEqual([]);
    return performance.now() - began;
  };
  for (const word of ['end ', 'by the end of the month ', 'قبل ', 'نهاية شهر ', 'من عام ', '12 ', 'March ', '1/', '. ', 'a']) expect([word, time(word.repeat(Math.ceil(100_000 / word.length))) < 2500]).toEqual([word, true]);
  expect(writtenDates('The report is due by the end of the month of March 2027.')).toMatchObject([{ open: 'no_day' }]);
  expect(writtenDates('يسلَّم قبل نهاية شهر مارس من عام 2027.')).toMatchObject([{ open: 'no_day' }]);
}, 30_000);
