import { describe, expect, it } from 'vitest';
import { ringStart, share } from './moves';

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
