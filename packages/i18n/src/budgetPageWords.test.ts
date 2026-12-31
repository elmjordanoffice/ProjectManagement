import { describe, expect, it } from 'vitest';
import { budgetAmounts, budgetHeadline, budgetSums, budgetCostsTo, budgetEnds, budgetExtra, budgetExtraFrom, budgetExtraTitle, budgetLinesTitle, budgetMonth, budgetSaid, budgetSpentLeft, budgetUnit } from './budgetPageWords';
import { withCurrency } from './moneyFormat';

const TODAY = '2027-03-10';
const MONEY = { currency: 'SAR', digits: 2 };
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '');
const DESIGN = { name: 'Design', plannedMinor: '48000000', spentMinor: '28800000', earnedMinor: '25440000', percent: 53 };
const START = { name: 'Start-up', plannedMinor: '12000000', spentMinor: '11850000', earnedMinor: '12000000', percent: 100 };

describe('the Budget page’s sentences', () => {
  it('lead with where the cost ends, and never with a forecast that is too early', () => {
    const at = { locale: 'en', today: TODAY } as const;
    const of = { plannedMinor: 360_000_000n, spentMinor: 40_650_000n, atRateMinor: 390_865_385n };
    const said = (values: Parameters<typeof budgetHeadline>[1]) => {
      const { lines, basis } = budgetHeadline(at, values, MONEY);
      return plain([lines.join(' '), basis?.words, basis?.against?.words, basis?.against?.late].filter((part) => part !== undefined).join(' | '));
    };
    expect(said({ case: 'forecast', ...of })).toBe('SAR 3.91 million | If costs carry on as they have so far | SAR 308,654 over the budget | true');
    expect(said({ case: 'forecast', ...of, atRateMinor: 359_850_000n })).toContain('SAR 1,500 inside the budget | false');
    expect(said({ case: 'forecast', ...of, atRateMinor: 360_000_000n })).toContain('on the budget | false');
    expect(said({ case: 'too_early', ...of, atRateMinor: null })).toBe('SAR 406,500 | Spent so far | Too early to forecast the final cost | false');
    expect(said({ case: 'no_costs', ...of, spentMinor: 0n, atRateMinor: null })).toBe('SAR 3.6 million | The budget | Nothing is spent yet | false');
    expect(said({ case: 'no_lines', plannedMinor: 0n, spentMinor: 0n, atRateMinor: null })).toBe('No budget yet');
  });

  it('give both sums in figures that can be worked out again', () => {
    const of = { plannedMinor: 360_000_000n, spentMinor: 40_650_000n, earnedMinor: 37_440_000n, asBudgetedMinor: 363_210_000n, atRateMinor: 390_865_385n };
    expect(budgetSums('en', of, 2)).toEqual({ pace: { parts: ['3,600,000 ×', '406,500 ÷', '374,400'], comes: '3,908,654' }, plan: { parts: ['3,600,000 +', '406,500 −', '374,400'], comes: '3,632,100' } });
    // The work has cost no more than it is worth: the rest is counted at its budget, and one sum says so.
    expect(budgetSums('ar', { ...of, spentMinor: 37_440_000n, asBudgetedMinor: 360_000_000n, atRateMinor: 360_000_000n }, 2).pace).toBeNull();
    // Halalas anywhere are halalas everywhere.
    expect(budgetSums('en', { ...of, spentMinor: 40_650_050n }, 2).pace).toEqual({ parts: ['3,600,000.00 ×', '406,500.50 ÷', '374,400.00'], comes: '3,908,653.85' });
  });

  it('say how far the costs go, with the year only where it isn’t this one', () => {
    expect(budgetCostsTo('en', '2027-02-28', TODAY)).toBe('Costs up to 28 February');
    expect(budgetCostsTo('ar', '2027-02-28', TODAY)).toBe('التكاليف حتى 28 فبراير');
    expect(budgetCostsTo('en', '2026-12-30', TODAY)).toBe('Costs up to 30 December 2026');
    expect(budgetCostsTo('en', null, TODAY)).toBe('No costs yet');
    expect(budgetMonth('en', '2027-02', TODAY)).toBe('February');
    expect(budgetMonth('en', '2026-12', TODAY)).toBe('December 2026');
    expect(budgetMonth('ar', '2027-01', TODAY)).toBe('يناير');
  });

  it('write a column of amounts alike: whole while all are, and else to the last digit', () => {
    expect(['12000000', '11850000'].map(budgetAmounts('en', 2, ['12000000', '11850000']))).toEqual(['120,000', '118,500']);
    expect(['12000000', '11850050'].map(budgetAmounts('en', 2, ['12000000', '11850050']))).toEqual(['120,000.00', '118,500.50']);
    expect(budgetAmounts('en', 0, ['1200'])('1200')).toBe('1,200');
    expect(budgetAmounts('en', 2, ['-150000'])('-150000')).toBe('-1,500');
    expect([withCurrency('en', '118,500', 'SAR'), withCurrency('ar', '118,500', 'SAR'), withCurrency('ar', '5', 'USD')].map(plain)).toEqual(['SAR 118,500', '118,500 ريال', '5 دولارات أمريكية']);
    expect(budgetUnit('en', 'SAR')).toBe('in riyals');
    expect([budgetUnit('ar', 'SAR'), budgetUnit('ar', 'AED'), budgetUnit('ar', 'CHF')]).toEqual(['بالريال', 'بالدرهم الإماراتي', 'بعملة CHF']);
    expect([budgetUnit('en', 'SAR'), budgetUnit('en', 'USD'), budgetUnit('en', 'CHF')]).toEqual(['in riyals', 'in US dollars', 'in CHF']);
  });

  it('count the lines in words up to nine', () => {
    expect([1, 7, 12].map((n) => budgetLinesTitle('en', n))).toEqual(['One line', 'Seven lines', '12 lines']);
    expect([1, 2, 7, 12].map((n) => budgetLinesTitle('ar', n))).toEqual(['بند واحد', 'بندان', 'سبعة بنود', '12 بندًا']);
  });

  it('say where the extra is, by its name while it is one line', () => {
    expect(plain(budgetExtraTitle('en', ['Design']))).toBe('The extra so far is all in Design');
    expect(plain(budgetExtraTitle('ar', ['Design']))).toBe('الزيادة حتى الآن كلها في Design');
    expect(budgetExtraTitle('en', ['a', 'b'])).toBe('The extra so far is in two lines');
    expect(['ab', 'abc'].map((names) => budgetExtraTitle('ar', [...names]))).toEqual(['الزيادة حتى الآن في بندين', 'الزيادة حتى الآن في ثلاثة بنود']);
    expect(budgetExtraTitle('en', [])).toBe('No line has cost more than its work is worth');
  });

  it('say what the others saved beside the one line that has cost more, since the page’s sums count both', () => {
    const under = (name: string) => ({ ...START, name });
    const from = (locale: 'en' | 'ar', ...lines: (typeof DESIGN)[]) => plain(budgetExtraFrom(locale, lines, MONEY));
    expect(from('en', START, DESIGN)).toBe('Design has cost SAR 33,600 more than its work is worth, and Start-up SAR 1,500 less.');
    expect(from('ar', START, DESIGN)).toBe('تكلفة بند Design أعلى من قيمة عمله بمبلغ 33,600 ريال، وتكلفة بند Start-up أدنى من قيمة عمله بمبلغ 1,500 ريال.');
    expect(from('en', START, DESIGN, under('Testing'))).toBe('Design has cost SAR 33,600 more than its work is worth, and the other lines SAR 3,000 less.');
    expect(from('ar', START, DESIGN, under('Testing'))).toContain('وتكلفة البنود الأخرى أدنى من قيمة عملها بمبلغ 3,000 ريال');
    expect(from('en', DESIGN)).toBe('Design has cost SAR 33,600 more than its work is worth.');
    expect(from('en', DESIGN, { ...DESIGN, name: 'Testing' })).toBe('The extra so far is in two lines');
  });

  it('put a line’s cost beside what its work is worth', () => {
    const design = budgetExtra('en', DESIGN, MONEY);
    expect([design.done, design.says, design.worth].map(plain)).toEqual(['53% done', 'SAR 33,600 more than the work is worth', 'Cost SAR 288,000, for work worth SAR 254,400']);
    expect(design.late).toBe(true);
    const start = budgetExtra('en', START, MONEY);
    expect([start.done, start.says].map(plain)).toEqual(['done', 'SAR 1,500 less than its budget']);
    expect(start.late).toBe(false);
    expect(plain(budgetExtra('ar', DESIGN, MONEY).says)).toBe('تزيد 33,600 ريال على قيمة العمل المنجز');
    expect(plain(budgetExtra('en', { ...DESIGN, spentMinor: '20000000' }, MONEY).says)).toBe('SAR 54,400 less than the work is worth');
    expect(budgetExtra('en', { ...DESIGN, spentMinor: '25440000' }, MONEY)).toMatchObject({ says: 'As much as the work is worth', late: false });
    expect(budgetExtra('en', { ...DESIGN, earnedMinor: '0', percent: 0 }, MONEY).done).toBe('not started');
  });

  it('say what is left of a line, or how far past its budget it is', () => {
    const write = budgetAmounts('en', 2, []);
    expect(budgetSpentLeft('en', START, write)).toBe('118,500 spent, 1,500 left');
    expect(budgetSpentLeft('en', { plannedMinor: '100', spentMinor: '0' }, write)).toBe('Nothing spent yet');
    expect(budgetSpentLeft('en', { plannedMinor: '10000000', spentMinor: '11000000' }, write)).toBe('110,000 spent, 10,000 over its budget');
  });

  it('never write two sums that differ alike, and give each forecast its basis', () => {
    const of = { plannedMinor: '360000000', planMinor: 360_010_000n, paceMinor: 390_865_385n };
    expect(plain(budgetEnds('en', of, MONEY).plan!)).toBe('SAR 3,600,100');
    expect(plain(budgetEnds('en', { ...of, planMinor: 363_210_000n }, MONEY).plan!)).toBe('SAR 3.63M');
    expect(plain(budgetSaid('en', { ...of, planMinor: 363_210_000n }, MONEY))).toBe('The budget, SAR 3,600,000, cut by its lines. SAR 3,632,100 if the rest is on budget. SAR 3,908,654 if costs carry on as they have so far.');
    expect(plain(budgetSaid('en', { ...of, planMinor: null, paceMinor: null }, MONEY))).toBe('The budget, SAR 3,600,000, cut by its lines.');
  });
});
