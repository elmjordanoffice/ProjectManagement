import { describe, expect, it } from 'vitest';
import { contractPageWords, ofHundred, penaltyWords, promiseWaits, useAllWords, type PenaltyForWords, type PromiseForWords } from './contractPageWords';
import { pluralise } from './format';

const plain = (text: string | null) => text?.replace(/[\u2068\u2069\u200f\u200e]/g, '').replace(/\u00a0/g, ' ') ?? null;
const promise = (p: Partial<PromiseForWords>): PromiseForWords => ({ by: 'waits', twice: false, mode: 'once', event: null, offset: null, from: null, said: null, language: 'en', ...p });
const working = (n: number, direction = 'after') => ({ n, unit: 'working_days', direction });

describe('what a promise with no date waits for', () => {
  it('is what the points above settle, while they are open', () => {
    expect(promiseWaits('en', promise({ twice: true }), true)).toBe('Waits for the date above');
    expect(promiseWaits('en', promise({ mode: 'repeats' }), true)).toBe('Waits for the rhythm above');
    expect(promiseWaits('en', promise({ mode: 'repeats' }), false)).toBe('Its first day to choose');
    expect(promiseWaits('ar', promise({ mode: 'repeats' }), true)).toBe('بانتظار حسم دوريّة التقرير');
  });

  it('is the contract’s own words where code has no better ones', () => {
    expect(promiseWaits('en', promise({ offset: working(10, 'before'), said: 'At least ten working days before testing starts' }), true)).toBeNull();
    expect(promiseWaits('en', promise({ by: 'always', mode: 'ongoing', said: 'During the agreement and for five years after' }), true)).toBeNull();
    expect(promiseWaits('en', promise({ by: 'always', mode: 'ongoing' }), true)).toBe('Always');
  });

  it('counts from each delivery, or holds within its hours', () => {
    expect(promiseWaits('en', promise({ mode: 'on_event', offset: working(10) }), true)).toBe('10 working days from each delivery');
    expect(promiseWaits('ar', promise({ mode: 'on_event', offset: working(2) }), true)).toBe('خلال يومَي عمل من كل تسليم');
    expect(promiseWaits('en', promise({ by: 'always', mode: 'on_event', offset: { n: 24, unit: 'hours', direction: 'after' } }), true)).toBe('Always, within 24 hours');
  });
});

describe('what a delay costs', () => {
  const weekly: PenaltyForWords = { ratePercent: 0.5, ratePer: 'week', rateBase: 'the total fee', capPercent: 10, sums: null };
  it('gives the rate and the cap, and no sum before the fee is confirmed', () => {
    const said = penaltyWords('en', '2027-03-10', weekly, '2027-08-31')!;
    expect(plain(said.rate)).toBe('0.5% of the fee for each week after 31 August');
    expect(said.cap).toBe(', up to 10%');
    expect(said.sum).toBeNull();
    expect(plain(penaltyWords('ar', '2027-03-10', weekly, '2027-08-31')!.rate)).toContain('من الأتعاب عن كل أسبوع بعد 31 أغسطس');
  });

  it('counts a promise from the contract’s start, or from what it names', () => {
    const five = promise({ by: 'words', offset: { n: 5, unit: 'working_days', direction: 'after' }, from: 'Start Date' });
    expect(promiseWaits('en', five, false)).toBe('5 working days after the start');
    expect(promiseWaits('ar', five, false)).toBe('بعد البدء بـ5 أيام عمل');
    expect(plain(promiseWaits('en', { ...five, from: 'Integration complete' }, false))).toBe('5 working days after Integration complete');
    expect(promiseWaits('en', { ...five, offset: { n: 3, unit: 'months', direction: 'after' } }, false)).toBeNull();
  });

  it('gives the sums once it is', () => {
    const said = penaltyWords('en', '2027-03-10', { ...weekly, sums: { each: '2400000', most: '48000000', currency: 'SAR', digits: 2 } }, null)!;
    expect(said.rate).toBe('0.5% of the fee for each week of delay');
    expect(plain(said.sum)).toBe('That is SAR 24,000 a week, and at most SAR 480,000.');
  });

  it('says nothing of a penalty with no rate', () => {
    expect(penaltyWords('en', '2027-03-10', { ...weekly, ratePercent: null }, null)).toBeNull();
  });
});

describe('the page’s counts', () => {
  it('are words in Arabic for one and two', () => {
    const w = contractPageWords('ar');
    expect([1, 2, 3, 13].map((n) => pluralise('ar', w.undated.title, n))).toEqual(['التزام تعاقدي واحد بحاجة إلى موعد', 'التزامان تعاقديان بحاجة إلى موعد', '3 التزامات تعاقدية بحاجة إلى موعد', '13 التزامًا تعاقديًا بحاجة إلى موعد']);
    expect([2, 3, 5].map((n) => useAllWords('en', n))).toEqual(['Use both', 'Use all three', 'Use all 5']);
    expect(ofHundred('en', 12.5)).toBe('12.5%');
  });
});
