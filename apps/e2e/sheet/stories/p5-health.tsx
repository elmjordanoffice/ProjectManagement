import type { HealthActs, HealthSeen } from '@/health/contract';
import { HealthView, type HealthViewProps } from '@/health/HealthView';
import { HealthWaiting } from '@/health/HealthWaiting';
import { budgetOf, CHANCES, empty, loadOf, PACE, PAST, RECORDS, RELEASES, seenOf, SPRINT_FORECAST, SPRINTS, TOO_EARLY } from '@/health/test/portal';
import type { RingRecords } from '@almodeer/domain';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** Project health in each of its states: each area open, and the finish at each point of a project's life. */

const facts = manager(() => ({ here: { space: 'report', page: 'health' } }));
const page = (behind: React.ReactNode) => whole({ facts, behind });
const ACTS: HealthActs = { task: () => {}, retry: () => {} };
const show = (seen: HealthSeen, opens?: HealthViewProps['opens']) => page(<HealthView seen={seen} acts={ACTS} opens={opens} />);
const area = (domain: NonNullable<NonNullable<HealthViewProps['opens']>['area']>, records?: Partial<RingRecords>, more?: Parameters<typeof seenOf>[1]) => show(seenOf(records, more), { area: domain });

/** Every area as good as it can be. */
const FINE: Partial<RingRecords> = {
  deliverables: RECORDS.deliverables!.map((one) => ({ ...one, criteria: 3 })),
  contractDates: RECORDS.contractDates.map((one) => ({ ...one, expected: one.due < RECORDS.today ? one.due : one.due, due: one.due < RECORDS.today ? '2027-04-07' : one.due })),
  commitments: [],
  communication: { items: 4, unreached: [] },
  partiesQuiet: [],
  owedToClient: [{ taskId: 'design', name: 'Solution design accepted', late: false, reasons: [] }],
  overCapacity: 0,
  risks: RECORDS.risks!.map((one) => ({ ...one, hasResponse: true, reviewOn: '2027-04-01' })),
  assumptions: [],
};
const inTime = { ...PACE, earliest: '2027-08-22', likely: '2027-08-26', latest: '2027-08-26', pace: { doneDays: 49, plannedDays: 50, value: 0.98 }, remaining: 118, needed: 121, against: { side: 'before' as const, days: 5, workingDays: 3 } };
const finished = { ...PACE, case: 'finished' as const, likely: null, latest: null, pace: null, needed: null, against: null, done: { on: '2027-09-05', days: 5 } };
const LONG = 'The hospital information system’s test environments, with their sample records and the network access that the contractor asked for in January, are available when integration starts';
const many = Array.from({ length: 14 }, (_, i) => ({ id: `a${i}`, title: i % 3 ? `Assumption ${i + 1}` : `${LONG}, part ${i + 1}`, open: true, verifyBy: i > 10 ? null : `2027-02-${String(10 + i).padStart(2, '0')}` }));

const stories: Stories = {
  schedule: show(seenOf()),
  list: show(seenOf(), { list: true }),
  method: show(seenOf(), { method: true }),
  stakeholders: area('stakeholders'),
  risk: area('risk'),
  finance: area('finance'),
  resources: area('resources'),
  'resources-unread': area('resources', {}, { load: 'unread' }),
  'resources-more': area(
    'resources',
    { overCapacity: 3, tasks: { count: 24, unassigned: [{ id: 't1', name: 'Load the training records' }] }, accountability: { rows: 5, gaps: [{ id: 'g1', name: 'Operations handbook', gap: 'two' }] } },
    { load: loadOf([{ id: 'a', name: 'عبد الرحمن بن محمد الأنصاري', days: [6.5, 5, 4, 5, 5, 0, 0, 0] }, { id: 'b', name: 'Faisal Rahman', days: [3, 8, 8, 5, 5, 5, 2, 0], party: 'client' }, { id: 'c', name: 'Nadia Khoury', days: [0, 7.5, 5, 5, 5, 5, 5, 5], party: 'vendor' }], (week) => (week === 1 ? 3 : 5)) },
  ),
  scope: area('scope'),
  governance: area('governance'),
  'governance-late': area('governance', { decisions: [{ id: 'd2', question: 'Who approves the content of the results page', status: 'open', decideBy: '2027-03-01', raisedOn: '2027-02-17', addressedTo: 'Omar Saleh' }], requests: [{ id: 'q1', title: 'Add a page for family members', status: 'drafted', assessBy: null }] }),
  fine: show(seenOf(FINE, { forecast: { ...inTime, chances: CHANCES }, outside: PAST, budget: budgetOf({ spentMinor: 36_000_000n }), load: null })),
  'fine-finance': show(seenOf(FINE, { forecast: inTime, budget: budgetOf({ spentMinor: 36_000_000n }), load: null }), { area: 'finance' }),
  chances: show(seenOf({}, { forecast: { ...PACE, chances: CHANCES }, outside: PAST })),
  'chances-method': show(seenOf({}, { forecast: { ...PACE, chances: CHANCES }, outside: PAST }), { method: true }),
  early: show(seenOf({ budget: null, lines: [] }, { forecast: TOO_EARLY, outside: null, budget: null })),
  empty: show(empty()),
  delivered: show(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key).map((one) => ({ ...one, delivered: { on: '2027-03-05', daysAfter: 0 } })) }, { forecast: { ...PACE, delivered: { on: '2027-03-05', daysAfter: 0 } } }), { area: 'schedule' }),
  finished: show(seenOf({ ...FINE, contractDates: RECORDS.contractDates.map((one) => ({ ...one, met: true, done: true })) }, { running: false, forecast: finished, load: null }), { area: 'schedule' }),
  closing: show(seenOf({ assumptions: [], risks: RECORDS.risks!.map((one) => ({ ...one, hasResponse: true })) }, { running: false, forecast: finished }), { area: 'risk' }),
  archived: show(seenOf({}, { running: false, archived: true })),
  sprints: show(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key) }, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: RELEASES })),
  'sprints-untied': show(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key) }, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: [] })),
  'sprints-governance': show(seenOf({}, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: RELEASES }), { area: 'governance' }),
  many: area('risk', { assumptions: many }),
  loading: page(<HealthWaiting failed={null} onRetry={() => {}} />),
  failed: page(<HealthWaiting failed={new Error('no answer')} onRetry={() => {}} />),
};

export default stories;
