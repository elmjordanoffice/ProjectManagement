import { describe, expect, it } from 'vitest';
import { figureWidth } from './figureWidth';

describe('how wide a figure is', () => {
  it('counts its digits and its marks, in either script', () => {
    expect(figureWidth('99')).toBeCloseTo(1.2);
    expect(figureWidth('3,908,654')).toBeCloseTo(4.8);
    expect(figureWidth('٣٬٩٠٨٬٦٥٤')).toBeCloseTo(4.8);
  });
});
