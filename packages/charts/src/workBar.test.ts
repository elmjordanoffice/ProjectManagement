import { describe, expect, it } from 'vitest';
import { proportionalWidths } from './workBar';

describe('proportional widths with a minimum', () => {
  it('splits by count', () => {
    expect(proportionalWidths([1, 3], 100, 0)).toEqual([25, 75]);
  });

  it('keeps a small part visible and takes the room from the others', () => {
    const [a, b] = proportionalWidths([1, 99], 100, 12);
    expect(a).toBe(12);
    expect(b).toBe(88);
  });

  it('shares equally when even the minimums do not fit, and gives nothing to empty parts', () => {
    expect(proportionalWidths([1, 0, 1, 1], 30, 12)).toEqual([10, 0, 10, 10]);
    expect(proportionalWidths([0, 0], 100, 12)).toEqual([0, 0]);
  });
});
