import { describe, expect, it } from 'vitest';
import { task } from '../tasks/fixture';
import { meets } from './recorded';

describe('a milestone is met', () => {
  const milestone = task('a', { milestone: true });
  it('by a tick, or by its last per cent', () => {
    expect(meets(milestone, { status: 'done' })).toBe(true);
    expect(meets(milestone, { percent: 100 })).toBe(true);
  });
  it('and not by less, by work that is no milestone, or by one that was done already', () => {
    expect(meets(milestone, { percent: 50 })).toBe(false);
    expect(meets(milestone, { status: 'in_progress' })).toBe(false);
    expect(meets(task('b'), { status: 'done' })).toBe(false);
    expect(meets(task('a', { milestone: true, status: 'done', percentComplete: 100 }), { status: 'done' })).toBe(false);
  });
});
