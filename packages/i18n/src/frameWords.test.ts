import { describe, expect, it } from 'vitest';
import { asksSomething, frameWords, projectCount, spokenCount } from './frameWords';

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
    expect([0, 1, 4].map((n) => spokenCount('en', 'deputy', n))).toEqual(['Deputy’s work', 'Deputy’s work, 1 thing waiting for you', 'Deputy’s work, 4 things waiting for you']);
    expect([0, 2, 4].map((n) => spokenCount('ar', 'deputy', n))).toEqual(['عمل النائب', 'عمل النائب، أمران ينتظرانك', 'عمل النائب، 4 أمور تنتظرك']);
  });

  it('count the projects, and never none of them as a number', () => {
    expect([0, 1, 2].map((n) => projectCount('en', n))).toEqual(['No projects', '1 project', '2 projects']);
    expect([0, 1, 2, 3, 11, 100].map((n) => projectCount('ar', n))).toEqual(['لا مشاريع', 'مشروع واحد', 'مشروعان', '3 مشاريع', '11 مشروعًا', '100 مشروع']);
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
