import { describe, expect, it } from 'vitest';
import { stillOpens } from './made';

describe('a link just made', () => {
  const made = { id: 'b', url: 'https://example.com/r/b', until: '9 April' };
  it('opens until the paper’s links say otherwise', () => {
    expect(stillOpens(made, undefined)).toBe(true);
    // Read before it was made.
    expect(stillOpens(made, [{ id: 'a', state: 'revoked' }])).toBe(true);
    expect(stillOpens(made, [{ id: 'b', state: 'live' }, { id: 'a', state: 'revoked' }])).toBe(true);
  });
  it('is no link to copy again once it was stopped, ran out, or its paper was approved anew', () => {
    for (const state of ['revoked', 'expired', 'older']) expect(stillOpens(made, [{ id: 'b', state }])).toBe(false);
  });
});
