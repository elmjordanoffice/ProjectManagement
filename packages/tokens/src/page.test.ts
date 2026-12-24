import { describe, expect, it } from 'vitest';
import { aloneColumns, columns, contentWidth, formOf, frameOf, steps, WIDE } from './page';
import { layoutClass } from './shape';

describe('where a page sits', () => {
  it('takes its frame from the window, and only a desktop folds its sidebar', () => {
    expect([390, 699, 700, 1099, 1100, 1440].map((w) => frameOf(w))).toEqual(['phone', 'phone', 'tablet', 'tablet', 'desktop', 'desktop']);
    expect([390, 820, 1440].map((w) => frameOf(w, true))).toEqual(['phone', 'tablet', 'railed']);
  });

  it('gives the content what the bars leave, up to its widest', () => {
    expect([390, 820, 1440].map((w) => contentWidth(w))).toEqual([350, 656, 1064]);
    expect(contentWidth(1440, columns.railed)).toBe(1240);
    expect([390, 820, 1440].map((w) => contentWidth(w, aloneColumns[layoutClass(w)]))).toEqual([350, 756, 1120]);
    expect(contentWidth(2560)).toBe(1560);
    // A desktop window of 1280 still gets two columns; one of 1100 is arranged as a tablet is.
    expect(contentWidth(1280)).toBeGreaterThanOrEqual(WIDE);
    expect(contentWidth(1100)).toBeLessThan(WIDE);
  });

  it('keeps space on a grid of four', () => {
    for (const step of steps) expect(step % 4).toBe(0);
  });

  it('gives a drawing its form by its own width, larger text counting as width taken away', () => {
    expect([350, 600, 959, 960].map((w) => formOf('chain', w))).toEqual([0, 1, 1, 2]);
    expect(formOf('chain', 1064, 1.3)).toBe(1);
    expect([479, 480].map((w) => formOf('cascade', w))).toEqual([0, 1]);
  });
});
