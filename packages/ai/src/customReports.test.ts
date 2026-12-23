import { describe, expect, it } from 'vitest';
import { DIMENSIONS, MEASURES, type Dimension, type Measure } from '@almodeer/domain';
import { checkReportQuery, namedPeriodWritten, renderReportQueryInput, type ReportQueryInput, type ReportQueryOutput } from './customReports';

const words = {
  measures: Object.fromEntries(MEASURES.map((m) => [m, { en: m, ar: m }])) as Record<Measure, { en: string; ar: string }>,
  dimensions: Object.fromEntries([...DIMENSIONS, 'party_kind'].map((d) => [d, { en: d, ar: d }])) as Record<Dimension | 'party_kind', { en: string; ar: string }>,
};
const input = (request: string, over: Partial<ReportQueryInput> = {}): ReportQueryInput => ({
  request,
  today: '2027-03-10',
  words,
  parties: [
    { id: 'ours', name: 'Sarab Systems', kind: 'ours' },
    { id: 'client-id', name: 'Qamar Health Cluster', kind: 'client' },
    { id: 'vendor-id', name: 'Bayan Hosting', kind: 'vendor' },
  ],
  phases: [{ id: 'phase-id', name: 'Design' }],
  budgetLines: [],
  baselineSaved: true,
  ...over,
});
const answer = (query: Partial<NonNullable<ReportQueryOutput['query']>> | null, refusals: ReportQueryOutput['refusals'] = []): ReportQueryOutput => ({
  query: query ? { measures: ['tasks'], dimensions: [], filters: [], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null, ...query } : null,
  refusals,
});

describe('what Deputy is given', () => {
  it('the catalogue with what each measure accepts, the parties by short number, and the question fenced as data', () => {
    const text = renderReportQueryInput(input('show delays by vendor this year'));
    expect(text).toContain('- tasks_late: "tasks_late" / «tasks_late». Dated by the baseline finish. Grouped or filtered by: week, month, quarter, party, party_kind, phase, state.');
    expect(text).toContain('- budget: "budget" / «budget». Dated by nothing, so no period and no time grouping. Grouped or filtered by: budget_line.');
    expect(text).toContain('P3: Bayan Hosting (vendor)');
    expect(text).toContain('H1: Design');
    expect(text).toMatch(/<<<QUESTION\nshow delays by vendor this year\nQUESTION>>>$/);
    expect(text).not.toMatch(/client-id|vendor-id|person/);
  });
});

describe('the checks on an answer', () => {
  it('turns references into ids and validates the description against the catalogue', () => {
    const checked = checkReportQuery(
      answer({ measures: ['tasks_late', 'working_days_late'], dimensions: ['party'], filters: [{ name: 'party', values: ['P3'] }, { name: 'party_kind', values: ['vendor'] }] }),
      input('show delays by vendor this year'),
    );
    expect(checked).toMatchObject({ ok: true, value: { answer: 'query', kept: 1, dropped: 0, query: { filters: [{ name: 'party', values: ['vendor-id'] }, { name: 'party_kind', values: ['vendor'] }] } } });
  });

  it('refuses in code’s terms what the catalogue does not accept: open risks by party, lateness with no baseline', () => {
    expect(checkReportQuery(answer({ measures: ['risks_open'], dimensions: ['party'] }), input('Open risks by party'))).toMatchObject({
      ok: true,
      value: { answer: 'refused', refusals: [{ kind: 'pair', measure: 'risks_open', by: 'party' }] },
    });
    expect(checkReportQuery(answer({ measures: ['tasks_late'] }), input('Late tasks', { baselineSaved: false }))).toMatchObject({ value: { answer: 'refused', refusals: [{ kind: 'no_baseline' }] } });
  });

  it('keeps a refusal only when its words are in the question, and names what Almodeer does not hold', () => {
    const overtime = checkReportQuery(
      answer(null, [
        { kind: 'person', thing: null, words: 'each person' },
        { kind: 'not_held', thing: 'overtime', words: 'overtime' },
        { kind: 'free_text', thing: null, words: 'invoices from last year' },
        { kind: 'not_held', thing: null, words: 'Show' },
      ]),
      input('Show each person’s overtime'),
    );
    expect(overtime).toEqual({ ok: true, value: { answer: 'refused', draft: null, refusals: [{ kind: 'person' }, { kind: 'not_held', thing: 'overtime' }], kept: 2, dropped: 2 } });
    expect(checkReportQuery(answer(null, [{ kind: 'person', thing: null, words: 'each engineer' }]), input('Which tasks are late?'))).toEqual({ ok: false, code: 'empty', dropped: 2 });
  });

  it('counts a named month, quarter or year only when the question writes it; otherwise the period is unsaid', () => {
    const march = answer({ measures: ['documents_sent'], period: { kind: 'month', year: 2027, month: 3 } });
    expect(checkReportQuery(march, input('What did we tell Qamar in March 2027?'))).toMatchObject({ value: { answer: 'query', query: { period: { kind: 'month', year: 2027, month: 3 } } } });
    expect(checkReportQuery(march, input('ماذا أبلغنا قمر في مارس ٢٠٢٧؟'))).toMatchObject({ value: { answer: 'query' } });
    expect(checkReportQuery(march, input('What did we tell Qamar in April 2027?'))).toMatchObject({ value: { answer: 'refused', refusals: [{ kind: 'no_period' }] } });
    expect(checkReportQuery(march, input('What did we tell Qamar lately?'))).toMatchObject({ value: { answer: 'refused', refusals: [{ kind: 'no_period' }] } });
  });

  it('drops an answer that names a reference it was not given, or a value a filter cannot hold', () => {
    expect(checkReportQuery(answer({ filters: [{ name: 'party', values: ['P9'] }] }), input('Tasks for P9'))).toEqual({ ok: false, code: 'unknown_reference', dropped: 1 });
    expect(checkReportQuery(answer({ filters: [{ name: 'phase', values: ['P1'] }] }), input('Tasks in our phase'))).toEqual({ ok: false, code: 'unknown_reference', dropped: 1 });
    expect(checkReportQuery(answer({ filters: [{ name: 'party_kind', values: ['partner'] }] }), input('Tasks of partners'))).toEqual({ ok: false, code: 'invalid', dropped: 1 });
  });
});

describe('named periods', () => {
  it('reads months by name in English and Arabic, or by number, and quarters', () => {
    expect(namedPeriodWritten({ kind: 'month', year: 2027, month: 3 }, 'documents sent in mar 2027')).toBe(true);
    expect(namedPeriodWritten({ kind: 'month', year: 2027, month: 3 }, 'documents sent in 03/2027')).toBe(true);
    expect(namedPeriodWritten({ kind: 'month', year: 2027, month: 3 }, 'ما أُرسل في آذار 2027')).toBe(true);
    expect(namedPeriodWritten({ kind: 'month', year: 2027, month: 3 }, 'documents sent in 2027')).toBe(false);
    expect(namedPeriodWritten({ kind: 'quarter', year: 2027, quarter: 1 }, 'late tasks in Q1 2027')).toBe(true);
    expect(namedPeriodWritten({ kind: 'quarter', year: 2027, quarter: 1 }, 'المهام المتأخرة في الربع الأول من 2027')).toBe(true);
    expect(namedPeriodWritten({ kind: 'quarter', year: 2027, quarter: 2 }, 'late tasks in Q1 2027')).toBe(false);
    expect(namedPeriodWritten({ kind: 'year', year: 2027 }, 'late tasks in 2027')).toBe(true);
    expect(namedPeriodWritten({ kind: 'relative', which: 'this', unit: 'year' }, 'Open risks by attention')).toBe(true);
  });
});
