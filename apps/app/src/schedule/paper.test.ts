import { describe, expect, it } from 'vitest';
import { onClock, placeOn, TURNS } from './paper';

describe('the paper on its way to another scale', () => {
  const [wide, narrow] = [
    { zero: -100, per: 5 },
    { zero: -80, per: 4 },
  ];

  it('knows where a day of the one stands on the other', () => {
    // Day 40 stands at 80 on the narrow one and at 100 on the wide one.
    expect(placeOn(wide, narrow, 80)).toBe(100);
    expect(placeOn(narrow, wide, 100)).toBe(80);
  });

  it('is one drawing in every frame: what lay between two lines lies between them, and the room beside words is never less than it was or will be', () => {
    const [bar, line] = [30, 55].map((day) => onClock([wide.zero + day * wide.per, 0], [narrow.zero + day * narrow.per, 0]).map(([x]) => x));
    const room = line!.map((x, i) => x - bar![i]!);
    expect(room[0]).toBe(125);
    expect(room.at(-1)).toBe(100);
    for (const one of room) expect(one >= 100 && one <= 125).toBe(true);
  });

  it('stands, with the words that were away back, within 350 milliseconds', () => {
    expect(TURNS + 90).toBeLessThanOrEqual(350);
  });
});
