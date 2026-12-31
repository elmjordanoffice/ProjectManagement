import { describe, expect, it } from 'vitest';
import { between, common, crossing, GOES, high, wayAt, wide, type Box, type Goes } from './ways';

const box = (l: number, t: number, width: number, height: number): Box => ({ l, t, r: l + width, b: t + height });

/** The morning at 1440: the dark tile with one beside it, and two under them. */
const [hand, beside, below, last] = [box(284, 112, 648, 470), box(946, 112, 459, 470), box(284, 596, 553, 316), box(851, 596, 553, 316)];

describe('a way', () => {
  it('begins and ends where the box stood and stands, with all four edges at once', () => {
    expect([wayAt(0), wayAt(GOES)]).toEqual([expect.closeTo(0, 3), expect.closeTo(1, 3)]);
    const half = between(beside, hand, 0.5);
    expect([half.l, half.t, wide(half), high(half)]).toEqual([615, 112, 553.5, 470]);
  });
});

describe('who can go straight', () => {
  const crosses = (all: Record<string, Goes>, place: Goes | null = [hand, hand]) => [...crossing(new Map(Object.entries(all)), place)];

  it('goes along its own row', () => {
    expect(crosses({ last: [last, below] })).toEqual([]);
  });

  it('comes up in its own place where the way up leads through another tile or over the dark one', () => {
    expect(crosses({ below: [below, beside], last: [last, below] })).toEqual(['below']);
    expect(crosses({ below: [below, beside] })).toEqual(['below']);
  });

  it('goes up beside the dark tile, unless a part of it stands under that', () => {
    expect(crosses({ last: [box(946, 596, 459, 316), beside] })).toEqual([]);
    expect(crosses({ last: [last, beside] })).toEqual(['last']);
  });

  it('takes a tile that grows where it stands for one that stays', () => {
    expect(crosses({ below: [below, box(284, 596, 700, 316)] })).toEqual([]);
  });
});

describe('what two boxes have in common', () => {
  it('is less than nothing between two that stand apart', () => {
    expect(wide(common(hand, beside))).toBe(-14);
    expect(high(common(hand, below))).toBe(-14);
  });
});
