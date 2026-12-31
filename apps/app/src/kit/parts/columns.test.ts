import { describe, expect, it } from 'vitest';
import { columnWidths, movedOn, nextOn, partsOver, pastEdge } from './columns';

describe('movedOn', () => {
  it('counts from where the line starts', () => {
    expect([0, 40, 300].map((at) => movedOn(at, 300, false))).toEqual([0, 40, 300]);
    // From the right, the apps say 300 at the start and 0 at the end.
    expect([300, 260, 0].map((at) => movedOn(at, 300, true))).toEqual([0, 40, 300]);
  });

  it('stays between its two ends while a finger pulls past one', () => {
    expect([movedOn(-20, 300, false), movedOn(320, 300, false), movedOn(320, 300, true)]).toEqual([0, 300, 0]);
    expect(movedOn(0, -50, true)).toBe(0);
  });
});

describe('columnWidths', () => {
  it('gives the room that is left to the columns that take the rest', () => {
    expect(columnWidths(['rest', 140, 100], 1000, 1)).toEqual({ widths: [760, 140, 100], slides: false, under: null });
    expect(columnWidths(['rest', 'rest', 100], 1000, 1)).toEqual({ widths: [450, 450, 100], slides: false, under: null });
  });

  it('leaves the end empty where every column has its own width', () => {
    expect(columnWidths([200, 100], 1000, 1)).toEqual({ widths: [200, 100], slides: false, under: null });
  });

  it('slides where the columns need more, and the edge falls between two of them, with 28 before it', () => {
    const { widths, slides, under } = columnWidths(['rest', 140, 160, 88, 100, 168], 672, 1);
    expect(slides).toBe(true);
    // The fifth is the one that starts under the edge, so its words stand 28 further in.
    expect(under).toBe(4);
    // Four of them fit whole: 200 + 140 + 160 + 88 is 588, and 56 is left over of 644.
    expect(widths).toEqual([256, 140, 160, 88, 128, 168]);
    expect(widths.slice(0, 4).reduce((a, b) => a + b)).toBe(672 - 28);
  });

  it('gives what is left to the last whole column where none of them takes the rest', () => {
    expect(columnWidths([200, 200, 200], 500, 1).widths).toEqual([200, 272, 228]);
  });

  it('grows with the letters', () => {
    expect(columnWidths(['rest', 100], 800, 2)).toEqual({ widths: [600, 200], slides: false, under: null });
  });

  it('never lets the first, which stays, take the room the others slide through', () => {
    // At 200% on a tablet a name would be 400 of 672 and the next column 280: the name gives way, so the next is whole.
    expect(columnWidths(['rest', 140, 160], 672, 2)).toEqual({ widths: [364, 280, 348], slides: true, under: 2 });
    // On less room not even that fits: the name keeps half, or what a long word needs.
    expect(columnWidths(['rest', 140, 160], 500, 2).widths[0]).toBe(250);
    expect(columnWidths(['rest', 140, 160], 350, 2).widths[0]).toBe(200);
    // Giving way may be all it takes.
    expect(columnWidths(['rest', 100], 590, 2)).toEqual({ widths: [390, 200], slides: false, under: null });
  });
});

describe('partsOver', () => {
  it('names once what columns beside each other are parts of, and leaves the first one, which stays, by itself', () => {
    const [work, decided] = [{ over: 'Commitments' }, { over: 'Decisions' }];
    expect(partsOver([{}, work, work, work, decided, decided, {}, {}])).toEqual([
      { over: undefined, from: 0, to: 1 },
      { over: 'Commitments', from: 1, to: 4 },
      { over: 'Decisions', from: 4, to: 6 },
      { over: undefined, from: 6, to: 8 },
    ]);
    expect(partsOver([work, work])).toEqual([
      { over: 'Commitments', from: 0, to: 1 },
      { over: 'Commitments', from: 1, to: 2 },
    ]);
  });
});

describe('what stands past the edge', () => {
  const { widths } = columnWidths(['rest', 140, 160, 88, 100, 168], 672, 1);
  const far = widths.reduce((a, b) => a + b) - 672;

  it('counts the columns that can’t be read yet, and none at the end', () => {
    expect(pastEdge(widths, 0, 672)).toBe(2);
    expect(pastEdge(widths, 140, 672)).toBe(1);
    expect(pastEdge(widths, far, 672)).toBe(0);
    expect(pastEdge([760, 140, 100], 0, 1000)).toBe(0);
  });

  it('goes on to where the next one stands beside the first, and never past the end', () => {
    expect(nextOn(widths, 2, 1000)).toBe(140 + 160 + 88);
    expect(nextOn(widths, 2, far)).toBe(far);
  });
});
