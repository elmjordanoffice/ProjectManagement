import { describe, expect, it } from 'vitest';
import { payTerm } from './payTerm';

const facts = { from: 100, due: 145, today: 112 };
const fills = (d: ReturnType<typeof payTerm>) => d.over.map((s) => s.fill ?? s.line);

describe('the days a client has to pay in', () => {
  it('end at the due date, with today on the way', () => {
    const d = payTerm(facts, 300);
    expect(d.dueAt).toBe(293);
    expect(d.today).toBeCloseTo((293 * 12) / 45);
    expect(fills(d)).toEqual(['ink', 'ground', 'today']);
  });
  it('start on the day the invoice arrived, with nothing lived yet', () => {
    const d = payTerm({ ...facts, today: 100 }, 300);
    expect(d.today).toBe(0);
    expect(fills(d)).toEqual(['ground', 'today']);
  });
  it('are red past the due date, and all of them stay inside the drawing', () => {
    const d = payTerm({ ...facts, today: 160 }, 300);
    expect(d.dueAt).toBeLessThan(293);
    expect(d.today).toBe(293);
    expect(fills(d)).toContain('late');
  });
});
