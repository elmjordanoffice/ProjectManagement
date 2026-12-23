import { describe, expect, it } from 'vitest';
import { tableFit } from './tableFit';

/** The risk register's fifteen columns: the first with a width of its own, the rest with their headings' widths. */
const risks = [{ width: 72, heading: 44 }, ...[30, 60, 40, 58, 40, 60, 62, 62, 60, 92, 40, 62, 48, 130].map((heading) => ({ heading }))];

describe('the columns of a register’s full table', () => {
  it('never makes a column narrower than its heading, and holds the number and the name while the rest scroll', () => {
    const fit = tableFit(risks, 1152);
    fit.least.forEach((w, i) => expect(w).toBeGreaterThanOrEqual(risks[i]!.heading + 36));
    expect(fit.least[1]).toBe(240);
    expect(fit.total).toBeGreaterThan(1152);
    expect(fit.held).toBe(2);
  });

  it('holds nothing when every column fits', () => {
    expect(tableFit(risks.slice(0, 5), 1152).held).toBe(0);
  });
});
