import { describe, expect, it } from 'vitest';
import { FILLS, FULL, GOES, outAt, passes, rings } from './reaching';

describe('a milestone being reached', () => {
  it('passes a thing when the line is there', () => {
    for (const distance of [20, 80, 240, 900]) expect(outAt(passes(distance, 1000), 1000), String(distance)).toBeCloseTo(distance, 6);
    expect(passes(4, 1000)).toBe(0);
    expect(passes(5000, 1000)).toBe(GOES);
  });

  it('fills its stone a little past its size, once, and comes to rest', () => {
    const full = FILLS.findIndex((way) => way >= 1);
    expect(FULL).toBeCloseTo((full * 1000) / 60, 6);
    expect(Math.min(...FILLS.slice(full))).toBeGreaterThan(0.99);
    expect(Math.max(...FILLS)).toBeGreaterThan(1.02);
    expect(Math.max(...FILLS)).toBeLessThan(1.06);
    expect(FILLS.at(-1)).toBe(1);
  });

  it('is one line all the way, about as thin at the end as at the start', () => {
    const all = rings(900);
    expect(all[0]!.after).toBe(0);
    all.forEach(({ after, takes, at }, i) => {
      expect(after + takes, `ring ${i} gives way to the next`).toBeCloseTo(all[i + 1]?.after ?? GOES, 6);
      expect(at[0]!.scale).toBeCloseTo(0.5, 3);
      expect(Math.max(...at.map(({ scale }) => scale))).toBeLessThanOrEqual(1);
    });
    expect(all.at(-1)!.at.at(-1)!.opacity).toBe(0);
  });
});
