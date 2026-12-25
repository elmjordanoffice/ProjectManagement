import { describe, expect, it } from 'vitest';
import { outside, setWords, settle } from '../test/laws';
import type { WorkRoom } from '../work';
import { layHold, layLying, stepOf, type HoldData } from './holds';

const room = (width: number): WorkRoom => ({ width, scale: 1, note: 21, small: 18, sizeOf: () => undefined });
const back = [
  { key: 'approve', size: 5, dashed: true },
  { key: 'branch', size: 3, dashed: true },
  { key: 'hours', size: 1, dashed: true },
];
const past = [
  { key: '1', done: 13 },
  { key: '2', done: 18 },
  { key: '3', done: 17 },
];
const empty: HoldData = { items: back, average: 16, past };
const chosen: HoldData = { ...empty, items: [...back, { key: 'code', size: 3, dashed: false }, { key: 'cancel', size: 3, dashed: false }] };
const over: HoldData = { ...empty, items: [...back, { key: 'family', size: 8, dashed: false }, { key: 'card', size: 5, dashed: false }] };
/** The places with the words in them, as they come out on a page. */
const says = (key: string) => [{ text: key.startsWith('size:') ? '5' : key === 'average' ? '16 on average' : 'Sprint 3: 17', size: 13, line: 18 }];
const place = (laid: { places: { key: string; y: number }[] }, key: string) => laid.places.find((p) => p.key === key);

describe('what a sprint can hold', () => {
  it('gives each item the height of its points, one on another', () => {
    const laid = layHold(room(400), empty, 26);
    const [approve, branch, hours] = laid.slots;
    expect(approve!.h + 4).toBeCloseTo(5 * 26, 5);
    expect(branch!.h + 4).toBeCloseTo(3 * 26, 5);
    expect(branch!.y).toBeLessThan(approve!.y);
    expect(hours!.y).toBeLessThan(branch!.y);
    // The line at the average is as far over the foot as sixteen points are tall.
    expect(place(laid, 'average')!.y).toBeCloseTo(approve!.y + approve!.h + 3 - 16 * 26, 0);
  });

  it('draws what may come back in a dashed line and what was chosen in a whole one', () => {
    const laid = layHold(room(400), chosen, 26);
    const slots = laid.shapes.filter((s) => s.width === 1.5 && /a/.test(s.d));
    expect(slots.filter((s) => s.dash)).toHaveLength(3);
    expect(slots.filter((s) => !s.dash && s.fill === 'raised')).toHaveLength(2);
  });

  it('grows with what is in it, and is never late or at risk', () => {
    const laid = layHold(room(400), over, 26);
    expect(laid.height).toBeGreaterThan(layHold(room(400), empty, 26).height);
    expect(laid.shapes.some((s) => s.line === 'late' || s.fill === 'late')).toBe(false);
    expect(laid.slots.every((s) => s.y >= 0)).toBe(true);
  });

  it('keeps the words on its edge off each other and beside the box', () => {
    const { laid, room: set } = settle(300, 1, says, (room) => layHold(room, empty, 26));
    const rows = [...laid.places].sort((a, b) => a.y - b.y);
    expect(rows).toHaveLength(4);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.y - rows[i - 1]!.y).toBeGreaterThanOrEqual(18);
    for (const words of setWords(rows, set)) expect(words.right).toBeLessThanOrEqual(300);
  });

  it('gives an item with no estimate a line of its own that counts for nothing', () => {
    const without = layHold(room(400), empty, 26);
    const laid = layHold(room(400), { ...empty, items: [...back, { key: 'pipeline', size: null, dashed: false }] }, 26);
    expect(laid.slots.find((s) => s.key === 'pipeline')!.h).toBeGreaterThanOrEqual(18);
    expect(laid.height).toBeCloseTo(without.height + 24, 0);
  });

  it('makes a point less tall for a team that finishes many', () => {
    expect(stepOf(empty, 26, 560)).toBe(26);
    expect(stepOf({ items: [], average: 60, past: [] }, 26, 560)).toBeCloseTo(560 / 61, 5);
  });

  it('stands with nothing in it and no average yet', () => {
    const laid = layHold(room(400), { items: [], average: null, past: [] }, 26);
    expect(laid.slots).toEqual([]);
    expect(laid.places).toEqual([]);
  });
});

describe('the same box lying down', () => {
  it('stays within its width, each item as long as its points', () => {
    for (const data of [empty, chosen, over]) {
      const { laid, room: set } = settle(350, 1, says, (room) => layLying(room, data));
      expect(laid.places.length).toBeGreaterThan(1);
      expect(outside(setWords(laid.places, set), 350, laid.height)).toEqual([]);
    }
    const sizes = layLying(room(350), empty).places.filter((p) => p.key.startsWith('size:'));
    expect(sizes.map((p) => p.key)).toEqual(['size:approve', 'size:branch', 'size:hours']);
  });

  it('says the figure of one point at twice the letters too, as large as its box lets it, and never under 13', () => {
    const said = (key: string) => [{ text: key === 'average' ? '16 average' : key === 'size:hours' ? '1' : key === 'size:many' ? '60' : '5', size: 14, line: 20 }];
    const figures = (width: number, data: HoldData) => settle(width, 2, said, (room) => layLying(room, data)).laid.places.filter((p) => p.key.startsWith('size:'));
    for (const width of [350, 280]) {
      const [five, three, one] = figures(width, empty);
      expect([five!.share, three!.share]).toEqual([undefined, undefined]);
      expect(one!.share).toBeLessThan(1);
      expect(one!.share! * 28).toBeGreaterThanOrEqual(13);
    }
    // Where even that has no room, the box stands alone.
    expect(figures(280, { ...empty, items: [...back, { key: 'many', size: 60, dashed: false }] }).map((p) => p.key)).not.toContain('size:hours');
  });
});
