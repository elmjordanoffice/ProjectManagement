import { describe, expect, it } from 'vitest';
import { leftOut, strength } from './whole';

describe('a part of a fold', () => {
  // A line, a field and a button, of a fold that opens 154 points, with 15 to spare over what stands under it.
  const fold = { all: 154, spare: 15, had: 0 };
  const [LINE, FIELD, BUTTON] = [20, 88, 154];

  it('isn’t there until there is room for all of it', () => {
    for (const foot of [LINE, FIELD, BUTTON]) {
      expect(strength(foot - fold.spare, foot, fold)).toBe(0);
      expect(strength(foot - fold.spare + 2, foot, fold)).toBeGreaterThan(0);
    }
  });

  it('comes from the first to the last, and all of them are there before the fold is open', () => {
    const [line, field, button] = [LINE, FIELD, BUTTON].map((foot) => strength(80, foot, fold));
    expect(line).toBe(1);
    expect(field).toBeGreaterThan(0);
    expect(field).toBeLessThan(1);
    expect(button).toBe(0);
    for (const foot of [LINE, FIELD, BUTTON]) expect(strength(151, foot, fold)).toBe(1);
  });

  it('is there at the end where there is next to nothing to spare', () => {
    expect(strength(154, 154, { ...fold, spare: 2 })).toBe(1);
    expect(strength(151, 154, { ...fold, spare: 2 })).toBe(0);
  });

  it('never left where it was there before', () => {
    const more = { ...fold, had: 60 };
    expect(strength(60, 60, more)).toBe(1);
    expect(strength(60, 90, more)).toBe(0);
  });
});

describe('a text of many lines', () => {
  const text = { top: 10, foot: 110, line: 20 };

  it('comes line by line, and no line is cut', () => {
    expect(leftOut(0, text)).toBe(100);
    expect(leftOut(29, text)).toBe(100);
    expect(leftOut(30, text)).toBe(80);
    expect(leftOut(49, text)).toBe(80);
    expect(leftOut(110, text)).toBe(0);
    expect(leftOut(200, text)).toBe(0);
  });
});
