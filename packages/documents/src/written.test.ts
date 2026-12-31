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
