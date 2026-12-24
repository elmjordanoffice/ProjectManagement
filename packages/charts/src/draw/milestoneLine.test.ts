import { describe, expect, it } from 'vitest';
import { milestoneLine } from './milestoneLine';

const mark = (day: number, over: { done?: boolean } = {}) => ({ day, done: false, ...over });

describe('the milestones of a report on one line', () => {
  it('each stand over their own words, and the words never meet', () => {
    const d = milestoneLine({ marks: [mark(100, { done: true }), mark(148), mark(204)], today: 148 }, 576, 22);
    expect(d.fits).toBe(true);
    expect(d.starts[0]).toBe(0);
    d.starts.forEach((s, i) => i && expect(s).toBeGreaterThanOrEqual(d.starts[i - 1]! + d.each));
    expect(d.starts.at(-1)! + d.each).toBeLessThanOrEqual(576 + 0.01);
  });
  it('go down the page where two are too close for their words', () => {
    expect(milestoneLine({ marks: [mark(100), mark(101), mark(102), mark(300)], today: 90 }, 576, 22).fits).toBe(false);
  });
  it('draws nothing as lived before the first day', () => {
    const first = (today: number) => milestoneLine({ marks: [mark(100)], today }, 400, 0).over[0]!;
    expect(first(100)).toMatchObject({ line: 'today' });
    expect(first(120)).toMatchObject({ fill: 'ink' });
  });
  it('holds with one milestone on today', () => {
    const d = milestoneLine({ marks: [mark(100)], today: 100 }, 300, 0);
    expect(d.fits).toBe(true);
    expect(d.each).toBe(300);
  });
});
