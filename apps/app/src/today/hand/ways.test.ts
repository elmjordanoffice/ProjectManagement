import { describe, expect, it } from 'vitest';
import { between, common, GOES, goneBy, high, routes, wayAt, wide, type Box, type Goes } from './ways';

const box = (l: number, t: number, width: number, height: number): Box => ({ l, t, r: l + width, b: t + height });

/** The morning at 1440: the dark tile with one beside it, and two under them. */
const [hand, beside, below, last] = [box(284, 112, 648, 470), box(946, 112, 459, 470), box(284, 596, 553, 316), box(851, 596, 553, 316)];

describe('a way', () => {
  it('begins and ends where the box stood and stands, with all four edges at once', () => {
    expect([wayAt(0), wayAt(GOES)]).toEqual([expect.closeTo(0, 3), expect.closeTo(1, 3)]);
    const half = between(beside, hand, { ms: 0, x: 0.5, y: 0.5 });
    expect([half.l, half.t, wide(half), high(half)]).toEqual([615, 112, 553.5, 470]);
  });
});

describe('how a tile gets to its place', () => {
  const still: Goes = [hand, hand];
  /** Each tile that goes, and how: straight, or round a corner, along which side first. */
  const routed = (all: Record<string, Goes>, past: Goes[] = [still]) =>
    Object.fromEntries([...routes(new Map(Object.entries(all)), past)].map(([key, [, , bend]]) => [key, bend ? (bend.x[0] < bend.y[0] ? 'across first' : 'down first') : 'straight']));
  /** How much of it lies over another on its way, at most. */
  const over = (one: Goes, other: Goes) =>
    Math.max(...Array.from({ length: GOES + 1 }, (_, ms) => common(goneBy(one, ms), goneBy(other, ms))).map((both) => Math.min(wide(both), high(both))));

  it('goes along its own row', () => {
    expect(routed({ last: [last, below] })).toEqual({ last: 'straight' });
  });

  it('goes up beside the dark tile, and round its corner where a part of it stands under that', () => {
    expect(routed({ last: [box(946, 596, 459, 316), beside] })).toEqual({ last: 'straight' });
    expect(routed({ last: [last, beside] })).toEqual({ last: 'across first' });
    expect(routed({ below: [below, beside] })).toEqual({ below: 'across first' });
    expect(routed({ row: [box(284, 596, 1120, 316), beside] })).toEqual({ row: 'across first' });
  });

  it('is never under the dark tile as it turns the corner', () => {
    for (const from of [last, below, box(284, 596, 1120, 316)]) {
      const up = routes(new Map([['one', [from, beside] as Goes]]), [still]).get('one')!;
      expect(over(up, still)).toBeLessThan(4);
      const down = routes(new Map([['one', [beside, from] as Goes]]), [still]).get('one')!;
      expect(down[2]!.y[0]).toBe(0);
      expect(over(down, still)).toBeLessThan(4);
    }
  });

  it('has no way where two would change places: the one that goes less far has it', () => {
    const row = box(284, 596, 1120, 316);
    expect(routed({ row: [row, beside], low: [box(946, 354, 459, 228), below] })).toEqual({ row: 'across first' });
    expect(routed({ below: [below, beside], last: [last, below] })).toEqual({ last: 'straight' });
  });

  it('keeps clear of what was in hand, which goes back to a place of its own', () => {
    const [low, back] = [box(284, 112, 648, 255), box(284, 381, 553, 459)];
    expect(routed({ beside: [beside, box(851, 381, 553, 459)] }, [[low, low], [hand, back]])).toEqual({ beside: 'down first' });
  });

  it('takes a tile that grows where it stands for one that stays', () => {
    expect(routed({ below: [below, box(284, 596, 700, 316)] })).toEqual({ below: 'straight' });
  });
});

describe('what two boxes have in common', () => {
  it('is less than nothing between two that stand apart', () => {
    expect(wide(common(hand, beside))).toBe(-14);
    expect(high(common(hand, below))).toBe(-14);
  });
});
