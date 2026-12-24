import { describe, expect, it } from 'vitest';
import { isBeside } from './beside';

describe('an address beside the page that is open', () => {
  it('is the same page with something else asked of it', () => {
    expect(isBeside('/report/stages?stage=planning', '/report/stages', {})).toBe(true);
    expect(isBeside('/report/stages', '/report/stages', { stage: 'planning' })).toBe(true);
    expect(isBeside('/report/health?ring=finance', '/report/health', { ring: 'schedule' })).toBe(true);
    expect(isBeside('/plan/scope?view=benefits&table=1', '/plan/scope', { view: 'benefits' })).toBe(true);
  });

  it('is neither where the person is already nor another page', () => {
    expect(isBeside('/report/stages', '/report/stages', {})).toBe(false);
    expect(isBeside('/report/stages?stage=planning', '/report/stages', { stage: 'planning' })).toBe(false);
    expect(isBeside('/plan/scope?view=changes', '/report/stages', {})).toBe(false);
  });

  it('takes a part of the path for what it is', () => {
    expect(isBeside('/plan/scope/benefits/b1', '/plan/scope/benefits/b1', { id: 'b1' })).toBe(false);
    expect(isBeside('/plan/scope/benefits/b1?change=1', '/plan/scope/benefits/b1', { id: 'b1' })).toBe(true);
    expect(isBeside('/plan/scope/benefits/b2', '/plan/scope/benefits/b1', { id: 'b1' })).toBe(false);
  });
});
