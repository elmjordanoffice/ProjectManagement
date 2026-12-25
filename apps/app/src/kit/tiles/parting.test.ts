import { describe, expect, it } from 'vitest';
import { framesOf } from '../frame/smooth';
import { dropAt, pieces, SENDS, tickAt, type Box } from './parting';

const BUTTON: Box = { x: 24, y: 300, w: 236, h: 52 };
const TICKS: Box[] = [
  { x: 53, y: 120, w: 20, h: 20 },
  { x: 53, y: 174, w: 20, h: 20 },
];
const steps = Array.from({ length: 101 }, (_, i) => i / 100);

describe('a question that parts', () => {
  it.each([false, true])('is the whole button before it goes (rtl %s)', (rtl) => {
    const drops = TICKS.map((tick, i) => dropAt(0, i, 2, BUTTON, tick, rtl));
    expect(Math.min(...drops.map(({ x, w }) => x - w / 2))).toBeCloseTo(BUTTON.x, 6);
    expect(Math.max(...drops.map(({ x, w }) => x + w / 2))).toBeCloseTo(BUTTON.x + BUTTON.w, 6);
    for (const { y, h, opacity } of drops) expect([y, h, opacity]).toEqual([326, 52, 1]);
    // The round end of one lies in the middle of the other's, so that nothing is seen between them.
    const [one, two] = drops.sort((a, b) => a.x - b.x);
    expect(one!.x + one!.w / 2 - (two!.x - two!.w / 2)).toBeCloseTo(BUTTON.h, 6);
    // The first is at the side where reading begins.
    expect(dropAt(0, 0, 2, BUTTON, TICKS[0]!, rtl).x < BUTTON.x + BUTTON.w / 2).toBe(!rtl);
  });

  it('is one drop where only one is asked', () => {
    const { x, w } = dropAt(0, 0, 1, BUTTON, TICKS[0]!, false);
    expect([x - w / 2, w]).toEqual([BUTTON.x, BUTTON.w]);
  });

  it('lands on each face, and is a tick there', () => {
    TICKS.forEach((tick, i) => {
      const { x, y, opacity } = dropAt(1, i, 2, BUTTON, tick, false);
      expect([x, y, opacity]).toEqual([tick.x + 10, tick.y + 10, 0]);
      expect(tickAt(1, i)).toBe(1);
    });
  });

  it('never shows nothing between the drop and its tick, and never goes back on its way', () => {
    TICKS.forEach((tick, i) => {
      let last = Infinity;
      for (const p of steps) {
        const { x, y, opacity } = dropAt(p, i, 2, BUTTON, tick, false);
        expect(Math.max(opacity, tickAt(p, i))).toBeGreaterThan(0.6);
        const left = Math.hypot(x - tick.x - 10, y - tick.y - 10);
        expect(left).toBeLessThanOrEqual(last + 1e-9);
        last = left;
      }
    });
  });

  it('goes no further in a frame than twice its size, there and back', () => {
    for (const [from, to, soon] of [[0, 1, SENDS.there], [1, 0, SENDS.back]] as const)
      TICKS.forEach((tick, i) => {
        const all = framesOf({ way: from, speed: 0 }, to, soon).map((p) => dropAt(p, i, 2, BUTTON, tick, false));
        all.slice(1).forEach(({ x, y }, k) => expect(Math.hypot(x - all[k]!.x, y - all[k]!.y)).toBeLessThan(42));
      });
  });

  it('is drawn with pieces that reach as far as it does', () => {
    for (const drop of [{ x: 100, y: 50, w: 80, h: 30, opacity: 1 }, { x: 100, y: 50, w: 20, h: 28, opacity: 1 }]) {
      const boxes = pieces(drop, 52).map((css) => {
        const [x, y, sx, sy] = css.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number];
        return { x: x + 26 - 26 * sx, end: x + 26 + 26 * sx, y: y + 26 - 26 * sy, foot: y + 26 + 26 * sy };
      });
      expect(Math.max(...boxes.map(({ end }) => end)) - Math.min(...boxes.map(({ x }) => x))).toBeCloseTo(drop.w, 1);
      expect(Math.max(...boxes.map(({ foot }) => foot)) - Math.min(...boxes.map(({ y }) => y))).toBeCloseTo(drop.h, 1);
    }
  });
});
