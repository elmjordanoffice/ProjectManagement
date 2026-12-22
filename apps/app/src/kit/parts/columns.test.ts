import { describe, expect, it } from 'vitest';
import { columnWidths } from './columns';

describe('columnWidths', () => {
  it('gives the room that is left to the columns that take the rest', () => {
    expect(columnWidths(['rest', 140, 100], 1000, 1)).toEqual({ widths: [760, 140, 100], slides: false });
    expect(columnWidths(['rest', 'rest', 100], 1000, 1)).toEqual({ widths: [450, 450, 100], slides: false });
  });

  it('leaves the end empty where every column has its own width', () => {
    expect(columnWidths([200, 100], 1000, 1)).toEqual({ widths: [200, 100], slides: false });
  });

  it('slides where the columns need more, and the edge falls between two of them, with 28 before it', () => {
    const { widths, slides } = columnWidths(['rest', 140, 160, 88, 100, 168], 672, 1);
    expect(slides).toBe(true);
    // Four of them fit whole: 200 + 140 + 160 + 88 is 588, and 56 is left over of 644.
    expect(widths).toEqual([256, 140, 160, 88, 128, 168]);
    expect(widths.slice(0, 4).reduce((a, b) => a + b)).toBe(672 - 28);
  });

  it('gives what is left to the last whole column where none of them takes the rest', () => {
    expect(columnWidths([200, 200, 200], 500, 1).widths).toEqual([200, 272, 228]);
  });

  it('grows with the letters, and always shows the first', () => {
    expect(columnWidths(['rest', 100], 390, 2)).toEqual({ widths: [400, 228], slides: true });
    expect(columnWidths(['rest', 100], 800, 2)).toEqual({ widths: [600, 200], slides: false });
  });
});
