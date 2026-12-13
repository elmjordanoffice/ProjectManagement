import { describe, expect, it } from 'vitest';
import { validateQuery, type ReportQuery, type ReportQueryDraft } from './reportCatalogue';
import { DOCUMENT_KIND_VALUES, fixedValues, runReport, stateValues, timeKey, timeKeys, unknownValues, type ReportFact } from './reportRun';

const query = (over: Partial<ReportQueryDraft>): ReportQuery => {
  const v = validateQuery({ measures: ['tasks'], dimensions: [], filters: [], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null, ...over }, { baselineSaved: true });
  if (!v.ok) throw new Error(JSON.stringify(v.refusals));
  return v.query;
};
const task = (id: string, date: string | null, by: ReportFact['by'], value = 1): ReportFact => ({ value, date, by, item: { type: 'task', id, label: `Task ${id}` } });
const ctx = { today: '2027-03-10', weekStartsOn: 0 as const };

describe('the values a filter may hold', () => {
  it('fixes party kinds, attention, kinds of document and each measure’s states, and leaves the records’ own ids to the project', () => {
    expect(fixedValues('party_kind', ['tasks'])).toEqual(['ours', 'client', 'vendor']);
    expect(fixedValues('attention', ['risks_open'])).toEqual(['yes', 'no']);
    expect(DOCUMENT_KIND_VALUES).toEqual(['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure', 'payment_request', 'change_request']);
    expect(fixedValues('state', ['tasks', 'deliveries'])).toEqual(['not_started', 'in_progress', 'done', 'delivered', 'defects', 'accepted', 'deemed']);
    expect(stateValues('change_requests')).toContain('signed');
    expect(fixedValues('party', ['tasks'])).toBeNull();
    const records = { party: new Set(['ours']), phase: new Set<string>(), budget_line: new Set<string>(), sprint: new Set<string>(), release: new Set<string>(), epic: new Set<string>() };
    expect(unknownValues({ name: 'party_kind', values: ['vendor', 'partner'] }, ['tasks'], records)).toEqual(['partner']);
    expect(unknownValues({ name: 'party', values: ['ours', 'other'] }, ['tasks'], records)).toEqual(['other']);
  });
});

describe('weeks, months and quarters', () => {
  it('keys a day by the week starting on the project’s first working day, its month and its quarter', () => {
    expect(timeKey('week', '2027-03-10', 0)).toBe('2027-03-07');
    expect(timeKey('week', '2027-03-10', 1)).toBe('2027-03-08');
    expect(timeKey('month', '2027-03-10', 0)).toBe('2027-03');
    expect(timeKey('quarter', '2027-03-10', 0)).toBe('2027-Q1');
    expect(timeKeys('quarter', '2027-01-01', '2027-12-31', 0)).toEqual(['2027-Q1', '2027-Q2', '2027-Q3', '2027-Q4']);
    expect(timeKeys('month', '2027-01-01', '2027-03-31', 0)).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(timeKeys('week', '2027-03-01', '2027-03-14', 0)).toEqual(['2027-02-28', '2027-03-07', '2027-03-14']);
    expect(timeKeys('week', '2020-01-01', '2027-12-31', 0)).toBeNull();
  });
});

describe('putting the items together', () => {
  const facts = {
    tasks_late: [
      task('a', '2027-04-25', { party: ['vendor'], party_kind: ['vendor'] }),
      task('b', '2027-02-10', { party: ['ours'], party_kind: ['ours'] }),
      task('c', '2027-05-01', { party: ['ours', 'client'], party_kind: ['ours', 'client'] }),
      task('d', '2026-11-30', { party: ['ours'], party_kind: ['ours'] }),
    ],
    working_days_late: [
      task('a', '2027-04-25', { party: ['vendor'], party_kind: ['vendor'] }, 25),
      task('b', '2027-02-10', { party: ['ours'], party_kind: ['ours'] }, 3),
      task('c', '2027-05-01', { party: ['ours', 'client'], party_kind: ['ours', 'client'] }, 4),
      task('d', '2026-11-30', { party: ['ours'], party_kind: ['ours'] }, 9),
    ],
  };

  it('counts only the period and the filters, and an item in two groups once in the totals', () => {
    const vendors = runReport(query({ measures: ['tasks_late', 'working_days_late'], dimensions: ['party'], filters: [{ name: 'party_kind', values: ['vendor'] }] }), facts, ctx);
    expect(vendors.rows.map((r) => [r.keys, r.values])).toEqual([[['vendor'], [1, 25]]]);
    expect(vendors.chart).toBe('sorted_bars');
    const quarter = runReport(query({ measures: ['tasks_late'], dimensions: ['party'], filters: [{ name: 'party_kind', values: ['vendor'] }], period: { kind: 'relative', which: 'this', unit: 'quarter' } }), facts, ctx);
    expect([quarter.empty, quarter.rows, quarter.totals]).toEqual([true, [], [0]]);
    const all = runReport(query({ measures: ['tasks_late', 'working_days_late'], dimensions: ['party'] }), facts, { ...ctx, names: new Map([['ours', 'Sarab Systems'], ['client', 'Qamar Health Cluster'], ['vendor', 'Bayan Hosting']]) });
    expect(all.rows.map((r) => [r.keys[0], ...r.values])).toEqual([
      ['ours', 2, 7],
      // Equal values go by name: Bayan Hosting before Qamar Health Cluster.
      ['vendor', 1, 25],
      ['client', 1, 4],
    ]);
    expect(all.totals).toEqual([3, 32]);
    expect(all.totalItems[0]!.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('gives a time dimension every week, month or quarter of the period, quiet ones as nought, in order', () => {
    const months = runReport(query({ measures: ['tasks_late'], dimensions: ['month'], period: { kind: 'quarter', year: 2027, quarter: 2 } }), facts, ctx);
    expect(months.chart).toBe('time_bars');
    expect(months.rows.map((r) => [r.keys[0], r.values[0]])).toEqual([
      ['2027-04', 1],
      ['2027-05', 1],
      ['2027-06', 0],
    ]);
  });

  it('sorts by name or by value as asked, and draws a table for two dimensions', () => {
    const names = new Map([['ours', 'Sarab Systems'], ['client', 'Qamar Health Cluster'], ['vendor', 'Bayan Hosting']]);
    const byName = runReport(query({ measures: ['tasks_late'], dimensions: ['party'], sort: { by: 'name', direction: 'asc' } }), facts, { ...ctx, names });
    expect(byName.rows.map((r) => r.keys[0])).toEqual(['vendor', 'client', 'ours']);
    const fewest = runReport(query({ measures: ['working_days_late'], dimensions: ['party'], sort: { by: 'value', direction: 'asc' } }), facts, { ...ctx, names });
    expect(fewest.rows.map((r) => r.values[0])).toEqual([4, 7, 25]);
    const two = runReport(query({ measures: ['tasks_late'], dimensions: ['party', 'quarter'] }), facts, ctx);
    expect(two.chart).toBe('table');
    expect(two.rows.map((r) => r.keys)).toEqual([
      ['ours', '2027-Q1'],
      ['client', '2027-Q2'],
      ['ours', '2027-Q2'],
      ['vendor', '2027-Q2'],
    ]);
  });

  it('groups an item with no value for a dimension under none, and keeps a withheld measure out of every figure', () => {
    const result = runReport(query({ measures: ['tasks', 'amount_requested'], dimensions: [] }), { tasks: [task('x', '2027-03-01', {})], amount_requested: 'withheld' }, ctx);
    expect(result.measures.map((m) => m.withheld)).toEqual([false, true]);
    expect(result.totals).toEqual([1, null]);
    expect(result.rows).toEqual([{ keys: [], values: [1, null], items: [[{ type: 'task', id: 'x', label: 'Task x' }], []] }]);
    const byParty = runReport(query({ dimensions: ['party'] }), { tasks: [task('x', '2027-03-01', {})] }, ctx);
    expect(byParty.rows.map((r) => r.keys)).toEqual([['none']]);
    // A measure with no date ignores the period.
    const budget = runReport(query({ measures: ['budget'], period: null }), { budget: [{ value: 500, date: null, by: {}, item: { type: 'budget_line', id: 'l', label: 'Design' } }] }, ctx);
    expect(budget.totals).toEqual([500]);
  });
});
