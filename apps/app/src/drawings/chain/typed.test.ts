import { describe, expect, it } from 'vitest';
import { chainWords } from '@almodeer/i18n';
import { typedDay } from './typed';

const TODAY = '2027-03-10';

describe('a date that is typed', () => {
  it('is read with its year or without it, in both languages', () => {
    for (const text of ['14 April 2027', '14 April', '14 apr', 'April 14', '14/4', '14/4/2027', '2027-04-14', '14 أبريل', '١٤ أبريل', ' 14 April ']) expect(typedDay(text, TODAY), text).toBe('2027-04-14');
  });

  it('is the next time that day comes, where no year is given', () => {
    expect(typedDay('9 March', TODAY)).toBe('2028-03-09');
    expect(typedDay('10 March', TODAY)).toBe('2028-03-10');
    expect(typedDay('11 March', TODAY)).toBe('2027-03-11');
    expect(typedDay('29 February', TODAY)).toBe('2028-02-29');
  });

  it('stays the day that was written where its year is, though it is past: the ruler says which days it takes', () => {
    expect(typedDay('9 March 2027', TODAY)).toBe('2027-03-09');
  });

  it('is nothing where it isn’t one day', () => {
    for (const text of ['', 'April', 'next week', '31 April', '14', '31/4']) expect(typedDay(text, TODAY), text).toBeNull();
  });

  it('reads the example the ruler gives when it can’t', () => {
    for (const locale of ['en', 'ar'] as const) {
      const example = /(?:like |مثل )([^.]+)\./u.exec(chainWords(locale, TODAY).ruler.unread('2027-04-14'))?.[1] ?? '';
      expect(typedDay(example, TODAY), example).toBe('2027-04-14');
    }
  });
});
