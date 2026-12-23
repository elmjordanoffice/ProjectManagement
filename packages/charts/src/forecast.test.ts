import { describe, expect, it } from 'vitest';
import { layoutBudgetChart } from './budget';
import { layoutFinishForecast, layoutTrend } from './forecast';
import { CHECK_MARK, layoutHealthRings } from './health';

describe('the finish forecast', () => {
  const demo = { today: '2027-03-10', earliest: '2027-09-26', likely: '2027-12-08', latest: '2027-12-08', contract: '2027-08-31', width: 600 };

  it('places today, the contract date, the band and the likely dot in date order, and reads red past the contract date', () => {
    const l = layoutFinishForecast(demo);
    expect(l.today.x).toBeLessThan(l.contract!.x);
    expect(l.contract!.x).toBeLessThan(l.earliest.x);
    expect(l.earliest.x).toBeLessThan(l.likely!.x);
    expect(l.band!.x).toBe(l.earliest.x);
    expect(l.band!.width).toBeCloseTo(l.likely!.x - l.earliest.x, 1);
    expect(l.state).toBe('after');
    expect(l.past).toMatchObject({ red: true, x: l.earliest.x });
    expect(l.ticks.length).toBeGreaterThan(2);
    expect(Math.min(l.today.x, l.likely!.x)).toBeGreaterThan(0);
    expect(Math.max(l.today.x, l.likely!.x)).toBeLessThan(600);
  });

  it('runs right to left in Arabic, the same marks mirrored', () => {
    const ltr = layoutFinishForecast(demo);
    const rtl = layoutFinishForecast({ ...demo, dir: 'rtl' });
    expect(rtl.today.x).toBeCloseTo(600 - ltr.today.x, 0);
    expect(rtl.likely!.x).toBeCloseTo(600 - ltr.likely!.x, 0);
    expect(rtl.today.x).toBeGreaterThan(rtl.likely!.x);
  });

  it('is amber only where the band passes the contract date and the likely date does not, and draws no band and no dot without a likely date', () => {
    const amber = layoutFinishForecast({ ...demo, earliest: '2027-08-01', likely: '2027-08-20', latest: '2027-09-10' });
    expect(amber.past?.red).toBe(false);
    expect(amber.state).toBe('before');
    const early = layoutFinishForecast({ ...demo, likely: null, latest: null, earliest: '2027-07-01' });
    expect(early.likely).toBeNull();
    expect(early.past).toBeNull();
    expect(early.band).toBeNull();
  });

  it('with the chances, names the band\'s far end at the slowest stretch\'s date, and names the year at each January and at both ends of an axis past a year (docs/foresight.md section 5.2)', () => {
    const widths = { likely: 90, earliest: 90, slowest: 110 };
    const monthWidth = (_day: number, year: boolean) => (year ? 52 : 26);
    const chances = layoutFinishForecast({ today: '2027-03-28', earliest: '2027-09-30', likely: '2027-12-06', latest: '2029-02-08', contract: '2027-08-31', width: 1000, labelWidths: widths, monthWidth });
    expect(chances.slowest).not.toBeNull();
    expect(chances.slowest!.x).toBe(chances.band!.x + chances.band!.width);
    expect(chances.slowest!.label).not.toBeNull();
    const month = (day: number) => new Date(day * 86_400_000).getUTCMonth();
    const named = chances.ticks.filter((t) => t.label);
    // Every January is a gridline, and each one names its year, as the first and the last name do.
    expect(chances.ticks.filter((t) => month(t.day) === 0).length).toBe(2);
    expect(chances.ticks.filter((t) => month(t.day) === 0).every((t) => t.year)).toBe(true);
    expect(named[0]!.year).toBe(true);
    expect(named.at(-1)!.year).toBe(true);
    expect(named.slice(1, -1).filter((t) => t.year).every((t) => month(t.day) === 0)).toBe(true);
    // On a phone's width the axis keeps a gridline each January and July, the names between without their years.
    const phone = layoutFinishForecast({ today: '2027-03-28', earliest: '2027-09-30', likely: '2027-12-06', latest: '2029-02-08', contract: '2027-08-31', width: 318, labelWidths: widths, monthWidth: (_day: number, year: boolean) => (year ? 56 : 26) });
    expect(phone.ticks.map((t) => month(t.day))).toEqual([6, 0, 6, 0]);
    expect(phone.ticks.filter((t) => t.label).length).toBeGreaterThanOrEqual(3);
    // Within one year no name carries a year, and the band's end is not named when it is the likely date.
    const within = layoutFinishForecast({ ...demo, labelWidths: widths, monthWidth });
    expect(within.ticks.some((t) => t.year)).toBe(false);
    expect(within.slowest).toBeNull();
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
    expect(layoutHealthRings({ checks: sevenChecks, width: 318, drawing: 'phone', labelHeights: sevenChecks.map(() => 40) })).toMatchObject({ columns: 4, rows: 2, size: 64 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 248, drawing: 'phone', labelHeights: sevenChecks.map(() => 40) })).toMatchObject({ columns: 3, rows: 3 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 628, drawing: 'tablet', labelHeights: sevenChecks.map(() => 40) })).toMatchObject({ columns: 7, rows: 1, size: 72 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 1016, drawing: 'desktop', labelHeights: sevenChecks.map(() => 40) })).toMatchObject({ columns: 7, rows: 1, size: 96 });
    expect(layoutHealthRings({ checks: sevenChecks, width: 200, drawing: 'tablet', labelHeights: sevenChecks.map(() => 40) }).size).toBe(44);
  });

  it('draw one segment per check, in the reading direction, the check with no data dashed', () => {
    const l = layoutHealthRings({ checks: sevenChecks, width: 1016, drawing: 'desktop', labelHeights: sevenChecks.map(() => 40), dir: 'rtl' });
    expect(l.rings.map((r) => r.ring.segments.length)).toEqual(sevenChecks);
    expect(l.rings[0]!.x).toBeGreaterThan(l.rings[1]!.x);
    expect(CHECK_MARK.no_data).toEqual({ role: 'inkMuted', dashed: true });
    expect(CHECK_MARK.late.role).toBe('red');
  });

  it('keep a gap between neighbouring rings’ words, widen a name no column holds, and size each row by its own tallest words', () => {
    const l = layoutHealthRings({ checks: sevenChecks, width: 318, drawing: 'phone', labelHeights: [36, 36, 52, 36, 84, 52, 36], labelWidths: [0, 0, 0, 0, 90, 0, 0] });
    const [first, second] = [l.rings[0]!, l.rings[1]!];
    expect(second.label.x - (first.label.x + first.label.width)).toBeGreaterThanOrEqual(12);
    expect(l.rings[4]!.label.width).toBe(90);
    expect(l.rings[4]!.label.x + l.rings[4]!.label.width / 2).toBeCloseTo(l.rings[4]!.x + l.rings[4]!.width / 2, 0);
    expect(l.rowHeights).toEqual([64 + 8 + 52, 64 + 8 + 84]);
    expect(l.rings[4]!.y).toBe(64 + 8 + 52 + 12);
  });
});

describe('budget against work done, with the forecast to completion', () => {
  const demo = { plannedMinor: 360_000_000n, spentMinor: 40_650_000n, earnedMinor: 37_440_000n, forecastMinor: 390_865_385n, line: 16, widths: { spent: 150, earned: 190, budget: 150, forecast: 160, over: 190 } };

  it('continues spending, dashed, to the forecast, the part past the budget red', () => {
    const l = layoutBudgetChart({ ...demo, width: 628, drawing: 'tablet' }).bars;
    expect(l.forecast).not.toBeNull();
    const spent = l.bars[0]!;
    expect(l.forecast!.x).toBeCloseTo(spent.x + spent.width, 0);
    expect(l.forecast!.overWidth).toBeGreaterThan(0);
    expect(l.forecast!.endX).toBe(628);
    expect(layoutBudgetChart({ ...demo, forecastMinor: null, widths: { ...demo.widths, forecast: null, over: null }, width: 628, drawing: 'tablet' }).bars.forecast).toBeNull();
  });

  const label = (l: ReturnType<typeof layoutBudgetChart>, key: string) => l.labels.find((x) => x.key === key)!;
  const centre = (box: { x: number; width: number }) => box.x + box.width / 2;

  it('labels each value at its own mark from the tablet up: spending at its bar’s end, the budget at its line, the forecast at its end with "Over budget by" under it', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const l = layoutBudgetChart({ ...demo, width: 628, drawing: 'tablet', dir });
      const spent = l.bars.bars[0]!;
      const spentEnd = dir === 'rtl' ? spent.x : spent.x + spent.width;
      expect(Math.abs(centre(label(l, 'spent')) - spentEnd)).toBeLessThanOrEqual(label(l, 'spent').width / 2);
      expect(label(l, 'budget').x).toBeLessThanOrEqual(l.budgetLine.x);
      expect(label(l, 'budget').x + label(l, 'budget').width).toBeGreaterThanOrEqual(l.budgetLine.x);
      const forecast = label(l, 'forecast');
      expect(forecast.lines).toEqual(['forecast', 'over']);
      expect(forecast.x <= l.bars.forecast!.endX && l.bars.forecast!.endX <= forecast.x + forecast.width).toBe(true);
      // The forecast ends at the visual's far edge, so its words are held to that edge, beside its end.
      expect(forecast.align).toBe(dir === 'rtl' ? 'left' : 'right');
      // Labels above the bars overlap nothing, and the work done's amount sits on its bar's row, past its end.
      const above = l.labels.filter((x) => x.key !== 'earned');
      for (const a of above) for (const b of above) if (a !== b && a.y === b.y) expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
      const earned = label(l, 'earned');
      const bar = l.bars.bars[1]!;
      expect(earned.y).toBeGreaterThan(l.rows[0]!.top);
      if (dir === 'ltr') expect(earned.x).toBeGreaterThanOrEqual(bar.x + bar.width);
      else expect(earned.x + earned.width).toBeLessThanOrEqual(bar.x);
    }
  });

  it('lists the labels beneath the bars on a phone', () => {
    const l = layoutBudgetChart({ ...demo, width: 318, drawing: 'phone' });
    expect(label(l, 'spent').y).toBeGreaterThan(l.rows[0]!.top);
    expect(label(l, 'budget').lines).toEqual(['budget', 'forecast', 'over']);
    expect(label(l, 'budget').y).toBeGreaterThan(l.rows[1]!.top);
  });
});
