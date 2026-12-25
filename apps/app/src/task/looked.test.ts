import { describe, expect, it } from 'vitest';
import { lookedFor } from './looked';

const EARLIER = { dataUpdatedAt: 1_000 };
const missing = { has: false, seen: false, asked: null };

describe('a task that is opened', () => {
  it('is here as soon as the plan has it, and on its way while there is no plan', () => {
    expect(lookedFor({ ...missing, has: true }, EARLIER)).toBe('here');
    expect(lookedFor({ ...missing, has: null }, { dataUpdatedAt: 0 })).toBe('coming');
  });

  it('isn’t gone because the plan at hand doesn’t have it: that may have been read before the task was made', () => {
    expect(lookedFor(missing, EARLIER)).toBe('look');
  });

  it('is waited for until a plan comes that was asked for since, and only once', () => {
    // An answer that came just before it was asked for says no more than the one at hand.
    expect(lookedFor({ ...missing, asked: 2_000 }, EARLIER)).toBe('coming');
    expect(lookedFor({ ...missing, asked: 2_000 }, { dataUpdatedAt: 2_000 })).toBe('coming');
    expect(lookedFor({ ...missing, asked: 2_000 }, { dataUpdatedAt: 2_400 })).toBe('gone');
    expect(lookedFor({ ...missing, asked: 2_000, has: true }, { dataUpdatedAt: 2_400 })).toBe('here');
  });

  it('is gone at once when it was here and isn’t any more', () => {
    expect(lookedFor({ ...missing, seen: true }, EARLIER)).toBe('gone');
  });
});
