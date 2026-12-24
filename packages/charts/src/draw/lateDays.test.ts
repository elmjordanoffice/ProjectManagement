import { describe, expect, it } from 'vitest';
import { lateDays } from './lateDays';

/** How many ticks a stretch has. */
const counts = (shapes: ReturnType<typeof lateDays>['shapes']) => shapes.filter((s) => s.line && /V/.test(s.d) && (s.d.match(/M/g)?.length ?? 0) > 1).map((s) => [s.line, s.d.match(/M/g)!.length]);

describe('one thing that was owed by a day', () => {
  it('counts a late delivery to the day it was delivered, and the client’s own days after it in ink', () => {
    const d = lateDays({ due: 100, done: 128, accepted: 134 }, 576, 20);
    expect(counts(d.shapes)).toEqual([['late', 28], ['ink', 6]]);
    expect(d.width).toBeLessThanOrEqual(576);
    expect(d.counted).toBeGreaterThan(12);
  });
  it('has nothing late in it when it was delivered on its day or before', () => {
    for (const done of [96, 100]) expect(lateDays({ due: 100, done, accepted: 103 }, 576, 20).shapes.some((s) => s.line === 'late' || s.fill === 'late')).toBe(false);
  });
  it('is bars on one scale past forty-five days, and still fits', () => {
    const d = lateDays({ due: 100, done: 220, accepted: 240 }, 400, 0);
    expect(counts(d.shapes)).toEqual([]);
    expect(d.shapes.filter((s) => s.fill === 'late')).toHaveLength(1);
    expect(d.width).toBeLessThanOrEqual(400.5);
  });
  it('is bars where the ticks have no room', () => {
    const d = lateDays({ due: 100, done: 140, accepted: null }, 200, 0);
    expect(counts(d.shapes)).toEqual([]);
    expect(d.width).toBeLessThanOrEqual(200.5);
  });
  it('holds for a thing that nobody accepted yet, and for one delivered and accepted on its day', () => {
    expect(lateDays({ due: 100, done: 104, accepted: null }, 300, 0).shapes.filter((s) => s.fill === 'ink')).toHaveLength(0);
    expect(lateDays({ due: 100, done: 100, accepted: 100 }, 300, 0).shapes).toHaveLength(3);
  });
});
