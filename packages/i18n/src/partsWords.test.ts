import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { columnDate, ownLetter, partsWords, rowPeople } from './partsWords';

const TODAY = '2027-03-10';

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}
const keys = (value: unknown): unknown => (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, keys(v)])) : typeof value);

describe('the shared parts’ own words', () => {
  it('are the same set in both languages, with nothing shouted', () => {
    expect(keys(partsWords('ar'))).toEqual(keys(partsWords('en')));
    for (const locale of ['en', 'ar'] as const) expect(strings(partsWords(locale)).filter((s) => /!|undefined/.test(s))).toEqual([]);
  });

  it('count what needs a person as Arabic counts it', () => {
    const { needs } = partsWords('ar');
    expect([1, 2, 4, 11, 100].map(needs)).toEqual(['أمر واحد بحاجة إليك', 'أمران بحاجة إليك', '4 أمور بحاجة إليك', '11 أمرًا بحاجة إليك', '100 أمر بحاجة إليك']);
    expect([1, 4].map(partsWords('en').needs)).toEqual(['1 thing needs you', '4 things need you']);
  });

  it('name a card of the deck by its place and its words', () => {
    expect(partsWords('en').oneOf(2, 4, 'Four questions for Salma')).toBe('2 of 4: Four questions for Salma');
    expect(partsWords('ar').oneOf(2, 4, 'أربعة أسئلة للعميل')).toBe('2 من 4: أربعة أسئلة للعميل');
  });

  it('say whose value stands against yours, or that it is someone else’s', () => {
    expect(partsWords('en').theirs('Yousef Karim')).toBe('From Yousef Karim');
    expect(partsWords('ar').theirs('Yousef Karim')).toBe(`من ${FSI}Yousef\u00a0Karim${PDI}`);
    expect(partsWords('ar').theirs(null)).toBe('من شخص آخر');
  });
});

describe('a row’s date', () => {
  it('is the day and its month, with the year only when it isn’t this one', () => {
    expect(columnDate('en', TODAY, { on: '2027-03-15' })).toBe('15 Mar');
    expect(columnDate('ar', TODAY, { on: '2027-03-15' })).toBe('15 مارس');
    expect(columnDate('en', TODAY, { on: '2026-09-03' })).toBe('3 Sep 2026');
  });

  it('says two dates that are one doubt, the month once where they share it', () => {
    expect(columnDate('en', TODAY, { on: '2027-06-15', or: '2027-06-22' })).toBe('15 or 22 Jun');
    expect(columnDate('ar', TODAY, { on: '2027-06-15', or: '2027-06-22' })).toBe('15 أو 22 يونيو');
    expect(columnDate('en', TODAY, { on: '2027-04-30', or: '2027-05-04' })).toBe('30 Apr or 4 May');
    expect(columnDate('en', TODAY, { on: '2027-12-30', or: '2028-01-04' })).toBe('30 Dec or 4 Jan 2028');
    expect(columnDate('en', TODAY, { on: '2027-06-15', or: '2027-06-15' })).toBe('15 Jun');
  });
});

describe('the people on a row', () => {
  it('are joined the language’s way, each name whole', () => {
    expect(rowPeople('en', ['Tariq Habib', 'Yousef Karim'])).toBe('Tariq Habib, Yousef Karim');
    expect(rowPeople('ar', ['Tariq Habib', 'عبد الله'])).toBe(`${FSI}Tariq\u00a0Habib${PDI}، عبد\u00a0الله`);
  });
});

describe('a message of somebody’s own, before they write it', () => {
  it('greets whoever it goes to by the name they are called, and carries the sender’s', () => {
    expect(ownLetter('en', { about: 'Qamar patient portal', to: 'Layla Haddad', from: 'Salma Rahman' })).toEqual({ subject: 'Qamar patient portal', body: 'Dear Layla,\n\n\n\nKind regards,\nSalma Rahman' });
    expect(ownLetter('ar', { about: '', to: 'عبد الله الحربي', from: 'سلمى' })).toEqual({ subject: '', body: 'تحية طيبة عبد الله،\n\n\n\nمع التحية،\nسلمى' });
  });
});
