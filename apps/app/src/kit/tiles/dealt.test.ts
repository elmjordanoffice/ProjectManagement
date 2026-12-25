import { describe, expect, it } from 'vitest';
import { cameUp, DEALS, goesOver, leavingAt, placedAt, pulledAt, showsAt } from './dealt';
import { framesOf } from '../frame/smooth';

const FRONT = { x: 0, y: 92, w: 340, h: 190 };
const WAITS = { x: 10, y: 46, w: 320, h: 63 };
const numbers = (way: string) => [...way.matchAll(/-?[\d.]+(?=px|deg|\))/g)].map(Number);

describe('a stack of questions', () => {
  it('has something to read in the card that comes, all the way', () => {
    for (const p of framesOf({ way: 0, speed: 0 }, 1, DEALS.follows.soon)) {
      const { now, was } = showsAt(p);
      expect(Math.max(now, was)).toBeGreaterThan(0.45);
    }
    expect(showsAt(0)).toMatchObject({ now: 0, was: 1 });
    expect(showsAt(1)).toMatchObject({ now: 1, was: 0, nowBy: 0 });
  });

  it('brings a card from exactly where it waited to exactly where it stands', () => {
    const [x, y, size] = numbers(placedAt(0, WAITS, FRONT));
    expect(size).toBeCloseTo(320 / 340, 3);
    // Seen from its middle, as a browser draws it.
    expect(FRONT.x + x! + (FRONT.w * (1 - size!)) / 2).toBeCloseTo(WAITS.x, 0);
    expect(FRONT.y + y! + (FRONT.h * (1 - size!)) / 2).toBeCloseTo(WAITS.y, 0);
    expect(numbers(placedAt(1, WAITS, FRONT))).toEqual([0, 0, 1]);
  });

  it('lets the answered card go up, and has it back where it was', () => {
    expect(numbers(leavingAt(1)).map(Math.abs)).toEqual([0, 1]);
    expect(numbers(leavingAt(0))).toEqual([-28, 0.97]);
  });

  it('goes with the thumb one to one, and turns no further than seven degrees', () => {
    expect(numbers(pulledAt(80))[0]).toBe(80);
    expect(numbers(pulledAt(-80))[1]).toBeCloseTo(-1.44);
    expect(numbers(pulledAt(-900))[1]).toBe(-7);
  });

  it('has the next card come up as far as the front one has gone, to either side', () => {
    expect(cameUp(0, 340)).toBe(0);
    expect(cameUp(-119, 340)).toBeCloseTo(cameUp(119, 340));
    expect(cameUp(-119, 340)).toBeCloseTo(0.46);
    expect(cameUp(900, 340)).toBe(0.92);
  });

  it('goes over past the middle or when it is thrown there, and back when it is thrown back', () => {
    expect(goesOver(160, 0, 340)).toBe(true);
    expect(goesOver(-160, 0, 340)).toBe(true);
    expect(goesOver(120, 0, 340)).toBe(false);
    expect(goesOver(-60, -1200, 340)).toBe(true);
    expect(goesOver(60, -1200, 340)).toBe(false);
    expect(goesOver(170, -300, 340)).toBe(false);
  });
});
