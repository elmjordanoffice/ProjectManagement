import { describe, expect, it } from 'vitest';
import { landingColumn, landingIndex } from './dragPlaces';

describe('where a drag lands', () => {
  const rows = [0, 1, 2, 3].map((i) => ({ x: 0, y: i * 60, width: 300, height: 60 }));

  it('puts a dragged row at the place whose middle is nearest its own, up or down', () => {
    expect(landingIndex(rows, 1, 0)).toBe(1);
    expect(landingIndex(rows, 1, 25)).toBe(1);
    expect(landingIndex(rows, 1, 35)).toBe(2);
    expect(landingIndex(rows, 1, 130)).toBe(3);
    expect(landingIndex(rows, 2, -125)).toBe(0);
    // Past the ends, the first or the last place.
    expect(landingIndex(rows, 0, 900)).toBe(3);
    expect(landingIndex(rows, 3, -900)).toBe(0);
  });

  it('keeps a row not yet measured where it is', () => {
    expect(landingIndex([undefined, rows[1]], 0, 200)).toBe(0);
  });

  it('puts a dragged card in the column whose span holds the pointer, and in none beyond the board', () => {
    const columns = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const boxes = new Map(columns.map((c, i) => [c.id, { x: i * 212, y: 0, width: 200, height: 400 }]));
    expect(landingColumn(columns, boxes, 50)?.id).toBe('a');
    expect(landingColumn(columns, boxes, 300)?.id).toBe('b');
    expect(landingColumn(columns, boxes, 205)).toBeNull();
    expect(landingColumn(columns, boxes, 2000)).toBeNull();
  });
});
