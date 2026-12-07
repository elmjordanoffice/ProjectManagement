import { describe, expect, it } from 'vitest';
import { ringStart, share, shiftAlong, spanFromStart } from './moves';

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
