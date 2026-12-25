import { describe, expect, it } from 'vitest';
import { aimAt, drawn, endsAt, litAt, restsAt, TO_TAB, TO_THUMB, waysOf } from './marker';

/** Four tabs of a phone's bar. */
const tab = (i: number) => 5 + i * 69;
const WIDE = 67;
const at = (i: number) => restsAt(tab(i), tab(i) + WIDE);
const aim = (from: ReturnType<typeof at>, i: number, soon: { ahead: number; behind: number } = TO_TAB) => aimAt(from, tab(i), tab(i) + WIDE, soon);

describe('the dark place in the tab bar', () => {
  it('goes with the end that is on the side it goes to, and is longer on its way', () => {
    for (const [from, to] of [[0, 2], [3, 1]] as const) {
      const ways = waysOf(at(from), aim(at(from), to));
      const long = ways.map(({ low, high }) => high.way - low.way);
      expect(Math.max(...long)).toBeGreaterThan(WIDE * 1.5);
      expect(Math.min(...long)).toBeGreaterThan(WIDE - 0.5);
      const ahead = to > from ? 'high' : 'low';
      const behind = to > from ? 'low' : 'high';
      expect(Math.abs(ways[5]![ahead].way - ways[0]![ahead].way)).toBeGreaterThan(1.5 * Math.abs(ways[5]![behind].way - ways[0]![behind].way));
    }
  });

  it('is there within a little more than half a second, never past its place and never in a jump', () => {
    const ways = waysOf(at(0), aim(at(0), 3));
    expect(ways.length).toBeLessThan(40);
    expect(ways.at(-1)).toEqual(at(3));
    ways.forEach(({ low, high }, i) => {
      expect(high.way).toBeLessThanOrEqual(tab(3) + WIDE + 0.01);
      expect(low.way).toBeLessThanOrEqual(tab(3) + 0.01);
      if (i) expect(Math.max(high.way - ways[i - 1]!.high.way, low.way - ways[i - 1]!.low.way)).toBeLessThan(45);
    });
  });

  it('turns round where it is and with the speed it has', () => {
    const first = aim(at(0), 3);
    const then = endsAt(at(0), first, 0.12);
    const [now, next] = waysOf(then, aim(then, 0));
    expect(now).toEqual(then);
    expect(next!.high.way).toBeGreaterThan(then.high.way);
    expect(waysOf(then, aim(then, 0)).at(-1)).toEqual(at(0));
  });

  it('is with the thumb in a sixth of a second', () => {
    const { low, high } = endsAt(at(0), aim(at(0), 1, TO_THUMB), 1 / 6);
    expect(tab(1) + WIDE - high.way).toBeLessThan(1);
    expect(tab(1) - low.way).toBeLessThan(3);
  });

  it('is as high as a tab at rest, a little thinner on its way, and never narrower than high', () => {
    expect(drawn(at(1), 5, 54)).toEqual({ x: tab(1) + WIDE / 2, y: 32, w: WIDE, h: 54 });
    for (const ends of waysOf(at(0), aim(at(0), 3))) {
      const { w, h } = drawn(ends, 5, 54);
      expect(h).toBeGreaterThanOrEqual(48);
      expect(w).toBeGreaterThanOrEqual(h);
    }
  });

  it('turns light what is written where it stands, and nothing else', () => {
    const middle = (i: number) => tab(i) + WIDE / 2;
    expect([0, 1, 2, 3].map((i) => litAt(at(1), middle(i)))).toEqual([0, 1, 0, 0]);
    const passed = waysOf(at(0), aim(at(0), 2)).map((ends) => litAt(ends, middle(1)));
    expect(Math.max(...passed)).toBe(1);
    expect(passed.at(-1)).toBe(0);
  });
});
