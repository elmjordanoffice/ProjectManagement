import { describe, expect, it } from 'vitest';
import { growAt, growFrom, IN_PLACE, ringStart, share, shiftAlong, spanFromStart } from './moves';

describe('a card opening into its page', () => {
  const page = { x: 0, y: 0, width: 400, height: 800 };

  it('starts the page at the card: its centre on the card centre, scaled to the card', () => {
    const card = { x: 20, y: 100, width: 160, height: 80 };
    expect(growFrom(card, page)).toEqual({ translateX: 100 - 200, translateY: 140 - 400, scaleX: 0.4, scaleY: 0.1 });
  });

  it('grows from the side the card is on, in either direction, as window coordinates do not mirror', () => {
    const left = growFrom({ x: 0, y: 0, width: 100, height: 100 }, page);
    const right = growFrom({ x: 300, y: 0, width: 100, height: 100 }, page);
    expect(left.translateX).toBeLessThan(0);
    expect(right.translateX).toBeGreaterThan(0);
  });

  it('is drawn in place when either rectangle has no size yet', () => {
    expect(growFrom({ x: 10, y: 10, width: 0, height: 40 }, page)).toBe(IN_PLACE);
    expect(growFrom({ x: 10, y: 10, width: 40, height: 40 }, { ...page, height: 0 })).toBe(IN_PLACE);
  });

  it('moves from the card at the start to the page in place at the end', () => {
    const from = growFrom({ x: 20, y: 100, width: 160, height: 80 }, page);
    expect(growAt(from, 0)).toEqual(from);
    expect(growAt(from, 1)).toEqual(IN_PLACE);
    expect(growAt(from, 0.5)).toEqual({ translateX: -50, translateY: -130, scaleX: 0.7, scaleY: 0.55 });
  });
});

describe('a ring filling from its last value', () => {
  it('starts from the value the person last saw', () => {
    expect(ringStart(0.75, 0.5)).toBe(0.5);
  });

  it('is drawn in place when no earlier value is known, rather than filling from nothing', () => {
    expect(ringStart(0.75)).toBe(0.75);
    expect(ringStart(0.75, null)).toBe(0.75);
  });

  it('starts from none when that is what the person last saw', () => {
    expect(ringStart(0.75, 0)).toBe(0);
  });

  it('never draws past its ends', () => {
    expect(share(1.4)).toBe(1);
    expect(share(-0.2)).toBe(0);
    expect(share(Number.NaN)).toBe(0);
    expect(ringStart(2, -1)).toBe(0);
  });
});

describe('a marker sliding along its track', () => {
  const segment = { x: 52, y: 2, width: 80, height: 28 };

  it('measures its target from the start of the track: the left edge in English', () => {
    expect(spanFromStart(segment, 200, 'x', false)).toEqual({ offset: 52, length: 80 });
    expect(shiftAlong(52, 'x', false)).toBe(52);
  });

  it('measures from the right edge in Arabic, and moves towards the left to reach it', () => {
    expect(spanFromStart(segment, 200, 'x', true)).toEqual({ offset: 200 - 52 - 80, length: 80 });
    expect(shiftAlong(68, 'x', true)).toBe(-68);
  });

  it('runs top to bottom on an upright track in either direction', () => {
    expect(spanFromStart(segment, 200, 'y', true)).toEqual({ offset: 2, length: 28 });
    expect(shiftAlong(2, 'y', true)).toBe(2);
  });
});
