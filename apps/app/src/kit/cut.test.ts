import { describe, expect, it } from 'vitest';
import { cutFromLines, longestThatFits } from './cut';

const name = 'Integration with the National Health Information Exchange, phase two';

describe('a record’s name cut at a word’s end', () => {
  it('keeps as many whole words as fit with their “…”', () => {
    const fitsIn = (letters: number) => longestThatFits(name.split(' '), (cut) => cut.length <= letters);
    expect(fitsIn(30)).toBe('Integration with the National…');
    expect(fitsIn(29)).toBe('Integration with the…');
    // No comma or stop is left before the "…".
    expect(fitsIn(59)).toBe('Integration with the National Health Information Exchange…');
    // One word stays, however narrow the column is.
    expect(fitsIn(3)).toBe('Integration…');
  });

  it('comes to the same from the lines the system set', () => {
    const lines = [
      { text: 'Integration with the National ', width: 200 },
      { text: 'Health Information Exchange, ', width: 196 },
      { text: 'phase two', width: 60 },
    ];
    expect(cutFromLines(lines, 3, 210, 16)).toBeNull();
    // The second line has no room left for the "…", so its last word makes room.
    expect(cutFromLines(lines, 2, 205, 16)).toBe('Integration with the National Health Information…');
    expect(cutFromLines(lines, 2, 260, 16)).toBe('Integration with the National Health Information Exchange…');
    expect(cutFromLines([{ text: 'Integration ', width: 90 }, { text: 'with', width: 30 }], 1, 95, 16)).toBe('Integration…');
  });
});
