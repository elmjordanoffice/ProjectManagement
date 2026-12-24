import { describe, expect, it } from 'vitest';
import { countsBegin, weekCounts } from './weekCounts';

const room = { width: 360, over: 20, countWidth: () => 8, dayWidth: () => 48 };
const bars = (counts: readonly number[], width = 360) => weekCounts(counts, { ...room, width }).shapes.filter((s) => s.fill === 'risk');

describe('a count a week', () => {
  it('has a bar for each week that has any, on one scale, and none for a week with none', () => {
    const drawn = weekCounts([0, 0, 1, 3], room);
    expect(bars([0, 0, 1, 3])).toHaveLength(2);
    expect(drawn.tall(3)).toBe(drawn.tall(1) * 3);
    expect(drawn.foot).toBe(20 + drawn.tall(3));
  });
  it('grows no taller past what fits, and is as low as one thing where there is none', () => {
    expect(weekCounts([40, 90], room).foot).toBe(20 + 96);
    expect(weekCounts([0, 0, 0], room)).toMatchObject({ foot: 36, shapes: [{ line: 'planned' }] });
  });
  it('writes a count where it begins and not again while it stays', () => {
    expect(countsBegin([0, 0, 1, 1, 0])).toEqual([0, 2, 4]);
    expect(weekCounts([0, 0, 1, 1, 0], room).counts.map((c) => c.at)).toEqual([0, 2, 4]);
  });
  it('names the first week and this one, and between them only the weeks that have room', () => {
    expect(weekCounts([1, 1, 1], room).days).toEqual([{ at: 0, s: 0, a: 'start' }, { at: 2, s: 360, a: 'end' }]);
    const many = weekCounts([1, 2, 3, 4, 5, 6, 7, 8], { ...room, width: 200 });
    // The highest count that still has room: week 6's day would lie on this week's.
    expect(many.days.map((d) => d.at)).toEqual([0, 5, 7]);
  });
  it('never lays a count on a bar or on another count, however many weeks there are', () => {
    const counts = Array.from({ length: 60 }, (_, i) => [2, 5, 1, 7][i % 4]!);
    const width = 300;
    const drawn = weekCounts(counts, { ...room, width });
    const step = (width - (width / 60) * 0.6) / 59;
    for (const { at, s, a } of drawn.counts) {
      const from = a === 'mid' ? s - 4 : a === 'end' ? s - 8 : s;
      expect(from).toBeGreaterThanOrEqual(-0.5);
      expect(from + 8).toBeLessThanOrEqual(width + 0.5);
      counts.forEach((count, i) => {
        if (count > counts[at]!) expect(i * step + (width / 60) * 0.6 <= from || i * step >= from + 8).toBe(true);
      });
    }
    expect(drawn.counts.length).toBeGreaterThan(3);
  });
});
