import { describe, expect, it } from 'vitest';
import { layoutBudgetBars } from './budget';
import { layoutFinishForecast, layoutTrend } from './forecast';
import { CHECK_MARK, layoutHealthRings } from './health';

describe('the finish forecast', () => {
  const demo = { today: '2027-03-10', earliest: '2027-09-26', likely: '2027-12-08', latest: '2027-12-08', contract: '2027-08-31', width: 600 };

  it('places today, the contract date, the band and the likely dot in date order, and reads red past the contract date', () => {
    const l = layoutFinishForecast(demo);
    expect(l.todayX).toBeLessThan(l.contractX!);
    expect(l.contractX!).toBeLessThan(l.earliestX);
    expect(l.earliestX).toBeLessThan(l.likelyX!);
    expect(l.band.x).toBe(l.earliestX);
    expect(l.band.width).toBeCloseTo(l.likelyX! - l.earliestX, 1);
    expect(l.likelyToMiss).toBe(true);
    expect(l.dotRole).toBe('red');
    expect(l.past).toMatchObject({ role: 'red', x: l.earliestX });
    expect(l.ticks.length).toBeGreaterThan(2);
    expect(Math.min(l.todayX, l.likelyX!)).toBeGreaterThan(0);
    expect(Math.max(l.todayX, l.likelyX!)).toBeLessThan(600);
  });

  it('runs right to left in Arabic, the same marks mirrored', () => {
    const ltr = layoutFinishForecast(demo);
    const rtl = layoutFinishForecast({ ...demo, dir: 'rtl' });
    expect(rtl.todayX).toBeCloseTo(600 - ltr.todayX, 0);
    expect(rtl.likelyX!).toBeCloseTo(600 - ltr.likelyX!, 0);
    expect(rtl.todayX).toBeGreaterThan(rtl.likelyX!);
  });

  it('is amber only where the band passes the contract date and the likely date does not, and draws no dot without a likely date', () => {
    const amber = layoutFinishForecast({ ...demo, earliest: '2027-08-01', likely: '2027-08-20', latest: '2027-09-10' });
    expect(amber.past?.role).toBe('amber');
    expect(amber.dotRole).toBe('ink');
    const early = layoutFinishForecast({ ...demo, likely: null, latest: null, earliest: '2027-07-01' });
    expect(early.likelyX).toBeNull();
    expect(early.past).toBeNull();
    expect(early.band.width).toBe(0);
  });
});

describe('the confidence trend', () => {
  it('draws one point a week on a count axis from 0, with whole-number gridlines', () => {
    const l = layoutTrend({ counts: [0, 0, 1, 1], width: 300, height: 120 });
    expect(l.points.map((p) => p.count)).toEqual([0, 0, 1, 1]);
    expect(l.grid.map((g) => g.value)).toEqual([0, 1]);
    expect(l.points[0]!.y).toBe(l.grid[0]!.y);
    expect(l.points[3]!.y).toBe(l.grid[1]!.y);
    expect(l.path.startsWith('M')).toBe(true);
    const rtl = layoutTrend({ counts: [0, 2], width: 300, height: 120, dir: 'rtl' });
    expect(rtl.points[0]!.x).toBeGreaterThan(rtl.points[1]!.x);
    expect(layoutTrend({ counts: [3, 9], width: 300, height: 120 }).grid.map((g) => g.value)).toEqual([0, 3, 6, 9]);
  });
});

describe('the health rings', () => {
  const sevenChecks = [2, 3, 6, 4, 4, 3, 4];

  it('fit four to a row on a 390 phone, three at 320, and one row of seven wider, never below 44', () => {
    expect(layoutHealthRings({ checks: sevenChecks, width: 318, drawing: 'phone', labelHeight: 40 })).toMatchObject({ columns: 4, rows: 2, size: 64 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 248, drawing: 'phone', labelHeight: 40 })).toMatchObject({ columns: 3, rows: 3 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 628, drawing: 'tablet', labelHeight: 40 })).toMatchObject({ columns: 7, rows: 1, size: 72 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 1016, drawing: 'desktop', labelHeight: 40 })).toMatchObject({ columns: 7, rows: 1, size: 96 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 200, drawing: 'tablet', labelHeight: 40 }).size).toBe(44);
  });

  it('draw one segment per check, in the reading direction, the check with no data dashed', () => {
    const l = layoutHealthRings({ checks: sevenChecks, width: 1016, drawing: 'desktop', labelHeight: 40, dir: 'rtl' });
    expect(l.rings.map((r) => r.ring.segments.length)).toEqual(sevenChecks);
    expect(l.rings[0]!.x).toBeGreaterThan(l.rings[1]!.x);
    expect(CHECK_MARK.no_data).toEqual({ role: 'inkMuted', dashed: true });
    expect(CHECK_MARK.late.role).toBe('red');
  });
});

describe('budget against work done, with the forecast to completion', () => {
  it('continues spending, dashed, to the forecast, the part past the budget red', () => {
    const l = layoutBudgetBars({ plannedMinor: 360_000_000n, spentMinor: 40_650_000n, earnedMinor: 37_440_000n, forecastMinor: 390_865_385n, width: 400, thickness: 16 });
    expect(l.forecast).not.toBeNull();
    const spent = l.bars[0]!;
    expect(l.forecast!.x).toBeCloseTo(spent.x + spent.width, 0);
    expect(l.forecast!.overWidth).toBeGreaterThan(0);
    expect(l.forecast!.endX).toBe(400);
    expect(layoutBudgetBars({ plannedMinor: 100n, spentMinor: 40n, earnedMinor: 30n, width: 300, thickness: 16 }).forecast).toBeNull();
  });
});
