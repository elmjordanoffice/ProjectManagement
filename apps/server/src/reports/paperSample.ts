/**
 * Two reports of the sample project as they are composed on 10 March 2027, for the tests of the paper: what a client is given,
 * and the sponsor's one page. The names, days and amounts are the sample contract's (packages/db, the demo).
 */
import type { ReportPaper } from '@almodeer/domain';
import { correctedLine } from '../delivery/corrected';
import type { ContentBlock, ContentFigure, ContentRow, FigureSource, FigureValue, ReportContent, Words } from './content';

const TODAY = '2027-03-10';

class Sample {
  readonly figures: Record<string, ContentFigure> = {};

  fig(key: string, unit: ContentFigure['unit'], value: FigureValue, from: FigureSource, edited?: { computed: FigureValue; by: string }): string {
    this.figures[key] = { value, unit, from, edited: edited !== undefined, computedValue: edited ? edited.computed : value, editedBy: edited?.by ?? null };
    return key;
  }

  /** A row with its days as figures, by their roles. */
  row(block: string, id: string, name: string, days: Record<string, string>, rest: Partial<ContentRow> = {}): ContentRow {
    const from: FigureSource = { measure: 'task', taskId: id };
    return { id, name, figures: Object.fromEntries(Object.entries(days).map(([role, on]) => [role, this.fig(`${block}.${id}.${role}`, 'date', on, from)])), tags: [], source: null, ...rest };
  }
}

const MILESTONES = [
  ['m1', 'Project kick-off', { due: '2027-01-17', done: '2027-01-21' }, { source: 'Annex B, M1', tags: ['done'] }],
  ['m2', 'Solution design accepted', { due: '2027-03-07' }, { source: 'Annex B, M2' }],
  ['m3', 'Integration complete', { due: '2027-04-30' }, { source: 'Annex B, M3' }],
  ['m4', 'Release for user acceptance testing', { due: '2027-06-15', other: '2027-06-22' }, { source: 'Clause 4.3', otherSource: 'Annex B, M4' }],
  ['m5', 'User acceptance testing complete', { due: '2027-08-03' }, { source: 'Annex B, M5' }],
  ['m6', 'Go-live', { due: '2027-08-31' }, { source: 'Clause 4.4' }],
] as const;
const EXPECTED: Readonly<Record<string, string>> = { m2: '2027-04-04', m3: '2027-05-30', m4: '2027-07-11', m5: '2027-08-29', m6: '2027-09-26' };

const milestones = (s: Sample, late: string): ContentRow[] =>
  MILESTONES.map(([id, name, days, rest]) => s.row('milestones', id, name, days, { ...rest, tags: id === 'm2' ? [late] : 'tags' in rest ? [...rest.tags] : [] }));

const risk = (s: Sample, id: string, name: string, likelihood: string, review = '2027-03-15'): ContentRow =>
  s.row('risks', id, name, { review }, { tags: [`likelihood_${likelihood}`, 'impact_high'] });

const said = (summary: string, points: readonly string[] = []): Words => ({
  summary: { text: summary, refs: [], origin: 'added', by: 'Layla Haddad' },
  points: points.map((text) => ({ text, refs: [], origin: 'added' as const, by: 'Layla Haddad' })),
  slides: [],
  kept: 0,
  dropped: 0,
  handWritten: false,
  linesKey: null,
});

const base = (s: Sample, blocks: ContentBlock[]) => ({ kind: 'report' as const, language: 'both' as const, date: TODAY, composedOn: TODAY, milestoneTaskId: null, blocks, figures: s.figures, entries: [], includedOnPurpose: [], removed: [] });

/** The client's progress report. */
export function clientSample(change: (s: Sample, blocks: ContentBlock[]) => ContentBlock[] = (_s, b) => b): ReportContent {
  const s = new Sample();
  const blocks: ContentBlock[] = [
    { key: 'heading', project: 'Qamar patient portal', code: 'QPP', organisation: 'Sarab Systems', party: 'Qamar Health Cluster', preparedBy: 'Layla Haddad' },
    { key: 'summary' },
    { key: 'milestones', rows: milestones(s, 'passed') },
    { key: 'we_owe', rows: [s.row('we_owe', 'm2', 'Solution design accepted', { due: '2027-03-07' }, { source: 'Annex B, M2', tags: ['passed'] }), s.row('we_owe', 'm3', 'Integration complete', { due: '2027-04-30' }, { source: 'Annex B, M3' })], upTo: { on: '2027-05-11', later: 3, undated: 0, cut: 0, besides: { later: 0, undated: 0 } } },
    { key: 'you_owe', rows: [s.row('you_owe', 't1', 'Client review of the design', { due: '2027-02-28' }, { tags: ['agreed', 'waits', 'after_ours'] })], upTo: { on: '2027-05-11', later: 1, undated: 0, cut: 0 } },
    { key: 'risks', rows: [risk(s, 'r1', 'Scope disputes because Annex A is missing', 'medium')] },
    { key: 'changes', rows: [] },
    { key: 'deliveries', rows: [] },
    { key: 'payments', rows: [] },
    { key: 'coming_up', rows: [{ ...s.row('coming_up', 'd1', 'Monthly progress report', { on: '2027-04-05' }, { source: 'Clause 7.1', tags: ['we_owe', 'next_report'] }) }] },
  ];
  return {
    ...base(s, change(s, blocks)),
    reportKind: 'client_progress',
    audience: 'client',
    period: { from: '2027-01-10', to: TODAY },
    words: {
      en: said('The solution design was due on 7 March and is still being written. It hasn’t reached you for review yet. Integration, the next milestone, is due on 30 April.'),
      ar: said('كان موعد تصميم الحل 7 مارس، وما زال قيد الكتابة، ولم يصلكم للمراجعة بعد. موعد اكتمال التكامل، وهو المَعلَم التالي، 30 أبريل.'),
    },
  };
}

/** The sponsor's one page. */
export function sponsorSample(change: (s: Sample, blocks: ContentBlock[]) => ContentBlock[] = (_s, b) => b): ReportContent {
  const s = new Sample();
  const status: FigureSource = { measure: 'status', snapshotId: null };
  const forecast: FigureSource = { measure: 'forecast', taskId: 'm6' };
  const budget: FigureSource = { measure: 'budget_summary' };
  const asked = (id: string, name: string, decideBy: string, tag: string): ContentRow => ({ id, name, figures: { decideBy: s.fig(`needs_from_sponsor.${id}`, 'date', decideBy, { measure: 'decision', decisionId: id }), asked: s.fig(`needs_from_sponsor.${id}_asked`, 'date', '2027-03-09', { measure: 'decision', decisionId: id }) }, tags: [tag], source: null });
  const blocks: ContentBlock[] = [
    { key: 'heading', project: 'Qamar patient portal', code: 'QPP', organisation: 'Sarab Systems', party: null, preparedBy: 'Layla Haddad', sponsor: 'Omar Saleh' },
    {
      key: 'status',
      figures: {
        word: s.fig('status.word', 'status', 'at_risk', status),
        since: s.fig('status.since', 'date', '2027-03-08', status),
        earliest: s.fig('forecast.earliest', 'date', '2027-09-26', forecast),
        likely: s.fig('forecast.likely', 'date', '2027-12-08', forecast),
        contractDate: s.fig('forecast.contract_date', 'date', '2027-08-31', forecast),
      },
      snapshotId: null,
      updatedAt: null,
      timeZone: 'Asia/Riyadh',
      computedOn: TODAY,
      money: { currency: 'SAR', digits: 2 },
      reasons: [{ key: 'contract_date_missed', items: [{ taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', source: 'Annex B, M2', owedToParty: true, dated: true }] }],
      forecast: { case: 'range', keyName: 'Go-live', contractSource: 'Clause 4.4', pace: { doneDays: 10, plannedDays: 16, value: 0.62 }, remaining: 120, needed: null, baselineSavedOn: '2027-01-10', against: { side: 'after', days: 99, workingDays: 70 }, oneDate: false },
      note: null,
    },
    { key: 'milestones', rows: milestones(s, 'late') },
    { key: 'milestones_expected', rows: MILESTONES.slice(1).map(([id, name]) => s.row('milestones_expected', id, name, { expected: EXPECTED[id]! })) },
    {
      key: 'budget',
      case: 'forecast',
      currency: 'SAR',
      digits: 2,
      figures: {
        total: s.fig('budget.total', 'minor', '360000000', budget),
        spent: s.fig('budget.spent', 'minor', '40650000', budget),
        workDone: s.fig('budget.work_done', 'minor', '37440000', budget),
        asBudgeted: s.fig('budget.as_budgeted', 'minor', '363210000', budget),
        forecast: s.fig('budget.forecast', 'minor', '390865385', budget),
        costsTo: s.fig('budget.costs_to', 'date', '2027-02-28', budget),
      },
    },
    {
      key: 'risks',
      rows: [
        risk(s, 'r2', 'The testing release is planned for the wrong one of its two dates', 'high'),
        risk(s, 'r1', 'Scope disputes because Annex A is missing', 'medium'),
        risk(s, 'r3', 'The production environment is late because hosting is not approved', 'medium'),
      ],
    },
    { key: 'issues', rows: [s.row('issues', 'i1', 'The booking flow needs a further design round with the clinicians.', { review: '2027-03-12' })] },
    {
      key: 'needs_from_sponsor',
      rows: [
        asked('d1', 'Add a second developer to the integration with the hospital information system for eight weeks?', '2027-03-15', 'approve'),
        asked('d2', 'Ask Qamar for the interface specification of the hospital information system', '2027-03-24', 'escalate'),
      ],
    },
    { key: 'changed_since', since: TODAY, rows: [] },
  ];
  return { ...base(s, change(s, blocks)), reportKind: 'sponsor_summary', audience: 'sponsor', period: { from: TODAY, to: TODAY }, words: {} };
}

/** The same papers approved again, after somebody may have read the version of 3 March. */
export const corrected = (of: readonly ReportPaper[]): ReportPaper[] => of.map((paper) => ({ ...paper, corrected: correctedLine(paper.language, { on: '2027-03-10', earlier: '2027-03-03' }) }));

/** The same project in its first days: no status yet, and a go-live that lands after its contract date. As a change of the sponsor's one page. */
export function inItsFirstDays(_s: Sample, blocks: ContentBlock[]): ContentBlock[] {
  return blocks.map((b): ContentBlock => {
    if (b.key !== 'status') return b;
    const { word: _word, since: _since, likely: _likely, ...figures } = b.figures;
    return {
      ...b,
      figures,
      reasons: [],
      first: [{ on: '2027-03-24', status: 'at_risk', reasons: [{ key: 'likely_after_contract', firstOn: TODAY, likely: '2027-09-26', contract: '2027-08-31' }] }],
      forecast: { ...b.forecast, case: 'too_early', pace: null, remaining: null, against: { side: 'after', days: 26, workingDays: 18 } },
    };
  });
}
