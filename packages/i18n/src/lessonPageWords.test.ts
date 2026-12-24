import { describe, expect, it } from 'vitest';
import { lessonPageWords } from './lessonPageWords';

const TODAY = '2027-03-10';
const en = lessonPageWords('en', TODAY);
const ar = lessonPageWords('ar', TODAY);
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('the words of a lesson', () => {
  it('give the day it was written down, with its year where that is another year', () => {
    expect(bare(en.writtenOn('2027-03-09', null))).toBe('Written down on 9 March');
    expect(bare(en.writtenOn('2026-11-23', null))).toBe('Written down on 23 November 2026');
    expect(bare(ar.writtenOn('2027-03-09', null))).toBe('سُجّل في 9 مارس');
  });

  it('name who wrote it where the record holds them', () => {
    expect(bare(en.writtenOn('2027-03-09', 'Hana Aziz'))).toBe('Written down on 9 March, by Hana Aziz');
    expect(bare(ar.writtenOn('2027-03-09', 'Hana Aziz'))).toBe('سُجّل في 9 مارس، من Hana Aziz');
  });

  it('keep an English name whole beside Arabic words', () => {
    expect(ar.writtenOn('2027-03-09', 'Hana Aziz')).toMatch(/\u2068Hana\sAziz\u2069/);
  });
});
