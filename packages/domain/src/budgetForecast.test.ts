import { describe, expect, it } from 'vitest';
import { budgetFigures } from './budget';
import { budgetForecast, type BudgetTotals } from './budgetForecast';
import { seedProject } from './test/seedProject';

const SAR = (major: string) => BigInt(major.replace(/[,.]/g, ''));

function totals(over: Partial<BudgetTotals>): BudgetTotals {
  return { lines: 1, plannedMinor: SAR('100,000.00'), spentMinor: 0n, earnedMinor: 0n, costs: 1, costsTo: '2027-02-28', digits: 2, ...over };
}

describe('the forecast to completion', () => {
  it('scales the budget not yet earned by what each riyal of work has cost so far', () => {
    // The cost fixture of section 18.2: SAR 30,000.00 spent for work worth SAR 20,000.00.
    const f = budgetForecast(totals({ spentMinor: SAR('30,000.00'), earnedMinor: SAR('20,000.00') }));
    expect(f).toMatchObject({ case: 'forecast', rateMinor: 150n, atRateMinor: SAR('150,000.00'), overMinor: SAR('50,000.00'), forecastOver: true, spentOver: false });
    expect(f.asBudgetedMinor).toBe(SAR('110,000.00'));
    expect(f.asBudgetedOverMinor).toBe(SAR('10,000.00'));
  });

  it('never assumes the rest will cost less than budgeted', () => {
    // The fixture's correction: SAR 20,000.00 spent for work worth SAR 20,000.00 brings the forecast to the budget, not above it.
    const corrected = budgetForecast(totals({ spentMinor: SAR('20,000.00'), earnedMinor: SAR('20,000.00') }));
    expect(corrected).toMatchObject({ atRateMinor: SAR('100,000.00'), overMinor: 0n, forecastOver: false, rateMinor: 100n });
    const cheap = budgetForecast(totals({ spentMinor: SAR('10,000.00'), earnedMinor: SAR('20,000.00') }));
    expect(cheap.atRateMinor).toBe(cheap.asBudgetedMinor);
    expect(cheap.atRateMinor).toBe(SAR('90,000.00'));
  });

  it('gives no forecast at the rate so far until work done reaches 5% of the budget', () => {
    expect(budgetForecast(totals({ spentMinor: SAR('9,000.00'), earnedMinor: SAR('4,999.99') }))).toMatchObject({ case: 'too_early', atRateMinor: null, overMinor: null, forecastOver: false, asBudgetedMinor: SAR('104,000.01') });
    expect(budgetForecast(totals({ spentMinor: SAR('9,000.00'), earnedMinor: SAR('5,000.00') })).case).toBe('forecast');
    expect(budgetForecast(totals({ spentMinor: SAR('9,000.00'), earnedMinor: 0n })).rateMinor).toBeNull();
  });

  it('says what is missing with no line or no cost', () => {
    expect(budgetForecast(totals({ lines: 0, plannedMinor: 0n, costs: 0, costsTo: null }))).toMatchObject({ case: 'no_lines', spentShare: null, spentOver: false });
    expect(budgetForecast(totals({ costs: 0, costsTo: null, earnedMinor: SAR('20,000.00') }))).toMatchObject({ case: 'no_costs', earnedShare: 0.2, atRateMinor: null });
  });

  it('marks costs entered beyond the whole budget', () => {
    expect(budgetForecast(totals({ spentMinor: SAR('100,000.01'), earnedMinor: SAR('60,000.00') })).spentOver).toBe(true);
    expect(budgetForecast(totals({ spentMinor: SAR('100,000.00'), earnedMinor: SAR('60,000.00') })).spentOver).toBe(false);
  });

  it('keeps every halala: amounts in other currencies round to their own smallest unit', () => {
    // Three minor digits: 1.000 of work has cost 1.333.
    const f = budgetForecast(totals({ digits: 3, plannedMinor: 3_000_000n, spentMinor: 400_000n, earnedMinor: 300_000n }));
    expect(f.rateMinor).toBe(1333n);
    expect(f.atRateMinor).toBe(400_000n + 3_600_000n);
  });
});

describe('the seeded patient portal on 10 March 2027 (section 7.5)', () => {
  it('has spent SAR 406,500.00 for work worth SAR 374,400.00, and the forecast at the rate so far is SAR 3,908,653.85', async () => {
    const seed = await seedProject();
    const f = budgetForecast({ ...seed.budget, digits: 2 });
    expect(f).toMatchObject({
      case: 'forecast',
      plannedMinor: SAR('3,600,000.00'),
      spentMinor: SAR('406,500.00'),
      earnedMinor: SAR('374,400.00'),
      asBudgetedMinor: SAR('3,632,100.00'),
      asBudgetedOverMinor: SAR('32,100.00'),
      atRateMinor: SAR('3,908,653.85'),
      overMinor: SAR('308,653.85'),
      rateMinor: 109n,
      costsTo: '2027-02-28',
      forecastOver: true,
      spentOver: false,
    });
    expect(f.spentShare!.toFixed(3)).toBe('0.113');
    expect(f.earnedShare!.toFixed(3)).toBe('0.104');
  });

  it('works Start-up at 100% and Design at 53% into the work done', async () => {
    const seed = await seedProject();
    const figures = budgetFigures(
      seed.lines.map((l) => ({ id: l.id, plannedMinor: l.plannedMinor, taskId: l.taskId, spentMinor: l.spentMinor })),
      seed.plan.tasks.map((t) => ({ id: t.id, parentId: t.parentId, duration: t.duration, percentComplete: t.percentComplete })),
    );
    const byName = new Map(seed.lines.map((l) => [l.name, figures.lines.find((f) => f.lineId === l.id)!]));
    expect(byName.get('Start-up')).toMatchObject({ percent: 100, earnedMinor: SAR('120,000.00') });
    expect(byName.get('Design')).toMatchObject({ percent: 53, earnedMinor: SAR('254,400.00') });
  });

  it('becomes SAR 4,524,038.46 once journey R5 imports SAR 64,000.00 on Build and integrate', async () => {
    const seed = await seedProject();
    const f = budgetForecast({ ...seed.budget, spentMinor: seed.budget.spentMinor + SAR('64,000.00'), costs: seed.budget.costs + 1, digits: 2 });
    expect(f.spentMinor).toBe(SAR('470,500.00'));
    expect(f.atRateMinor).toBe(SAR('4,524,038.46'));
  });
});
