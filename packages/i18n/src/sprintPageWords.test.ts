import { describe, expect, it } from 'vitest';
import { sprintPageWords } from './index';
import { backlogPageAr } from './messages/backlogPageAr';
import { backlogPageEn } from './messages/backlogPageEn';
import { planningPageAr } from './messages/planningPageAr';
import { planningPageEn } from './messages/planningPageEn';
import { sprintPageAr } from './messages/sprintPageAr';
import { sprintPageEn } from './messages/sprintPageEn';

const en = sprintPageWords('en', '2027-03-10');
const ar = sprintPageWords('ar', '2027-03-10');
const bare = (words: string) => words.replace(/[\u2066-\u2069]/g, '').replace(/\s/g, ' ');

/** Every line of a file of words, by where it stands. */
const lines = (of: object, at = ''): [string, string][] => Object.entries(of).flatMap(([key, value]) => (typeof value === 'string' ? [[`${at}${key}`, value] as [string, string]] : lines(value as object, `${at}${key}.`)));

describe('what Sprint and Flow say', () => {
  it('lets a party’s name go on to the next line, and keeps a person’s on one', () => {
    expect(ar.parties(['Wadi Ghaim Pharmacies', 'مجموعة قمر'])).toBe('\u2068Wadi Ghaim Pharmacies\u2069 ومجموعة قمر');
    expect(ar.names(['Reem Khatib'])).toBe('\u2068Reem\u00a0Khatib\u2069');
    expect(en.parties(['Wadi Ghaim Pharmacies', 'Qamar Health Group'])).toBe('Wadi Ghaim Pharmacies and Qamar Health Group');
  });

  it.each([
    [sprintPageEn, sprintPageAr],
    [planningPageEn, planningPageAr],
    [backlogPageEn, backlogPageAr],
  ])('fills the same places in both languages', (english, inArabic) => {
    const places = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].filter((p) => p !== '{count}').sort();
    const arabic = new Map(lines(inArabic));
    for (const [at, words] of lines(english)) {
      const other = arabic.get(at);
      // Where English says the bare number, Arabic may say the whole counted phrase, which says it too.
      if (other !== undefined) expect([at, places(words.includes('{n}') ? other.replace('{count}', '{n}') : other)]).toEqual([at, places(words)]);
    }
  });

  it('says how long the sprint still has', () => {
    expect(en.togo(2, false)).toBe('2 working days to go');
    expect(en.togo(1, false)).toBe('its last day');
    expect(en.togo(0, true)).toBe('past its end');
    expect(bare(ar.togo(2, false))).toBe('بقي يوما عمل');
  });

  it('says a limit in words, and never as a warning until it is passed', () => {
    expect(en.held(1, 3)).toBe('1 of 3 allowed');
    expect(en.held(3, 3)).toBe('3 of 3, its limit');
    expect(en.held(4, 3)).toBe('4, over its limit of 3');
  });

  it('counts the answers that are in, and names nobody who has none', () => {
    expect(en.heard({ asked: 4, answered: 0, toCome: 4 })).toBe('No answer is in yet, 4 are to come');
    expect(bare(en.heard({ asked: 4, answered: 3, toCome: 1 }))).toBe('3 of 4 answers are in');
    expect(en.heard({ asked: 4, answered: 4, toCome: 0 })).toBe('All 4 answers are in');
    for (const said of [en, ar]) expect(said.heard({ asked: 4, answered: 3, toCome: 1 })).not.toMatch(/\{/);
  });

  it('keeps a typed name apart, and its usual name for a column that has none', () => {
    expect(en.column({ name: null, preset: 'in_progress' })).toBe('In progress');
    expect(bare(en.column({ name: 'With the pharmacist', preset: null }))).toBe('With the pharmacist');
    expect(bare(en.sprint({ number: 4, name: null }))).toBe('Sprint 4');
    expect(bare(en.first('Record {name}’s answer', 'Reem Khatib'))).toBe('Record Reem’s answer');
  });
});
