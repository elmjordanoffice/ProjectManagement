import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import { lineName } from './todayAllWords';

describe('a person’s projects together (docs/one-today.md sections 4.5 and 13)', () => {
  it('has the name search has for the same projects (decision E79)', () => {
    expect(en.todayAll.allProjects).toBe(en.ask.scopes.all);
    expect(ar.todayAll.allProjects).toBe(ar.ask.scopes.all);
  });

  it('keeps a project’s name in its own direction', () => {
    expect(lineName('en', 'Qamar patient portal', '33 facts to review')).toBe('Qamar patient portal: 33 facts to review');
    expect(lineName('ar', 'Qamar patient portal', '33 معلومة للمراجعة')).toBe('\u2068Qamar patient portal\u2069: 33 معلومة للمراجعة');
  });
});
