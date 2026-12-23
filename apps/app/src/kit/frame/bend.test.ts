import { describe, expect, it, vi } from 'vitest';
import { bendKey, bendMap, bendOf, canBend, shelf, type PaneSize } from './bend';

const CHROMIUM = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const CHROME_ON_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1';
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0';

describe('where glass bends what is behind it', () => {
  it('is in Chromium alone, by its engine and not by its name', () => {
    expect([CHROMIUM, ANDROID, SAFARI, CHROME_ON_IPHONE, FIREFOX].map((agent) => canBend(agent))).toEqual([true, true, false, false, false]);
  });
});

describe('the bend of a pane', () => {
  it('reaches in as far as its corner is round, and no further than its middle', () => {
    expect(bendOf({ width: 236, height: 876, corner: 22, parting: 0 }).reach).toBeCloseTo(23.1);
    expect(bendOf({ width: 300, height: 64, corner: 32, parting: 0.13 }).reach).toBe(32);
    // A corner that is hardly round still bends a little way in.
    expect(bendOf({ width: 300, height: 300, corner: 0, parting: 0 }).reach).toBeCloseTo(14.7);
  });

  it('is weaker where it has less room to happen in', () => {
    expect(bendOf({ width: 300, height: 64, corner: 32, parting: 0.13 }).strength).toBe(62);
    expect(bendOf({ width: 236, height: 876, corner: 22, parting: 0 }).strength).toBeCloseTo((62 * 23.1) / 30);
  });
});

/** The map's pull at a point of the pane, -1 to 1 along and down. */
const pull = (size: PaneSize, x: number, y: number) => {
  const map = bendMap(size);
  const at = (Math.floor(y / map.step) * map.width + Math.floor(x / map.step)) * 4;
  return [(map.data[at]! - 128) / 127, (map.data[at + 1]! - 128) / 127, map.data[at + 3]!];
};

describe('its map', () => {
  const bar = { width: 236, height: 876, corner: 22, parting: 0 };

  it('covers the pane', () => {
    const map = bendMap(bar);
    expect(map.width * map.step).toBeGreaterThanOrEqual(bar.width);
    expect(map.height * map.step).toBeGreaterThanOrEqual(bar.height);
    expect(map.data).toHaveLength(map.width * map.height * 4);
  });

  it('leaves the middle as it is, and pulls most at the edge, from inside', () => {
    expect(pull(bar, 118, 438)).toEqual([0, 0, 255]);
    const [start, , ] = pull(bar, 1, 438);
    const [further, , ] = pull(bar, 10, 438);
    expect(start!).toBeGreaterThan(0.8);
    expect(further!).toBeGreaterThan(0);
    expect(further!).toBeLessThan(start!);
    expect(pull(bar, 235, 438)[0]!).toBeLessThan(-0.8);
    expect(pull(bar, 118, 1)[1]!).toBeGreaterThan(0.8);
    expect(pull(bar, 118, 875)[1]!).toBeLessThan(-0.8);
  });

  it('is the same on both sides, and top and bottom', () => {
    for (const [x, y] of [[2, 300], [5, 5], [9, 12], [60, 3]] as const) {
      const [a, b] = pull(bar, x, y);
      const [across] = pull(bar, bar.width - x - 1, y);
      const [, down] = pull(bar, x, bar.height - y - 1);
      expect(across!).toBeCloseTo(-a!, 1);
      expect(down!).toBeCloseTo(-b!, 1);
    }
  });

  it('follows a round corner', () => {
    const [x, y] = pull(bar, 7, 7);
    expect(x!).toBeGreaterThan(0.2);
    expect(x!).toBeCloseTo(y!, 1);
  });
});

describe('panes of one size and corner', () => {
  const size = (width: number): PaneSize => ({ width, height: 64, corner: 32, parting: 0.13 });

  it('share one filter', () => {
    const make = vi.fn((s: PaneSize) => bendKey(s));
    const drop = vi.fn();
    const bends = shelf(make, drop, 0);
    expect(bends.take(size(300))).toBe(bends.take(size(300)));
    expect(make).toHaveBeenCalledTimes(1);
    bends.give(size(300));
    expect(drop).not.toHaveBeenCalled();
    bends.give(size(300));
    expect(drop).toHaveBeenCalledTimes(1);
  });

  it('are told apart by width, height, corner, and how far their kind parts the colours', () => {
    expect(new Set([size(300), size(301), { ...size(300), height: 65 }, { ...size(300), corner: 26 }, { ...size(300), parting: 0 }].map(bendKey)).size).toBe(5);
  });

  it('are kept a while after the last of them has gone, so a menu that opens again builds nothing', () => {
    const make = vi.fn((s: PaneSize) => bendKey(s));
    const drop = vi.fn();
    const bends = shelf(make, drop, 2);
    for (const width of [100, 200, 300]) {
      bends.take(size(width));
      bends.give(size(width));
    }
    // The oldest gives way.
    expect(drop.mock.calls).toEqual([[bendKey(size(100))]]);
    bends.take(size(300));
    expect(make).toHaveBeenCalledTimes(3);
    // One in use is never dropped, however old.
    for (const width of [400, 500, 600]) {
      bends.take(size(width));
      bends.give(size(width));
    }
    expect(drop.mock.calls.flat()).not.toContain(bendKey(size(300)));
  });
});
