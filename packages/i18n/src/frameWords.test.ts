import { describe, expect, it } from 'vitest';
import { asksSomething, dateBasis, frameWords, spokenCount } from './frameWords';

const plain = (text: string) => text.replace(/[\u00A0\u2068\u2069]/g, ' ').replace(/ +/g, ' ');

describe('counts said aloud', () => {
  it('say Today’s number as a sentence', () => {
    expect([1, 4].map((n) => spokenCount('en', 'today', n))).toEqual(['Today, 1 thing needs you', 'Today, 4 things need you']);
    expect([1, 2, 4, 12, 100].map((n) => spokenCount('ar', 'today', n))).toEqual([
      'اليوم، أمر واحد بحاجة إليك',
      'اليوم، أمران بحاجة إليك',
      'اليوم، 4 أمور بحاجة إليك',
      'اليوم، 12 أمرًا بحاجة إليك',
      'اليوم، 100 أمر بحاجة إليك',
    ]);
  });

  it('say Deputy’s number, and only its name when nothing waits', () => {
    expect([0, 1, 4].map((n) => spokenCount('en', 'deputy', n))).toEqual(['Deputy', 'Deputy, 1 thing waiting for you', 'Deputy, 4 things waiting for you']);
    expect([0, 2, 4].map((n) => spokenCount('ar', 'deputy', n))).toEqual(['النائب', 'النائب، أمران ينتظرانك', 'النائب، 4 أمور تنتظرك']);
  });
});

describe('a project’s dates', () => {
  it('never stand without what they rest on', () => {
    expect(plain(dateBasis('en', 'contract', '2027-08-31'))).toBe('31 Aug in the contract');
    expect(plain(dateBasis('en', 'pace', '2027-12-08'))).toBe('8 Dec at the pace so far');
    expect(plain(dateBasis('en', 'plan', '2027-07-15'))).toBe('15 Jul if the rest goes to plan');
    expect(plain(dateBasis('en', 'live', '2026-09-20'))).toBe('Live since 20 Sep');
    expect(plain(dateBasis('ar', 'contract', '2027-08-31'))).toBe('31 أغسطس في العقد');
    expect(plain(dateBasis('ar', 'plan', '2027-07-15'))).toBe('15 يوليو إن سار الباقي حسب الخطة');
    expect(plain(dateBasis('ar', 'live', '2026-09-20'))).toBe('التشغيل منذ 20 سبتمبر');
  });

  it('say both dates of a contract that gives two', () => {
    expect(plain(dateBasis('en', 'contract', '2027-06-15', '2027-06-22'))).toBe('15 or 22 Jun in the contract');
    expect(plain(dateBasis('ar', 'contract', '2027-06-15', '2027-07-01'))).toBe('15 يونيو أو 1 يوليو في العقد');
  });
});

describe('words that ask', () => {
  it('are a question by its mark or by the word it starts with', () => {
    for (const words of ['hosting?', 'What waits on the hosting approval', 'how long did the client take', 'ما الذي ينتظر الاستضافة', 'هل اعتمد العميل التصميم', 'كم بقي من الميزانية', 'الاستضافة؟']) expect(asksSomething(words), words).toBe(true);
  });

  it('are not when they are a name, a number or a single word', () => {
    for (const words of ['', 'hosting', 'What if', 'Whatever System LLC', 'R1', 'Yousef Karim', 'الاستضافة', 'ماجد العتيبي', 'ما']) expect(asksSomething(words), words).toBe(false);
  });
});

it('holds the same words in both languages', () => {
  const shape = (of: unknown): unknown => (typeof of === 'object' && of !== null ? Object.keys(of).sort() : typeof of);
  const [en, ar] = [frameWords('en'), frameWords('ar')];
  expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  for (const key of ['deputy', 'search', 'menu'] as const) expect(shape(ar[key])).toEqual(shape(en[key]));
});
