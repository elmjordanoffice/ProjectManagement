import { describe, expect, it } from 'vitest';
import {
  benefitState,
  currentValues,
  duePeriods,
  dueSince,
  firstPeriodEnd,
  importColumns,
  importNumber,
  importPeriod,
  isPeriodEnd,
  measureBegun,
  measureOf,
  monthEnd,
  periodEnded,
  quarterEnd,
  readImportRows,
  readValues,
  stateCounts,
  valueRefusal,
  verdictsOffered,
  type BenefitFacts,
  type BenefitValue,
  stillToGo,
} from './benefits';
import { parseFields } from './registers';

let n = 0;
const value = (kind: 'starting' | 'value', forDate: string, v: string, extra: Partial<BenefitValue> = {}): BenefitValue => ({
  id: `v${++n}`,
  kind,
  for: forDate,
  value: v,
  source: 'typed',
  importId: null,
  replacesId: null,
  withdrawn: false,
  ...extra,
});

/** QLR's three benefits as the fixture leaves them on 10 March 2027 (docs/closure-and-portfolio.md section 12.2). Go-live was done on 3 November 2026. */
const GO_LIVE = '2026-11-03';
const B1: BenefitFacts = {
  measure: { unit: 'calls a month', better: 'down', decimals: 0, targetValue: 1500, measureFrom: { milestone: '01a2309e-0000-7000-8000-000000000001' }, every: 'month', valuesFrom: "Qamar's monthly call centre report" },
  targetDate: '2027-04-30',
  startedOn: GO_LIVE,
  values: [value('starting', '2026-09-30', '4200'), value('value', '2026-11-30', '3900'), value('value', '2026-12-31', '3100'), value('value', '2027-01-31', '2600'), value('value', '2027-02-28', '2350', { source: 'import', importId: 'i1' })],
  verdict: null,
};
const B2: BenefitFacts = {
  measure: { unit: 'days', better: 'down', decimals: 1, targetValue: 2, measureFrom: { milestone: '01a2309e-0000-7000-8000-000000000001' }, every: 'month', valuesFrom: "the lab system's monthly report" },
  targetDate: '2027-01-31',
  startedOn: GO_LIVE,
  values: [value('starting', '2026-09-30', '4.0'), value('value', '2026-11-30', '2.5'), value('value', '2026-12-31', '2.0'), value('value', '2027-01-31', '1.8')],
  verdict: { verdict: 'realised', on: '2027-02-08', reason: 'Met its target in December and held in January.' },
};
const B3: BenefitFacts = {
  measure: { unit: 'results printed a month', better: 'down', decimals: 0, targetValue: 2000, measureFrom: { date: '2027-02-01' }, every: 'month', valuesFrom: "the clinics' print counts" },
  targetDate: '2027-06-30',
  startedOn: '2027-02-01',
  values: [value('starting', '2027-01-31', '9000'), value('value', '2027-02-28', '7400', { source: 'import', importId: 'i1' })],
  verdict: null,
};
const TODAY = '2027-03-10';

describe('how far a value is from its target', () => {
  it('counts without a trace of binary fractions, and is nothing once the target is met or unknown', () => {
    expect(stillToGo('2350', { better: 'down', targetValue: 1500 })).toBe(850);
    expect(stillToGo('2.3', { better: 'down', targetValue: 2 })).toBe(0.3);
    expect(stillToGo('40', { better: 'up', targetValue: 52.5 })).toBe(12.5);
    expect(stillToGo('1.8', { better: 'down', targetValue: 2 })).toBeNull();
    expect(stillToGo('1.8', { targetValue: 2 })).toBeNull();
    expect(stillToGo('1.8', { better: 'up' })).toBeNull();
  });
});

describe('periods', () => {
  it('ends a month on its last day and a quarter on its last month’s', () => {
    expect([monthEnd('2027-02-10'), monthEnd('2028-02-01'), quarterEnd('2027-02-10'), quarterEnd('2026-11-30')]).toEqual(['2027-02-28', '2028-02-29', '2027-03-31', '2026-12-31']);
    expect([isPeriodEnd('month', '2027-02-28'), isPeriodEnd('month', '2027-02-27'), isPeriodEnd('quarter', '2027-02-28'), isPeriodEnd('recorded', '2027-02-27')]).toEqual([true, false, false, true]);
  });

  it('lets a value be recorded only for a period that has ended', () => {
    expect([periodEnded('month', '2027-02-28', TODAY), periodEnded('month', '2027-03-31', TODAY), periodEnded('month', '2027-03-31', '2027-03-31'), periodEnded('recorded', TODAY, TODAY)]).toEqual([true, false, false, true]);
  });

  it('measures from the period measuring starts in, and from a milestone only once it is done', () => {
    expect(firstPeriodEnd('month', GO_LIVE)).toBe('2026-11-30');
    expect(firstPeriodEnd('month', '2027-02-01')).toBe('2027-02-28');
  });
});

describe('what the values show (section 5.4)', () => {
  it('B1 is short of its target with four values since go-live', () => {
    const r = readValues(B1, TODAY);
    expect(r.key).toBe('short');
    if (r.key !== 'short') return;
    expect([r.baseline?.value, r.latest.value, r.latest.for, r.target, r.targetDate]).toEqual(['4200', '2350', '2027-02-28', 1500, '2027-04-30']);
  });

  it('B2 met its target on 31 December 2026, at 2.0 against 2.0, and is realised by its verdict', () => {
    expect(readValues(B2, TODAY)).toEqual({ key: 'met', on: '2026-12-31', value: '2.0', target: 2 });
    expect(benefitState(B2, TODAY).key).toBe('realised');
  });

  it('B3 is too early to say with one value since measuring started on 1 February 2027', () => {
    expect(readValues(B3, TODAY)).toEqual({ key: 'too_early', count: 1, startedOn: '2027-02-01' });
  });

  it('is met by which way is better: higher is better reads the other way', () => {
    const up: BenefitFacts = { ...B1, measure: { ...B1.measure, better: 'up', targetValue: 60 }, values: [value('value', '2026-11-30', '40'), value('value', '2026-12-31', '61')] };
    expect(readValues(up, TODAY)).toMatchObject({ key: 'met', on: '2026-12-31' });
    expect(readValues({ ...up, values: [value('value', '2026-11-30', '61'), value('value', '2026-12-31', '40'), value('value', '2027-01-31', '62')] }, TODAY)).toMatchObject({ key: 'met', on: '2027-01-31' });
  });

  it('says not measured yet before measuring starts, and no value yet with the first period due', () => {
    expect(readValues({ ...B1, startedOn: null }, TODAY)).toEqual({ key: 'not_started' });
    expect(readValues({ ...B1, values: [] }, TODAY)).toEqual({ key: 'no_value', startedOn: GO_LIVE, firstFor: '2026-11-30' });
  });

  it('says missed once the target date has passed and its own month is recorded short of the target, whatever the count', () => {
    const april = [...B1.values, value('value', '2027-04-30', '1700')];
    expect(readValues({ ...B1, values: april }, '2027-05-02')).toMatchObject({ key: 'missed', targetDate: '2027-04-30', latest: { value: '1700' } });
    // One value is enough where it is that month's, or a later one.
    expect(readValues({ ...B3, targetDate: '2027-02-10' }, TODAY)).toMatchObject({ key: 'missed' });
    expect(readValues({ ...B3, targetDate: '2027-01-31' }, TODAY)).toMatchObject({ key: 'missed' });
  });

  it('waits for the value of its target’s own month once that date has passed: an earlier month’s value gives no verdict', () => {
    // On its day the target still stands before it; the day after, February's value says nothing about April.
    expect(readValues(B1, '2027-04-30').key).toBe('short');
    expect(readValues(B1, '2027-05-01')).toMatchObject({ key: 'awaited', latest: { value: '2350', for: '2027-02-28' }, target: 1500, targetDate: '2027-04-30', awaits: '2027-04-30' });
    expect(duePeriods(B1, '2027-05-01')).toEqual(['2027-03-31', '2027-04-30']);
    // Whatever the count, and by the month or the quarter that holds the date.
    expect(readValues({ ...B3, targetDate: '2027-03-01' }, TODAY)).toMatchObject({ key: 'awaited', awaits: '2027-03-31' });
    expect(readValues({ ...B1, measure: { ...B1.measure, every: 'quarter' }, values: [value('value', '2026-12-31', '2900')], targetDate: '2027-04-30' }, '2027-07-02')).toMatchObject({ key: 'awaited', awaits: '2027-06-30' });
    // Where values are recorded as they come, one from that day or after it tells.
    const recorded: BenefitFacts = { ...B1, measure: { ...B1.measure, every: 'recorded' }, targetDate: '2027-02-15', values: [value('value', '2027-01-20', '2400')] };
    expect(readValues(recorded, TODAY)).toMatchObject({ key: 'awaited', awaits: '2027-02-15' });
    expect(readValues({ ...recorded, values: [...recorded.values, value('value', '2027-02-20', '2350')] }, TODAY)).toMatchObject({ key: 'missed' });
    // Reached before its date, it is reached; with no value at all it has no value yet.
    expect(readValues({ ...B1, values: [value('value', '2027-02-28', '1400')] }, '2027-05-01').key).toBe('met');
    expect(readValues({ ...B1, values: [] }, '2027-05-01').key).toBe('no_value');
  });

  it('counts a correction in place of the value it corrects, and the corrected value again once the correction is withdrawn', () => {
    const first = value('value', '2026-11-30', '3900');
    const fix = value('value', '2026-11-30', '3800', { replacesId: first.id });
    expect(currentValues([first, fix]).map((v) => v.value)).toEqual(['3800']);
    expect(currentValues([first, { ...fix, withdrawn: true }]).map((v) => v.value)).toEqual(['3900']);
  });

  it('counts the page’s states in its order: 1 realised, 1 short of its target, 1 too early to say', () => {
    expect(stateCounts([B1, B2, B3].map((b) => benefitState(b, TODAY).key))).toEqual([
      { key: 'realised', count: 1 },
      { key: 'short', count: 1 },
      { key: 'too_early', count: 1 },
    ]);
  });

  it('offers "Mark as realised" only once met, and "Measure again" after a verdict', () => {
    expect(verdictsOffered(B1, TODAY)).toEqual(['not_realised', 'stopped']);
    expect(verdictsOffered({ ...B2, verdict: null }, TODAY)).toEqual(['realised', 'not_realised', 'stopped']);
    expect(verdictsOffered(B2, TODAY)).toEqual(['measuring']);
  });
});

describe('values due (section 5.7)', () => {
  it('asks for nothing on 10 March 2027, and for March’s value of B1 and B3 on 2 April, due since 1 April', () => {
    expect([duePeriods(B1, TODAY), duePeriods(B2, TODAY), duePeriods(B3, TODAY)]).toEqual([[], [], []]);
    expect([duePeriods(B1, '2027-04-02'), duePeriods(B2, '2027-04-02'), duePeriods(B3, '2027-04-02')]).toEqual([['2027-03-31'], [], ['2027-03-31']]);
    expect(dueSince('2027-03-31')).toBe('2027-04-01');
  });

  it('asks for nothing before measuring starts, when measured "when recorded", or after a verdict', () => {
    expect(duePeriods({ ...B1, startedOn: null }, '2027-04-02')).toEqual([]);
    expect(duePeriods({ ...B1, measure: { ...B1.measure, every: 'recorded' } }, '2027-04-02')).toEqual([]);
    expect(duePeriods({ ...B1, verdict: { verdict: 'stopped', on: TODAY, reason: 'No longer reported.' } }, '2027-04-02')).toEqual([]);
    expect(duePeriods({ ...B1, verdict: { verdict: 'measuring', on: TODAY, reason: null } }, '2027-04-02')).toEqual(['2027-03-31']);
  });
});

describe('recording a value (section 5.3)', () => {
  const v = (forDate: string, extra: Partial<{ kind: 'starting' | 'value'; value: string; correcting: boolean; reason: string | null }> = {}) => ({ kind: 'value' as const, for: forDate, value: '2000', correcting: false, reason: null, ...extra });
  it('refuses a month not yet ended, a day that ends no month, and a value before measuring starts', () => {
    expect(valueRefusal(B1, v('2027-03-31'), TODAY)).toBe('periodNotEnded');
    expect(valueRefusal(B1, v('2027-02-27'), TODAY)).toBe('notPeriodEnd');
    expect(valueRefusal(B1, v('2026-10-31'), TODAY)).toBe('beforeStart');
    expect(valueRefusal(B1, v('2026-10-31', { kind: 'starting', correcting: true, reason: 'Recounted.' }), TODAY)).toBeNull();
    expect(valueRefusal(B3, v('2027-02-28', { kind: 'starting', correcting: true, reason: 'Recounted.' }), TODAY)).toBe('startingAfterStart');
  });

  it('offers a period that holds a value only as a correction, with a reason', () => {
    expect(valueRefusal(B1, v('2026-11-30'), TODAY)).toBe('periodHasValue');
    expect(valueRefusal(B1, v('2026-11-30', { correcting: true }), TODAY)).toBe('reasonRequired');
    expect(valueRefusal(B1, v('2026-11-30', { correcting: true, reason: 'The report was revised.' }), TODAY)).toBeNull();
  });

  it('holds a value to the benefit’s decimals and refuses one with no measure set', () => {
    expect(valueRefusal(B1, v('2027-02-28', { value: '2350.5', correcting: true, reason: 'x' }), TODAY)).toBe('tooPrecise');
    expect(valueRefusal(B2, v('2027-02-28', { value: '1.75' }), TODAY)).toBe('tooPrecise');
    expect(valueRefusal(B2, v('2027-02-28', { value: '1.70' }), TODAY)).toBeNull();
    expect(valueRefusal({ ...B1, measure: {} }, v('2027-02-28'), TODAY)).toBe('measureNotSet');
  });
});

describe('the import', () => {
  const benefits = [
    { id: 'b1', label: 'B1', title: 'Fewer calls to clinics asking for results.', facts: { ...B1, values: B1.values.filter((x) => x.importId === null) } },
    { id: 'b2', label: 'B2', title: 'Patients see their results sooner.', facts: B2 },
    { id: 'b3', label: 'B3', title: 'Clinic staff print fewer results.', facts: { ...B3, values: B3.values.filter((x) => x.importId === null) } },
  ];
  // qlr-benefit-values.xlsx, as apps/e2e/fixtures holds it.
  const sheet = [
    ['B1', '2027-02', 2350, "Qamar's call centre report for February 2027", null],
    ['B3', '2027-02', 7400, "The clinics' print counts for February 2027", null],
    ['B4', '2027-02', 12, null, null],
    ['B2', '2027-04', 1.7, null, null],
  ];
  const cols = importColumns(['Benefit', 'For', 'Value', 'From', 'Note'])!;

  it('reads 4 rows on 4 March 2027: 2 to keep, B4 no benefit of this project, April not ended', () => {
    const rows = readImportRows(sheet, cols, benefits, '2027-03-04');
    expect(rows.map((r) => [r.benefitText, r.outcome, r.for])).toEqual([
      ['B1', 'keep', '2027-02-28'],
      ['B3', 'keep', '2027-02-28'],
      ['B4', 'unknownBenefit', null],
      ['B2', 'notEnded', '2027-04-30'],
    ]);
  });

  it('reads the same value again as already recorded, and a different one as a correction', () => {
    const recorded = [{ ...benefits[0]!, facts: B1 }, benefits[1]!, { ...benefits[2]!, facts: B3 }];
    expect(readImportRows(sheet.slice(0, 2), cols, recorded, TODAY).map((r) => r.outcome)).toEqual(['same', 'same']);
    const changed = readImportRows([['B1', '2027-02', 2300, null, null]], cols, recorded, TODAY);
    expect(changed[0]).toMatchObject({ outcome: 'correct', replaces: { value: '2350' } });
  });

  it('names a benefit by its title, reads Arabic headings, a date for a month, grouping and Eastern Arabic digits, and refuses words for a number', () => {
    expect(importColumns(['المنفعة', 'عن', 'القيمة'])).toMatchObject({ benefit: 0, for: 1, value: 2, from: -1, note: -1 });
    expect(importColumns(['Name', 'Value'])).toBeNull();
    expect([importNumber('2,350'), importNumber('٢٣٥٠'), importNumber('about 2000'), importNumber(1.5)]).toEqual(['2350', '2350', null, '1.5']);
    expect([importPeriod({ date: '2027-02-01' }, 'month'), importPeriod('2027-Q1', 'quarter'), importPeriod('February', 'month')]).toEqual(['2027-02-28', '2027-03-31', null]);
    const rows = readImportRows([['clinic staff print fewer results.', '2027-02', 'many', null, null]], cols, benefits, TODAY);
    expect(rows[0]).toMatchObject({ benefitId: 'b3', outcome: 'notNumber' });
  });

  it('reads a numeric cell as its exact decimal, never in exponent form, and holds it to the limit and the benefit’s decimals (review finding 15)', () => {
    expect([importNumber(1e-7), importNumber(2.5e-3), importNumber(1e21), importNumber(-1.25e2), importNumber(0.1 + 0.2), importNumber(Number.NaN)]).toEqual([
      '0.0000001',
      '0.0025',
      '1000000000000000000000',
      '-125',
      '0.30000000000000004',
      null,
    ]);
    // B1 keeps no decimals; B2 keeps one.
    const rows = readImportRows(
      [
        ['B1', '2027-02', 1e-7, null, null],
        ['B1', '2027-02', 1234567890123, null, null],
        ['B1', '2027-02', '1234567890123', null, null],
        ['B2', '2027-02', 1.25, null, null],
        ['B1', '2027-02', 2350, null, null],
      ],
      cols,
      benefits,
      TODAY,
    );
    expect(rows.map((r) => [r.value, r.outcome])).toEqual([
      ['0.0000001', 'tooPrecise'],
      ['1234567890123', 'tooLarge'],
      ['1234567890123', 'tooLarge'],
      ['1.25', 'tooPrecise'],
      ['2350', 'keep'],
    ]);
  });
});

describe('the benefit’s fields', () => {
  it('keep how it is measured, each field optional until set, and refuse a field out of its shape', () => {
    const base = { measure: 'Calls a month.', startingValue: null, target: null, targetDate: null };
    expect(parseFields('benefit', base)).toEqual(base);
    const set = { ...base, unit: 'calls a month', better: 'down', decimals: 0, targetValue: 1500, measureFrom: { date: '2027-02-01' }, every: 'month', valuesFrom: 'The report', measureSet: { unit: { on: '2026-10-20', by: '01a2309e-4340-703a-8742-2f677efec9a0' } } };
    expect(parseFields('benefit', set)).toEqual(set);
    expect(() => parseFields('benefit', { ...base, decimals: 3 })).toThrow();
    expect(() => parseFields('benefit', { ...base, targetValue: 1.234 })).toThrow();
    expect(() => parseFields('benefit', { ...base, every: 'week' })).toThrow();
    expect(measureOf({ ...set, unit: '' })).not.toHaveProperty('unit');
  });

  it('are begun once anything of how it is measured is set, until how often is', () => {
    expect([{}, { unit: 'calls' }, { decimals: 0 as const }, { unit: 'calls', every: 'month' as const }, { every: 'month' as const }].map(measureBegun)).toEqual([false, true, true, false, false]);
  });
});
