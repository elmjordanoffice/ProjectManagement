import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import { allTodaySentence, lineName } from './todayAllWords';

const strip = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '');

function leaves(obj: unknown, prefix = ''): [string, string][] {
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? [[key, v] as [string, string]] : leaves(v, key);
  });
}

describe('the words of one Today across a person’s projects (docs/one-today.md sections 4.5 and 13)', () => {
  it('has the same keys in English and Arabic, and no empty string', () => {
    const keys = (o: unknown) => [...new Set(leaves(o).map(([k]) => k.replace(/\.(zero|one|two|few|many|other)$/, '')))];
    expect(keys(ar.todayAll)).toEqual(keys(en.todayAll));
    expect(leaves(ar.todayAll).filter(([, v]) => v.trim() === '')).toEqual([]);
  });

  it('names the scope as search names the same projects (decision E79)', () => {
    expect(en.todayAll.allProjects).toBe(en.ask.scopes.all);
    expect(ar.todayAll.allProjects).toBe(ar.ask.scopes.all);
  });

  it('gives every Arabic count its forms, and the verb agrees with them', () => {
    for (const plural of [ar.todayAll.sentence.onOne, ar.todayAll.sentence.onSome, ar.todayAll.sentence.onAll, ar.todayAll.sentence.total]) {
      expect(Object.keys(plural).sort()).toEqual(['few', 'many', 'one', 'other', 'two']);
    }
    expect(ar.todayAll.sentence.onAll.few).toMatch(/^تنتظرك/);
    for (const form of ['one', 'two', 'many', 'other'] as const) expect(ar.todayAll.sentence.onAll[form]).toMatch(/^ينتظرك/);
  });

  it('says each case of section 4.5 in English', () => {
    expect(allTodaySentence('en', 0, [], 2)).toBe('Nothing needs you today on any of your projects.');
    expect(strip(allTodaySentence('en', 1, ['Qamar patient portal'], 2))).toBe('1 thing needs you today, on Qamar patient portal.');
    expect(strip(allTodaySentence('en', 4, ['Qamar patient portal'], 2))).toBe('4 things need you today, all on Qamar patient portal.');
    expect(allTodaySentence('en', 5, ['QPP', 'QLR'], 3)).toBe('5 things need you today, on 2 of your 3 projects.');
    expect(allTodaySentence('en', 5, ['QPP', 'WGR'], 2)).toBe('5 things need you today, across all your projects.');
  });

  it('says each case of section 4.5 in Arabic, with the forms of the count of things and of projects', () => {
    expect(allTodaySentence('ar', 0, [], 2)).toBe('لا شيء ينتظرك اليوم في أيٍّ من مشاريعك.');
    expect(strip(allTodaySentence('ar', 1, ['Qamar patient portal'], 2))).toBe('ينتظرك اليوم أمر واحد في Qamar patient portal.');
    expect(strip(allTodaySentence('ar', 2, ['Qamar patient portal'], 2))).toBe('ينتظرك اليوم أمران في مشروع واحد هو Qamar patient portal.');
    expect(allTodaySentence('ar', 3, ['QPP', 'QLR'], 3)).toBe('تنتظرك اليوم 3 أمور في 2 من أصل 3 مشاريع.');
    expect(allTodaySentence('ar', 12, ['QPP', 'QLR'], 12)).toBe('ينتظرك اليوم 12 أمرًا في 2 من أصل 12 مشروعًا.');
    expect(allTodaySentence('ar', 2, ['QPP', 'WGR'], 2)).toBe('ينتظرك اليوم أمران في مشاريعك كلها.');
  });

  it('keeps a project’s name in its own direction', () => {
    expect(allTodaySentence('ar', 1, ['Qamar patient portal'], 2)).toContain('\u2068Qamar patient portal\u2069');
    expect(strip(lineName('en', 'Qamar patient portal', '33 facts to review'))).toBe('Qamar patient portal: 33 facts to review');
    expect(lineName('ar', 'Qamar patient portal', '33 معلومة للمراجعة')).toBe('\u2068Qamar patient portal\u2069: 33 معلومة للمراجعة');
  });
});
