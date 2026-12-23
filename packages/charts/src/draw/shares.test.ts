import { describe, expect, it } from 'vitest';
import { shareLength, shares, sharesFit } from './shares';

const of = (...parts: [number, string][]) => parts.map(([percent, words], i) => ({ key: `s${i}`, percent, words }));
const fee = of([10, 'Signed'], [20, 'Design accepted'], [30, 'Testing release accepted'], [30, 'Go-live'], [10, 'Warranty ends']);

describe('a fee in its shares', () => {
  it('is one length, cut in proportion, with 4 between the pieces', () => {
    const { cells, over } = shares(fee, 576);
    expect(over).toHaveLength(5);
    expect(cells.map((c) => Math.round(c.s))).toEqual([0, 60, 176, 348, 576]);
    expect(Math.round(cells[1]!.w)).toBe(106);
  });
  it('ends the last words where the drawing ends, when their own piece is too short for them', () => {
    expect(shares(fee, 576).cells.at(-1)).toMatchObject({ s: 576, w: 96, ends: true });
    expect(shares(of([50, 'Half'], [50, 'The rest']), 576).cells.at(-1)).toMatchObject({ ends: false });
  });
  it('holds words under their pieces only where they fit there', () => {
    expect(sharesFit(of([20, 'Signed'], [40, 'Design accepted'], [40, 'Go-live']), 576, 14)).toBe(true);
    expect(sharesFit(of([10, 'Signature'], [90, 'Acceptance of the release']), 576, 14)).toBe(false);
    expect(sharesFit(of([20, 'Signed'], [40, 'Design accepted'], [40, 'Go-live']), 576, 14, 3)).toBe(false);
  });
  it('draws one share by itself as long as its part of the largest', () => {
    const d = (percent: number) => shareLength(percent, 30, 112)[0]!.d;
    const starts = (percent: number) => /^M\s?[\d.]+/.exec(d(percent))?.[0];
    expect(d(30)).not.toEqual(d(10));
    expect(starts(30)).toEqual(starts(10));
  });
});
