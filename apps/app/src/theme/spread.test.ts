import { describe, expect, test } from 'vitest';
import { crossing, reachOf, ringOf, SPREADS } from './spread';

const WINDOW = { width: 1440, height: 900 };

describe('night going out from what was pressed', () => {
  test('reaches every corner of the window from wherever it starts', () => {
    for (const from of [{ x: 60, y: 850 }, { x: 720, y: 450 }, { x: 1440, y: 0 }, { x: -20, y: 300 }]) {
      const reach = reachOf(from, WINDOW);
      const corners = [0, WINDOW.width].flatMap((x) => [0, WINDOW.height].map((y) => Math.hypot(x - from.x, y - from.y)));
      expect(reach).toBeGreaterThan(Math.max(...corners));
      expect(ringOf(reach).at(-1)).toBeCloseTo(1, 9);
    }
  });

  test('only ever grows, and is quickest at first', () => {
    const goes = ringOf(1700).map((way, i, all) => way - (all[i - 1] ?? 0));
    expect(goes.every((by) => by > 0)).toBe(true);
    expect(Math.max(...goes.slice(2))).toBe(goes[2]);
  });

  test('holds the page in it still, also between two steps', () => {
    const reach = 1700;
    const all = ringOf(reach);
    // Between two steps the browser draws both along a straight line, and the page would be their product too large.
    const off = all.slice(1).map((b, i) => {
      const a = all[i]!;
      return ((a + b) / 2) * ((1 / a + 1 / b) / 2) - 1;
    });
    const sixtieth = Math.ceil((1000 / 60 / SPREADS) * (all.length - 1));
    for (let i = sixtieth; i < off.length; i++) expect(off[i]! * all[i + 1]! * reach).toBeLessThan(0.5);
  });
});

test('the sidebar sets off and arrives without a jolt', () => {
  const all = crossing();
  const goes = all.slice(1).map((way, i) => way - all[i]!);
  expect(all[0]).toBe(0);
  expect(all.at(-1)).toBeCloseTo(1, 9);
  expect(goes[0]).toBeLessThan(0.001);
  expect(goes.at(-1)).toBeLessThan(0.001);
  // Across a window of 1,440 points no more than 32 of them a frame.
  expect(Math.max(...goes) * (1440 - 260)).toBeLessThan(32);
});
