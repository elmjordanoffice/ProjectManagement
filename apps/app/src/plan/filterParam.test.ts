import { describe, expect, it } from 'vitest';
import { planFilterFrom } from './filterParam';

describe('the plan filter kept in the address', () => {
  it('reads a known filter, so a count elsewhere opens the plan already filtered', () => {
    expect(planFilterFrom('late')).toBe('late');
    expect(planFilterFrom('critical')).toBe('critical');
    expect(planFilterFrom('mine')).toBe('mine');
  });

  it('shows the whole plan for no filter, an unknown one or a repeated parameter', () => {
    expect(planFilterFrom(undefined)).toBe('all');
    expect(planFilterFrom('overdue')).toBe('all');
    expect(planFilterFrom(['late', 'mine'])).toBe('all');
  });
});
