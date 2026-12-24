import { describe, expect, it } from 'vitest';
import { layoutOutline, OUTLINE } from './outline';

const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);

describe('an outline that names its own parts', () => {
  it('keeps every mark at the start side of the words, at each width and each size of letters', () => {
    for (const [width, k] of [[280, 1], [350, 1], [350, 2], [640, 1], [1280, 2]] as const) {
      const { height, labels, shapes } = layoutOutline(width, k, () => 22 * k);
      expect(labels.map(({ part }) => part)).toEqual([...OUTLINE]);
      expect(new Set(labels.map(({ s }) => s)).size).toBe(1);
      const { s, w } = labels[0]!;
      expect(s + w).toBe(width);
      // An upright or a level line says one number after its letter, so only whole pairs are places: the first of each path.
      for (const { d } of shapes) expect(numbers(d)[0]!).toBeLessThan(s - 8);
      for (const { d } of shapes) expect(numbers(d)[1]!).toBeLessThan(height);
    }
  });

  it('gives a row the height of its words where they take more than one line', () => {
    const { height, labels } = layoutOutline(300, 1, (part) => (part === 'tasks' ? 66 : 22));
    expect(height).toBe(38 * 3 + 78);
    expect(labels[1]!.y - labels[0]!.y).toBe(19 + 39);
  });
});
