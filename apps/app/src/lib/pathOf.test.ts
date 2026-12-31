import { describe, expect, it } from 'vitest';
import { pathOf } from './pathOf';

describe('a page’s address out of the router’s name for it', () => {
  it('is the name itself, and a folder’s first page is the folder', () => {
    expect(pathOf({ name: 'tasks' })).toBe('/tasks');
    expect(pathOf({ name: 'index' })).toBe('/');
    expect(pathOf({ name: 'plan/index', params: { view: 'path' } })).toBe('/plan');
    expect(pathOf({ name: '(app)/today/brief/[id]', params: { id: 'b1', part: 'before' } })).toBe('/today/brief/b1');
  });
  it('holds every part of an address that no page has', () => {
    expect(pathOf({ name: '+not-found', params: { 'not-found': ['no', 'such'] } })).toBe('/no/such');
    expect(pathOf({ name: 'files/[...of]', params: { of: ['a', 'b'] } })).toBe('/files/a/b');
  });
});
