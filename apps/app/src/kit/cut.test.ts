import { describe, expect, it } from 'vitest';
import { cutAsTold, cutFromLines, hear, longestThatFits, roomOf, UNTOLD, type Told } from './cut';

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

  it('is cut whichever comes first, the lines or the width', () => {
    const lines = [{ text: 'Integration with the National ', width: 200 }, { text: 'Health Information Exchange, ', width: 196 }, { text: 'phase two', width: 60 }];
    const after = (...news: Parameters<typeof hear>[1][]) => news.reduce<Told>((was, one) => hear(was, one, 2, 16), UNTOLD);
    const cut = 'Integration with the National Health Information…';
    // As the apps say it: the lines while the name is laid out, then its width, and no lines after that.
    expect(cutAsTold(after({ lines }, { width: 205 }), 2, 16)?.shown).toBe(cut);
    expect(cutAsTold(after({ width: 205 }, { lines }), 2, 16)?.shown).toBe(cut);
    expect(cutAsTold(after({ lines }), 2, 16)).toBeNull();
    // The lines of the cut name itself change nothing.
    expect(cutAsTold(after({ lines }, { width: 205 }, { lines: lines.slice(0, 2) }), 2, 16)?.shown).toBe(cut);
  });

  it('is cut anew when its column changes, from the whole name', () => {
    const wide = [{ text: 'Integration with the National Health ', width: 300 }, { text: 'Information Exchange, phase two', width: 280 }];
    const lines = [{ text: 'Integration with the National ', width: 200 }, { text: 'Health Information Exchange, ', width: 196 }, { text: 'phase two', width: 60 }];
    const after = (...news: Parameters<typeof hear>[1][]) => news.reduce<Told>((was, one) => hear(was, one, 2, 16), UNTOLD);
    // It fitted, and no longer does: the new lines were said before the new width.
    expect(cutAsTold(after({ lines: wide }, { width: 310 }, { lines }, { width: 205 }), 2, 16)?.shown).toBe('Integration with the National Health Information…');
    // It was cut, and fits again: the whole name is set again first.
    const again = after({ lines }, { width: 205 }, { lines: lines.slice(0, 2) }, { width: 310 });
    expect(again.lines).toBeNull();
    expect(cutAsTold(hear(again, { lines: wide }, 2, 16), 2, 16)).toBeNull();
  });

  it('keeps the room of the whole name, so it hears of more of it', () => {
    const lines = [{ text: 'Integration with the National ', width: 200 }, { text: 'Health Information Exchange, phase two', width: 256 }];
    // The box round it is as wide as what stands in it, up to `room`.
    const told = (was: Told, room: number) => {
      const cut = cutAsTold(was, 1, 16);
      return hear(was, { width: Math.min(room, cut ? roomOf(cut).width : 456) }, 1, 16);
    };
    const first = told(hear(UNTOLD, { lines }, 1, 16), 205);
    expect(cutAsTold(first, 1, 16)?.shown).toBe('Integration with the…');
    // Its box stays as it is once it is cut, so it isn't cut again and again.
    expect(told(first, 205)).toEqual(first);
    // With more room the whole name is set again.
    expect(told(first, 330).lines).toBeNull();
  });
});
