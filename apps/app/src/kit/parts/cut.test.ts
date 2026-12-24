import { describe, expect, it } from 'vitest';
import { cutOf, firstOf, missing, WAY } from './cut';

const usual = { flows: false, scale: 1 };

describe('how much of its proof a phone\'s card shows', () => {
  it('shows all of a proof that has room', () => {
    expect(cutOf({ ...usual, needs: 210, has: { height: 210, taken: null } }).cut).toBe(false);
    // Not measured yet, it isn't cut: nothing is taken away before it is known to be too much.
    expect(cutOf({ ...usual, needs: 900, has: { height: Infinity, taken: null } }).cut).toBe(false);
  });

  it('cuts one that needs more, and keeps it cut once the way to the rest has taken its room', () => {
    expect(cutOf({ ...usual, needs: 244, has: { height: 210, taken: null } })).toEqual({ cut: true, tooShort: false });
    expect(cutOf({ ...usual, needs: 244, has: { height: 210 - WAY, taken: WAY } })).toEqual({ cut: true, tooShort: false });
  });

  it('shows all of it again when it fits without the way to the rest', () => {
    expect(cutOf({ ...usual, needs: 208, has: { height: 210 - WAY, taken: WAY } }).cut).toBe(false);
  });

  it('says when what is left is too little to read, before the way to the rest takes its room and after', () => {
    expect(cutOf({ ...usual, needs: 244, has: { height: 0, taken: null } })).toEqual({ cut: true, tooShort: true });
    expect(cutOf({ ...usual, needs: 244, has: { height: 40, taken: WAY } })).toEqual({ cut: true, tooShort: true });
    expect(cutOf({ ...usual, scale: 1.4, needs: 244, has: { height: 70, taken: WAY } })).toEqual({ cut: true, tooShort: true });
  });

  it('shows the first of it in large letters, unless the rest is no taller than the way to it', () => {
    const large = { flows: true, scale: 2, has: { height: 0, taken: null } };
    expect(cutOf({ ...large, needs: 400 })).toEqual({ cut: true, tooShort: false });
    expect(cutOf({ ...large, needs: firstOf(2) + WAY })).toEqual({ cut: false, tooShort: false });
  });
});

describe('how far a page scrolls to show what an answer opened', () => {
  const view = { from: 64, to: 582 };
  it('stays where it is while all of it is seen', () => {
    expect(missing({ ...view, top: 300, bottom: 582 })).toBe(0);
  });
  it('goes as far as is missing, and a little more', () => {
    expect(missing({ ...view, top: 500, bottom: 640 })).toBe(58 + 16);
  });
  it('never scrolls the start of it away for its end', () => {
    expect(missing({ ...view, top: 200, bottom: 1200 })).toBe(200 - 64 - 16);
    expect(missing({ ...view, top: 40, bottom: 1200 })).toBe(0);
  });
});
