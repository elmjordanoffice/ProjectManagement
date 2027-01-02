import { describe, expect, it } from 'vitest';
import { lasts } from './smooth';
import { clearOf, flight, flown, flownAt, resting, type Spot } from './stoneWay';

const button: Spot = { x: 34, y: 800, w: 24 };
const title: Spot = { x: 1010, y: 48, w: 22 };

/** Across, or up and down. */
const furthest = (way: Spot[]) => Math.max(...way.slice(1).map((at, i) => Math.max(Math.abs(at.x - way[i]!.x), Math.abs(at.y - way[i]!.y))));

describe('the way of Deputy’s stone', () => {
  it.each([
    ['a computer', false, 0],
    ['a phone', true, 700],
  ] as const)('sets off where it stands and ends exactly where it stands then, on %s', (_where, phone, tall) => {
    for (const [from, to, way] of [
      [button, title, 'out'],
      [title, button, 'back'],
    ] as const) {
      const frames = flown(flight(resting(from), to, way, phone, tall));
      expect(frames[0]).toEqual(from);
      expect(frames.at(-1)).toEqual(to);
      expect(lasts(frames.length)).toBeLessThan(1500);
    }
  });

  it('goes no further between two frames than the eye follows', () => {
    expect(furthest(flown(flight(resting(button), title, 'out', false)))).toBeLessThan(64);
    expect(furthest(flown(flight(resting(title), button, 'back', false)))).toBeLessThan(64);
  });

  it('goes across by itself, so its way is a bow and never a straight line', () => {
    const middle = flownAt(flight(resting(button), title, 'back', false), 160);
    const across = (middle.x.way - button.x) / (title.x - button.x);
    const upright = (middle.y.way - button.y) / (title.y - button.y);
    expect(Math.abs(across - upright)).toBeGreaterThan(0.1);
  });

  it('turns round where it is with the speed it has, and doesn’t wait then', () => {
    const out = flight(resting(button), title, 'out', false);
    const now = flownAt(out, 120);
    const back = flight(now, button, 'back', false);
    expect(back.across.after).toBe(0);
    expect(flownAt(back, 0)).toEqual(now);
    // It still goes on for a moment the way it went.
    expect(flownAt(back, 8).x.way).toBeGreaterThan(now.x.way);
    expect(flown(back).at(-1)).toEqual(button);
  });

  it('is clear of the name beside it before the name is seen, also where it comes from the far side of it', () => {
    const field: Spot = { x: 1110, y: 60, w: 22 };
    const letters = { from: 1031, to: 1090, top: 37, foot: 59 };
    const way = flown(flight(resting(field), title, 'out', false));
    const clear = clearOf(way, letters);
    expect(clear).toBeGreaterThan(0);
    expect(clear).toBeLessThan(way.length);
    expect(clearOf(way.slice(clear), letters)).toBe(0);
    expect(clearOf([button], letters)).toBe(0);
  });

  it('comes up with the sheet it belongs to, however short its own way is', () => {
    const near: Spot = { x: 40, y: 760, w: 22 };
    const home: Spot = { x: 330, y: 800, w: 28 };
    expect(flight(resting(home), near, 'out', true, 740).upright.soon).toBeGreaterThanOrEqual(flight(resting(home), near, 'out', true).upright.soon);
  });
});
