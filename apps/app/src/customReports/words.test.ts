import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import type { SentDocumentKind } from '@almodeer/domain';
import { answerSentence, cellText, describeQuery, dimensionsFor, documentGroups, filtersFor, periodText, valueLabel, valueText, type RunResult } from './words';

const EN = { m: en, locale: 'en' as const };
const AR = { m: ar, locale: 'ar' as const };
const plain = (s: string) => s.replace(new RegExp(`[${FSI}${PDI}]`, 'g'), '');
const names = { ours: 'Sarab Systems', 'vendor-id': 'Bayan Hosting', 'client-id': 'Qamar Health Cluster' };
const money = { currency: 'SAR', digits: 2 };
const year = { from: '2027-01-01', to: '2027-12-31' };

/** The demo's "show delays by vendor this year", as the server returns it. */
const delays: RunResult = {
  ok: true,
  query: { measures: ['tasks_late', 'working_days_late'], dimensions: ['party'], filters: [{ name: 'party_kind', values: ['vendor'] }], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null },
  result: {
    period: year,
    measures: [
      { measure: 'tasks_late', unit: 'count', withheld: false },
      { measure: 'working_days_late', unit: 'calendar_days', withheld: false },
    ],
    dimensions: ['party'],
    rows: [{ keys: ['vendor-id'], values: [1, 17], items: [[{ type: 'task', id: 't', label: 'Production environment ready' }], [{ type: 'task', id: 't', label: 'Production environment ready' }]] }],
    totals: [1, 17],
    totalItems: [[{ type: 'task', id: 't', label: 'Production environment ready' }], [{ type: 'task', id: 't', label: 'Production environment ready' }]],
    chart: 'sorted_bars',
    empty: false,
  },
  names,
  partial: false,
  ...money,
};

describe('what a report counts, in words', () => {
  it('names the measures, the grouping, each filter and the period with its days', () => {
    expect(describeQuery(EN, delays.query, names, year)).toBe('Tasks that finish late and days late at the finish by party · Kind of party: Vendor · This year (1 January 2027 to 31 December 2027)');
    expect(plain(describeQuery(AR, delays.query, names, year))).toBe('المهام التي تنتهي بعد موعدها وأيام التأخّر عند الإنجاز حسب الطرف · نوع الطرف: المورّد · هذا العام (من 1 يناير 2027 إلى 31 ديسمبر 2027)');
    const history = { measures: ['documents_sent'], dimensions: [], filters: [{ name: 'party', values: ['client-id'] }], period: { kind: 'month' as const, year: 2027, month: 3 }, sort: null };
    expect(describeQuery(EN, history, names, { from: '2027-03-01', to: '2027-03-31' })).toBe('Documents sent · Party: Qamar Health Cluster · March 2027');
    expect(plain(describeQuery(AR, history, names, null))).toBe('المستندات المُرسَلة · الطرف: Qamar Health Cluster · مارس 2027');
  });

  it('words every kind of period, and each value a grouping can hold', () => {
    expect(periodText(EN, { kind: 'quarter', year: 2027, quarter: 1 }, null)).toBe('Q1 2027');
    expect(periodText(AR, { kind: 'quarter', year: 2027, quarter: 1 }, null)).toBe('الربع الأول من 2027');
    expect(periodText(EN, { kind: 'range', from: '2027-02-01', to: '2027-02-14' }, null)).toBe('1 February 2027 to 14 February 2027');
    expect(periodText(EN, { kind: 'relative', which: 'last', unit: 'month' }, { from: '2027-02-01', to: '2027-02-28' })).toBe('Last month (1 February 2027 to 28 February 2027)');
    expect(valueLabel(EN, 'week', '2027-03-07', names)).toBe('Week of 7 March 2027');
    expect(valueLabel(EN, 'quarter', '2027-Q2', names)).toBe('Q2 2027');
    expect(valueLabel(EN, 'attention', 'yes', names)).toBe('Needs attention');
    expect(valueLabel(EN, 'document_kind', 'client_progress', names)).toBe('Client progress report');
    expect(valueLabel(EN, 'document_kind', 'payment_request', names)).toBe('Payment request');
    expect(valueLabel(EN, 'party', 'none', names)).toBe('No owner');
    expect(valueLabel(AR, 'party', 'vendor-id', names)).toBe(`${FSI}Bayan Hosting${PDI}`);
  });

  it('says each value with its measure, with Arabic plural forms, and amounts as money', () => {
    expect(valueText(EN, 'tasks_overdue', 1, money)).toBe('1 late task');
    expect(valueText(EN, 'milestones_overdue', 2, money)).toBe('2 late milestones');
    // What finished late or is expected to is wider than late, and is said to finish late.
    expect(valueText(EN, 'tasks_late', 1, money)).toBe('1 task finishes late');
    expect(valueText(EN, 'milestones_missed', 5, money)).toBe('5 milestones finish late');
    expect(valueText(EN, 'working_days_late', 17, money)).toBe('17 days late at the finish');
    expect([1, 2, 3, 11, 100].map((n) => valueText(AR, 'tasks_overdue', n, money))).toEqual(['مهمة واحدة فات موعدها', 'مهمتان فات موعدهما', '3 مهام فات موعدها', '11 مهمة فات موعدها', '100 مهمة فات موعدها']);
    expect([1, 2, 3, 25].map((n) => valueText(AR, 'working_days_late', n, money))).toEqual(['تأخّر بيوم واحد عند الإنجاز', 'تأخّر بيومين عند الإنجاز', 'تأخّر بـ3 أيام عند الإنجاز', 'تأخّر بـ25 يومًا عند الإنجاز']);
    expect([1, 2, 3, 11].map((n) => valueText(AR, 'tasks_late', n, money))).toEqual(['مهمة واحدة تنتهي بعد موعدها', 'مهمتان تنتهيان بعد موعدهما', '3 مهام تنتهي بعد موعدها', '11 مهمة تنتهي بعد موعدها']);
    expect(valueText(AR, 'risks_open', 0, money)).toBe('لا مخاطر مفتوحة');
    expect(valueText(EN, 'amount_requested', 96000000, money)).toBe('SAR\u00a0960,000 requested');
    expect(cellText(EN, 'budget', 360000000, money)).toBe('SAR\u00a03,600,000');
    expect(cellText(EN, 'work_done_days', 36.5, money)).toBe('36.5');
    expect(cellText(EN, 'tasks', null, money)).toBe('');
  });
});

describe('the answer a result’s title states', () => {
  it('Bayan Hosting: 1 task finishes late, by 17 days', () => {
    // Production environment ready is due on 13 May and expected on 30 May: nothing is late yet, so the answer never says it is.
    expect(answerSentence(EN, delays)).toBe('Bayan Hosting: 1 task finishes late, by 17 days.');
    expect(plain(answerSentence(AR, delays))).toBe('Bayan Hosting: مهمة واحدة تنتهي بعد موعدها بـ17 يومًا.');
    // The days of several are said to be theirs together, and days with no tasks beside them stand by themselves.
    const several: RunResult = { ...delays, result: { ...delays.result, rows: [{ ...delays.result.rows[0]!, values: [3, 25] }], totals: [3, 25] } };
    expect(answerSentence(EN, several)).toBe('Bayan Hosting: 3 tasks finish late, by 25 days in all.');
    expect(plain(answerSentence(AR, several))).toBe('Bayan Hosting: 3 مهام تنتهي بعد موعدها، ومجموع تأخّرها 25 يومًا.');
    const daysAlone: RunResult = { ...delays, result: { ...delays.result, measures: [delays.result.measures[1]!], rows: [{ ...delays.result.rows[0]!, values: [17] }], totals: [17] } };
    expect(answerSentence(EN, daysAlone)).toBe('Bayan Hosting: 17 days late at the finish.');
  });

  it('the most of several groups, the totals with none, and nothing to show for an empty period', () => {
    const attention: RunResult = {
      ...delays,
      result: {
        ...delays.result,
        measures: [{ measure: 'risks_open', unit: 'count', withheld: false }],
        dimensions: ['attention'],
        rows: [
          { keys: ['yes'], values: [3], items: [[]] },
          { keys: ['no'], values: [2], items: [[]] },
        ],
        totals: [5],
      },
    };
    expect(answerSentence(EN, attention)).toBe('3 of the 5 open risks need attention.');
    expect(answerSentence(AR, attention)).toBe('تحتاج إلى انتباه: 3 من 5 مخاطر مفتوحة.');
    // One group alone is said as it is, whether or not it needs attention.
    const onlyNeeding: RunResult = { ...attention, result: { ...attention.result, rows: [{ keys: ['yes'], values: [1], items: [[]] }], totals: [1] } };
    expect(answerSentence(EN, onlyNeeding)).toBe('Needs attention: 1 open risk.');
    const byParty: RunResult = { ...attention, result: { ...attention.result, dimensions: ['party'], rows: [{ keys: ['a'], values: [3], items: [[]] }, { keys: ['b'], values: [2], items: [[]] }] }, names: { a: 'Bayan Hosting', b: 'Sarab Systems' } };
    expect(answerSentence(EN, byParty)).toBe('Bayan Hosting has the most: 3 open risks.');
    const total: RunResult = { ...attention, result: { ...attention.result, dimensions: [], rows: [{ keys: [], values: [5], items: [[]] }], chart: 'table' } };
    expect(answerSentence(EN, total)).toBe('5 open risks.');
    const empty: RunResult = { ...delays, result: { ...delays.result, rows: [], totals: [0, 0], empty: true } };
    expect(answerSentence(EN, empty)).toBe('Nothing to show for this period.');
    expect(answerSentence(AR, empty)).toBe('لا شيء يُعرض لهذه المدة.');
    const withheld: RunResult = { ...total, result: { ...total.result, measures: [{ measure: 'amount_requested', unit: 'amount', withheld: true }], totals: [null] } };
    expect(answerSentence(EN, withheld)).toBe('Nothing here is among what you may read.');
  });
});

describe('the history question', () => {
  it('lists the reports, then the other documents, each with when it was sent, to whom and by whom', () => {
    const doc = (id: string, kind: SentDocumentKind, title: string, recipients: { name: string; party: string }[], byLink = false) => ({
      type: 'outgoing' as const,
      id,
      label: title,
      document: { on: '2027-03-10', kind, sequence: 1, title, partyId: 'client-id', recipients, sentBy: byLink ? null : 'Layla Haddad', byLink },
    });
    const items = [
      doc('pr', 'payment_request', 'Solution design accepted', []),
      doc('cp', 'client_progress', 'Progress report, 11 March 2027', [
        { name: 'Salma Rahman', party: 'Qamar Health Cluster' },
        { name: 'Khalid Mansour', party: 'Qamar Health Cluster' },
      ]),
      doc('sp', 'steering_pack', 'Steering committee pack', [], true),
    ];
    const run: RunResult = {
      ...delays,
      result: { ...delays.result, measures: [{ measure: 'documents_sent', unit: 'count', withheld: false }], dimensions: [], rows: [{ keys: [], values: [3], items: [items] }], totals: [3], totalItems: [items], chart: 'table' },
    };
    expect(documentGroups(EN, run)).toEqual({
      reports: [
        {
          id: 'cp',
          report: true,
          title: 'Progress report, 11 March 2027',
          line: 'Client progress report · given on 10 March 2027',
          to: 'To Salma Rahman (Qamar Health Cluster), Khalid Mansour (Qamar Health Cluster)',
          by: 'Marked as given by Layla Haddad',
          byLink: false,
        },
        { id: 'sp', report: true, title: 'Steering committee pack', line: 'Steering committee pack · first opened by link on 10 March 2027', to: 'To Qamar Health Cluster', by: null, byLink: true },
      ],
      other: [{ id: 'pr', report: false, title: 'Payment request 1', line: 'Solution design accepted · sent on 10 March 2027', to: 'To Qamar Health Cluster', by: 'Marked as sent by Layla Haddad', byLink: false }],
    });
    expect(answerSentence(EN, run)).toBe('3 documents sent.');
    expect(documentGroups(EN, delays)).toBeNull();
    // A pack is given, as a report is, and each paper goes by its own name.
    const others = [doc('pack', 'closure_pack', 'Handover and acceptance', []), doc('word', 'word_request', 'The licences of the lab app', [])];
    const named = documentGroups(EN, { ...run, result: { ...run.result, totalItems: [others] } })!.other;
    expect(named.map((x) => [x.title, x.line, x.by])).toEqual([
      ['Closure pack 1', 'Handover and acceptance · given on 10 March 2027', 'Marked as given by Layla Haddad'],
      ['Request for word', 'The licences of the lab app · sent on 10 March 2027', 'Marked as sent by Layla Haddad'],
    ]);
    expect(valueLabel(AR, 'document_kind', 'closure_pack', {})).toBe('حزمة الإغلاق');
  });
});

describe('the form offers only what the catalogue accepts', () => {
  it('groupings and filters every chosen measure accepts, and no person anywhere', () => {
    expect(dimensionsFor(['tasks_late'])).toEqual(['week', 'month', 'quarter', 'party', 'phase', 'state']);
    expect(dimensionsFor(['risks_open'])).toEqual(['week', 'month', 'quarter', 'attention']);
    expect(dimensionsFor(['tasks_late', 'risks_open'])).toEqual(['week', 'month', 'quarter']);
    expect(dimensionsFor(['budget'])).toEqual(['budget_line']);
    const catalogue = { parties: [{ id: 'ours', name: 'Sarab Systems', kind: 'ours' as const }], phases: [{ id: 'p', name: 'Design' }], budgetLines: [], sprints: [], releases: [], epics: [] };
    expect(filtersFor(['tasks_late'], catalogue).map((f) => [f.name, f.values])).toEqual([
      ['party', ['ours']],
      ['party_kind', ['ours', 'client', 'vendor']],
      ['phase', ['p']],
      ['state', ['not_started', 'in_progress', 'done']],
    ]);
    expect(filtersFor(['budget'], catalogue)).toEqual([]);
    expect(JSON.stringify([dimensionsFor(['tasks', 'commitments']), filtersFor(['tasks'], catalogue)])).not.toMatch(/person|owner/);
  });
});
