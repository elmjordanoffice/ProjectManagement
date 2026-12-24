import { describe, expect, it } from 'vitest';
import { figureParts, figureWidth } from './figureParts';

describe('a sum’s fainter digits', () => {
  it('are its last group, or its decimals', () => {
    expect(figureParts('3,908,654')).toEqual({ strong: '3,908', faint: ',654' });
    expect(figureParts('8,500')).toEqual({ strong: '8', faint: ',500' });
    expect(figureParts('1,234.50')).toEqual({ strong: '1,234', faint: '.50' });
  });

  it('are never a small number’s own', () => {
    for (const value of ['99', '5', '406', '0', '−12']) expect(figureParts(value)).toEqual({ strong: value, faint: '' });
  });
});

describe('how wide a figure is', () => {
  it('counts its digits and its marks, in either script', () => {
    expect(figureWidth('99')).toBeCloseTo(1.2);
    expect(figureWidth('3,908,654')).toBeCloseTo(4.8);
    expect(figureWidth('٣٬٩٠٨٬٦٥٤')).toBeCloseTo(4.8);
  });
});
