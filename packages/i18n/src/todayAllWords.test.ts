import { describe, expect, it } from 'vitest';
import { ar, en } from './index';

describe('a person’s projects together (docs/one-today.md sections 4.5 and 13)', () => {
  it('has the name search has for the same projects (decision E79)', () => {
    expect(en.todayAll.allProjects).toBe(en.ask.scopes.all);
    expect(ar.todayAll.allProjects).toBe(ar.ask.scopes.all);
  });
});
