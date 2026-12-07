import { describe, expect, it } from 'vitest';
import { cardWidth } from './cardWidth';

describe('the width of a task card in a grid', () => {
  it('fills a phone’s row with one card', () => {
    expect(cardWidth(358, 8)).toBe(358);
  });

  it('puts as many side by side as fit, never narrower than the least a card needs', () => {
    expect(cardWidth(628, 8)).toBe(310);
    expect(cardWidth(1016, 8)).toBe(333);
    expect(cardWidth(1016, 8)).toBeGreaterThanOrEqual(300);
  });

  it('gives a row too narrow for one card all of its width', () => {
    expect(cardWidth(240, 8)).toBe(240);
  });
});
