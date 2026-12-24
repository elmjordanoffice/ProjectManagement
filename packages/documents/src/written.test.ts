import { describe, expect, it } from 'vitest';
import { writtenDates } from './values';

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
