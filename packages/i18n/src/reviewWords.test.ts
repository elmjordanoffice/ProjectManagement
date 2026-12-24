import { describe, expect, it } from 'vitest';
import { reviewDecisionLine } from './reviewWords';

describe('a decision’s line as Deputy reads it', () => {
  it('stays in the words it was recorded with', () => {
    const decision = { decidedOn: '2027-02-10', lookBackOn: '2027-03-10', outcome: null, outcomeOn: null };
    expect(reviewDecisionLine('en', decision)).toBe('Decided on 10 February 2027. No outcome recorded yet. Look back on 10 March 2027.');
    expect(reviewDecisionLine('ar', decision)).toBe('تقرّر في 10 فبراير 2027. لم يُسجَّل ما آل إليه بعد. مراجعته في 10 مارس 2027.');
  });
});
