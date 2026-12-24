import { afterEach, expect, it } from 'vitest';
import { setOverPage, withOverPage } from './overPage';

afterEach(() => setOverPage(null));

it('names the task that stands over the page, as a link does, and nothing where none does', () => {
  expect(withOverPage('/run/tasks?view=list')).toBe('/run/tasks?view=list');
  setOverPage('t1');
  expect([withOverPage('/run/tasks?view=list'), withOverPage('/plan')]).toEqual(['/run/tasks?view=list&task=t1', '/plan?task=t1']);
  setOverPage(null);
  expect(withOverPage('/plan')).toBe('/plan');
});
