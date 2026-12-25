import { describe, expect, it } from 'vitest';
import { CONFIDENCE_TONE, KEPT_TONE } from './statusColours';

describe('the one map of status colours (UX-46)', () => {
  it('keeps amber for at risk and red for will miss, draws Likely as neutral, and sure and kept in green', () => {
    expect(CONFIDENCE_TONE).toEqual({ sure: 'green', likely: 'ink', at_risk: 'amber', will_miss: 'red' });
    expect(KEPT_TONE).toBe('green');
  });
});
