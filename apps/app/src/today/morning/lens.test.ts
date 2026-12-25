import { describe, expect, it } from 'vitest';
import { acrossAt, ARRIVES, fallsAt, partedAt, stoneAt, strongAt, TAKES, type Lens } from './lens';

const FRAMES = Math.round((TAKES / 1000) * 60);
const times = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES);
const window = { width: 1440, height: 900, rtl: false };
const field = { x: 1060, y: 32, w: 320, h: 52 };
const across = times.map((p) => acrossAt(p, window, 240, field));
const phone = { width: 390, height: 844, rtl: false };
const bar = { x: 12, y: 772, w: 288, h: 60 };
const round = { x: 312, y: 772, w: 60, h: 60 };
const falls = times.map((p) => fallsAt(p, phone, bar, round));

/** An edge goes no further than this between two pictures, in points. */
const FURTHEST = 64;
const furthest = (ways: Lens[]) => Math.max(...ways.slice(1).flatMap((lens, i) => {
  const was = ways[i]!;
  return [lens.x - was.x, lens.y - was.y, lens.x + lens.w - was.x - was.w, lens.y + lens.h - was.y - was.h].map(Math.abs);
}));

describe('the lens of the morning', () => {
  it('sets off from behind the sidebar, tall, and ends as the field', () => {
    expect(across[0]!.x + across[0]!.w).toBeLessThan(240);
    expect(across[0]!.h).toBe(876);
    const { round: corner, ...end } = across.at(-1)!;
    expect(end).toEqual(field);
    expect(corner).toBe(26);
  });

  it('keeps one shape: its corners never meet, and its ends never cross', () => {
    for (const lens of [...across, ...falls.flatMap((one) => [one.bar, one.deputy])]) {
      expect(lens.w).toBeGreaterThan(40);
      expect(lens.h).toBeGreaterThan(40);
      expect(lens.round).toBeLessThanOrEqual(Math.min(lens.w, lens.h) / 2);
    }
  });

  it('has no jump in it', () => {
    expect(furthest(across)).toBeLessThan(FURTHEST);
    expect(furthest(falls.map((one) => one.bar))).toBeLessThan(FURTHEST);
    expect(furthest(falls.map((one) => one.deputy))).toBeLessThan(FURTHEST);
  });

  it('grows as it sets off and closes again on its way to the field', () => {
    const wide = across.map((lens) => lens.w);
    const most = wide.indexOf(Math.max(...wide.slice(0, 34)));
    expect(most).toBeGreaterThan(4);
    expect(most).toBeLessThan(26);
  });

  it('goes the other way in a page that is read from the right', () => {
    const turned = times.map((p) => acrossAt(p, { ...window, rtl: true }, 240, { ...field, x: window.width - field.x - field.w }));
    turned.forEach((lens, i) => expect(lens.x).toBeCloseTo(window.width - across[i]!.x - across[i]!.w, 6));
    const first = fallsAt(0.5, { ...phone, rtl: true }, bar, round).deputy;
    expect(first.x).toBeCloseTo(6, 6);
  });

  it('falls whole on a phone and parts into the bar and Deputy’s round', () => {
    expect(falls[0]!.bar.y + falls[0]!.bar.h).toBeLessThan(0);
    expect(falls[26]!.bar.w).toBeGreaterThan(360);
    const { round: ofBar, ...end } = falls.at(-1)!.bar;
    const { round: ofRound, ...drop } = falls.at(-1)!.deputy;
    expect([end, drop, ofBar, ofRound]).toEqual([bar, round, 30, 30]);
    // The second is seen only as it leaves the first.
    expect(partedAt(0.5)).toBe(0);
    expect(partedAt(0.75)).toBe(1);
  });

  it('gives way to what it gathers into, and there is something there in every frame', () => {
    for (const p of times.slice(4)) expect(strongAt(p) + Number(p >= ARRIVES.from)).toBeGreaterThan(0);
    expect(strongAt(1)).toBe(0);
    expect(strongAt(0.5)).toBe(1);
  });

  it('carries the stone to its place before that is seen', () => {
    const place = { x: 1090, y: 58 };
    expect(stoneAt(1, across.at(-1)!, place, false)).toEqual(place);
    expect(stoneAt(ARRIVES.from, falls[Math.ceil(ARRIVES.from * FRAMES)]!.bar, { x: 342, y: 802 }, true)).toEqual({ x: 342, y: 802 });
    expect(stoneAt(0.3, across[16]!, place, false).x).toBeCloseTo(across[16]!.x + across[16]!.w / 2, 6);
  });
});
