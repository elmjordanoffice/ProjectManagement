import { describe, expect, it } from 'vitest';
import {
  budgetFigures,
  countedLeaves,
  currencyDigits,
  importAmount,
  importDate,
  mappingComplete,
  planCostImport,
  readCostRows,
  suggestCostMapping,
  type BudgetTask,
} from './budget';

const t = (id: string, parentId: string | null, duration: number, percentComplete = 0): BudgetTask => ({ id, parentId, duration, percentComplete });

/** The demo's outline in short (packages/db/seed/plan.ts): two phases done or half done, a build phase holding the hosting task. */
const TASKS: BudgetTask[] = [
  t('startup', null, 0),
  t('sponsor', 'startup', 5, 100),
  t('mobilise', 'startup', 5, 100),
  t('kickoff', 'startup', 0, 100),
  t('design', null, 0),
  t('workshops', 'design', 10, 100),
  t('sdd', 'design', 15, 60),
  t('ux', 'design', 15, 50),
  t('review', 'design', 10, 0),
  t('m2', 'design', 0, 0),
  t('build', null, 0),
  t('envs', 'build', 10, 0),
  t('his', 'build', 40, 0),
  t('hosting', 'build', 30, 0),
];

const line = (id: string, plannedMinor: bigint, taskId: string | null, spentMinor = 0n) => ({ id, plannedMinor, taskId, spentMinor });

describe('work done by the budget', () => {
  it('rolls each line up by duration, as the Schedule does: start-up done, design 53% done, so SAR 374,400.00 of work', () => {
    const figures = budgetFigures(
      [
        line('startup', 12_000_000n, 'startup', 11_850_000n),
        line('design', 48_000_000n, 'design', 28_800_000n),
        line('build', 135_000_000n, 'build'),
        line('hosting', 42_000_000n, 'hosting'),
      ],
      TASKS,
    );
    expect(figures.lines.map((l) => [l.lineId, l.percent, l.earnedMinor])).toEqual([
      ['startup', 100, 12_000_000n],
      ['design', 53, 25_440_000n],
      ['build', 0, 0n],
      ['hosting', 0, 0n],
    ]);
    expect(figures.spentMinor).toBe(40_650_000n);
    expect(figures.earnedMinor).toBe(37_440_000n);
    expect(figures.plannedMinor).toBe(237_000_000n);
    expect(figures.overLines).toEqual([]);
  });

  it('leaves a task another line counts out of its phase, so no work is counted twice', () => {
    const counted = countedLeaves([line('build', 1n, 'build'), line('hosting', 1n, 'hosting')], TASKS);
    expect(counted.get('build')!.map((x) => x.id)).toEqual(['envs', 'his']);
    expect(counted.get('hosting')!.map((x) => x.id)).toEqual(['hosting']);
    const done = budgetFigures([line('build', 10_000n, 'build'), line('hosting', 10_000n, 'hosting')], TASKS.map((x) => (x.id === 'hosting' ? { ...x, percentComplete: 100 } : x)));
    expect(done.lines.map((l) => l.earnedMinor)).toEqual([0n, 10_000n]);
  });

  it('a line that names no task counts every task no other line counts', () => {
    const counted = countedLeaves([line('design', 1n, 'design'), line('rest', 1n, null)], TASKS);
    expect(counted.get('rest')!.map((x) => x.id)).toEqual(['sponsor', 'mobilise', 'kickoff', 'envs', 'his', 'hosting']);
  });

  it('a line counting only milestones takes their plain average, and one counting nothing is worth nothing', () => {
    const f = budgetFigures([line('m', 1_000n, 'kickoff'), line('none', 1_000n, 'missing')], [t('kickoff', null, 0, 100)]);
    expect(f.lines.map((l) => l.earnedMinor)).toEqual([1_000n, 0n]);
  });

  it('rounds work done half up to the smallest unit, and names a line over its budget with how far over', () => {
    const f = budgetFigures([line('a', 1n, 'x', 3n)], [t('x', null, 2, 50)]);
    expect(f.lines[0]!.earnedMinor).toBe(1n);
    expect(f.lines[0]!.overMinor).toBe(2n);
    expect(f.overLines).toEqual(['a']);
  });

  it('knows the minor digits of a currency', () => {
    expect(currencyDigits('SAR')).toBe(2);
    expect(currencyDigits('KWD')).toBe(3);
    expect(currencyDigits('JPY')).toBe(0);
  });
});

describe('the finance import', () => {
  const HEADINGS = ['Date', 'Cost line', 'Description', 'Amount (SAR)'];
  const LINES = [
    { id: 'L-build', name: 'Build and integrate' },
    { id: 'L-host', name: 'Hosting (Bayan Hosting)' },
  ];

  it('suggests a mapping from English or Arabic headings, and needs a different column for each field', () => {
    expect(suggestCostMapping(HEADINGS)).toEqual({ date: 0, line: 1, description: 2, amount: 3 });
    expect(suggestCostMapping(['التاريخ', 'البند', 'الوصف', 'المبلغ', 'المرجع'])).toEqual({ date: 0, line: 1, description: 2, amount: 3, reference: 4 });
    expect(mappingComplete({ date: 0, line: 1, description: 2, amount: 3 }, 4)).toBe(true);
    expect(mappingComplete({ date: 0, line: 1, description: 1, amount: 3 }, 4)).toBe(false);
    expect(mappingComplete({ date: 0, line: 1, amount: 3 }, 4)).toBe(false);
  });

  it('reads the fixture: one row matches its line ignoring case and spacing, Travel matches none', () => {
    const rows = readCostRows(
      [
        [{ date: '2027-03-07' }, 'build  and Integrate', 'Developer tools and licences', 64000],
        [{ date: '2027-03-07' }, 'Travel', 'Site visit to Qamar', '3,200.00'],
        [null, '', '', null],
      ],
      { date: 0, line: 1, description: 2, amount: 3 },
      2,
      LINES,
      '2027-03-10',
    );
    expect(rows.map((r) => [r.index, r.lineId, r.amountMinor, r.problem])).toEqual([
      [0, 'L-build', 6_400_000n, null],
      [1, null, 320_000n, null],
    ]);
  });

  it('a row that matches no line must be given one or left out; the plan keeps the count of rows read', () => {
    const rows = readCostRows(
      [
        ['2027-03-07', 'Build and integrate', 'Developer tools and licences', 64000],
        ['2027-03-07', 'Travel', 'Site visit to Qamar', 3200],
        ['someday', 'Build and integrate', 'No date', 10],
        ['2027-03-11', 'Build and integrate', 'A day that hasn’t come', 10],
      ],
      { date: 0, line: 1, description: 2, amount: 3 },
      2,
      LINES,
      '2027-03-10',
    );
    const ids = new Set(LINES.map((l) => l.id));
    expect(planCostImport(rows, {}, ids).undecided).toEqual([1]);
    const left = planCostImport(rows, { 1: 'leave' }, ids);
    expect(left.undecided).toEqual([]);
    expect(left.rowsRead).toBe(4);
    expect(rows.map((r) => r.problem)).toEqual([null, null, 'date', 'future']);
    expect(left.keep.map((r) => [r.index, r.lineId, r.amountMinor])).toEqual([[0, 'L-build', 6_400_000n]]);
    const given = planCostImport(rows, { 1: { lineId: 'L-host' } }, ids);
    expect(given.keep.map((r) => r.lineId)).toEqual(['L-build', 'L-host']);
    expect(planCostImport(rows, { 1: { lineId: 'not-a-line' } }, ids).undecided).toEqual([1]);
  });

  it('reads dates and amounts finance writes, and refuses amounts that would have to be rounded', () => {
    expect(importDate('7 March 2027')).toBe('2027-03-07');
    expect(importDate('07/03/2027')).toBe('2027-03-07');
    expect(importDate('31/02/2027')).toBeNull();
    expect(importAmount('SAR 3,200.00', 2)).toBe(320_000n);
    expect(importAmount('(1,500)', 2)).toBe(-150_000n);
    expect(importAmount(-15.5, 2)).toBe(-1_550n);
    expect(importAmount(10.005, 2)).toBeNull();
    expect(importAmount(0, 2)).toBeNull();
    expect(importAmount('ten', 2)).toBeNull();
  });

  it('reads the amounts and dates of a sheet written in Arabic: Arabic-Indic digits, the Arabic separators and the riyal’s abbreviation', () => {
    expect(importAmount('٦٤٬٠٠٠٫٠٠', 2)).toBe(6_400_000n);
    expect(importAmount('٦٤٠٠٠', 2)).toBe(6_400_000n);
    expect(importAmount('3,200.00 ر.س', 2)).toBe(320_000n);
    expect(importAmount('ر.س ٣٬٢٠٠', 2)).toBe(320_000n);
    expect(importAmount('٣٬٢٠٠٫٠٠ ريال', 2)).toBe(320_000n);
    expect(importAmount('\u200f(٣٬٢٠٠٫٠٠)', 2)).toBe(-320_000n);
    expect(importAmount('S.R. 1,500.50', 2)).toBe(150_050n);
    expect(importAmount('٣٫٢٠٠٫٠٠', 2)).toBeNull();
    expect(importDate('٠٧/٠٣/٢٠٢٧')).toBe('2027-03-07');
    expect(importDate('\u200f٠٧/٠٣/٢٠٢٧')).toBe('2027-03-07');
    expect(importDate('٢٠٢٧-٠٣-٠٧')).toBe('2027-03-07');
    expect(importDate('٣١/٠٢/٢٠٢٧')).toBeNull();
  });
});
