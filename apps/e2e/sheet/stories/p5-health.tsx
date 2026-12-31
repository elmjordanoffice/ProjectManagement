import type { HealthActs, HealthSeen } from '@/health/contract';
import { AreaView, type AreaViewProps } from '@/health/AreaView';
import { areasOf, healthAt } from '@/health/compose';
import { HealthView } from '@/health/HealthView';
import { HealthWaiting } from '@/health/HealthWaiting';
import { budgetOf, CHANCES, empty, loadOf, MIXED_EARLY, MIXED_FORECAST, PACE, PAST, RECORDS, RELEASES, RELEASES_EARLY, seenOf, SPRINT_FORECAST, SPRINTS, TOO_EARLY, UNLINKED } from '@/health/test/portal';
import type { RingDomain, RingRecords } from '@almodeer/domain';
import { useLook } from '@/kit';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** Project health in each of its states, the page behind each area, and the finish at each point of a project's life. */

const facts = manager(() => ({ here: { space: 'report', page: 'health' } }));
const page = (behind: React.ReactNode) => whole({ facts, behind });
const ACTS: HealthActs = { task: () => {}, retry: () => {} };
const show = (seen: HealthSeen) => page(<HealthView seen={seen} acts={ACTS} />);
function Behind({ seen, domain, opens }: { seen: HealthSeen; domain: RingDomain; opens?: AreaViewProps['opens'] }) {
  const { locale } = useLook();
  return <AreaView seen={seen} acts={ACTS} opens={opens} area={areasOf(healthAt(locale, seen), seen.rings).find((one) => one.domain === domain)!} />;
}
const behind = (seen: HealthSeen, domain: RingDomain = 'schedule', opens?: AreaViewProps['opens']) => page(<Behind {...{ seen, domain, opens }} />);
const area = (domain: RingDomain, records?: Partial<RingRecords>, more?: Parameters<typeof seenOf>[1]) => behind(seenOf(records, more), domain);

/** Nothing needs attention, and in most areas some measures have nothing recorded. */
const FINE: Partial<RingRecords> = {
  deliverables: RECORDS.deliverables!.map((one) => ({ ...one, criteria: 3 })),
  contractDates: RECORDS.contractDates.map((one) => ({ ...one, expected: one.due < RECORDS.today ? one.due : one.due, due: one.due < RECORDS.today ? '2027-04-07' : one.due })),
  commitments: [],
  communication: { items: 4, unreached: [] },
  partiesQuiet: [],
  owedToClient: [{ taskId: 'design', name: 'Solution design accepted', due: '2027-04-07', otherDue: null, late: false, reasons: [] }],
  overCapacity: 0,
  risks: RECORDS.risks!.map((one) => ({ ...one, hasResponse: true, reviewOn: '2027-04-01' })),
  assumptions: [],
};
/** Every area as good as it can be, with something recorded for each of its measures. */
const WHOLE: Partial<RingRecords> = {
  ...FINE,
  requests: [{ id: 'q1', title: 'Add a page for family members', status: 'sent', assessBy: null }],
  qualityChecks: [{ id: 'c1', name: 'The design follows clause 4.2', status: 'passed' }],
  commitments: RECORDS.commitments.map((one) => ({ ...one, owners: [{ name: 'Dana Sabbagh', confidence: 'sure', on: '2027-03-04' }] })),
  duties: [],
  acceptances: [{ id: 'k1', name: 'Kick-off', acceptedOn: '2027-01-21', paymentRequestSent: true }],
  payments: [{ id: 'y1', label: 'Signature', amountMinor: 96_000_000n, dueOn: '2027-03-01', paid: true }],
  reports: { rules: 1, late: [] },
  engagement: { set: 3, gaps: 0 },
  accountability: { rows: 5, gaps: [] },
  assumptions: RECORDS.assumptions!.map((one) => ({ ...one, open: false })),
  issues: [{ id: 'i1', title: 'The booking flow needs another round', open: false, ownerOnProject: true, reviewOn: null }],
};
const inTime = { ...PACE, earliest: '2027-08-22', likely: '2027-08-26', latest: '2027-08-26', pace: { doneDays: 49, plannedDays: 50, value: 0.98 }, remaining: 118, needed: 121, against: { side: 'before' as const, days: 5, workingDays: 3 } };
const finished = { ...PACE, case: 'finished' as const, likely: null, latest: null, pace: null, needed: null, against: null, done: { on: '2027-09-05', days: 5 } };
const LONG = 'The hospital information system’s test environments, with their sample records and the network access that the contractor asked for in January, are available when integration starts';
const many = Array.from({ length: 14 }, (_, i) => ({ id: `a${i}`, title: i % 3 ? `Assumption ${i + 1}` : `${LONG}, part ${i + 1}`, open: true, verifyBy: i > 10 ? null : `2027-02-${String(10 + i).padStart(2, '0')}` }));

const stories: Stories = {
  health: show(seenOf()),
  one: show(seenOf({ ...FINE, assumptions: RECORDS.assumptions }, { forecast: inTime, budget: budgetOf({ spentMinor: 36_000_000n }), load: null })),
  fine: show(seenOf(WHOLE, { forecast: { ...inTime, chances: CHANCES }, outside: PAST, budget: budgetOf({ spentMinor: 36_000_000n }), load: null })),
  partly: show(seenOf(FINE, { forecast: { ...inTime, chances: CHANCES }, outside: PAST, budget: budgetOf({ spentMinor: 36_000_000n }), load: null })),
  empty: show(empty()),
  closing: show(seenOf({ assumptions: [], risks: RECORDS.risks!.map((one) => ({ ...one, hasResponse: true })) }, { running: false, forecast: finished })),
  archived: show(seenOf({}, { running: false, archived: true })),
  schedule: area('schedule'),
  list: behind(seenOf(), 'schedule', { list: true }),
  method: behind(seenOf(), 'schedule', { method: true }),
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
  'fine-schedule': behind(seenOf(WHOLE, { forecast: { ...inTime, chances: CHANCES }, outside: PAST, load: null })),
  'fine-finance': behind(seenOf(WHOLE, { forecast: inTime, budget: budgetOf({ spentMinor: 36_000_000n }), load: null }), 'finance'),
  chances: behind(seenOf({}, { forecast: { ...PACE, chances: CHANCES }, outside: PAST })),
  'chances-method': behind(seenOf({}, { forecast: { ...PACE, chances: CHANCES }, outside: PAST }), 'schedule', { method: true }),
  early: behind(seenOf({ budget: null, lines: [] }, { forecast: TOO_EARLY, outside: null, budget: null })),
  /** No work leads to go-live yet, so nothing says which dates land late. */
  untied: behind(seenOf({ contractDates: RECORDS.contractDates.map((d) => (d.key ? { ...d, expected: null } : { ...d, expected: d.due })) }, { forecast: UNLINKED })),
  'empty-schedule': behind(empty()),
  delivered: behind(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key).map((one) => ({ ...one, delivered: { on: '2027-03-05', daysAfter: 0 } })) }, { forecast: { ...PACE, delivered: { on: '2027-03-05', daysAfter: 0 } } })),
  finished: behind(seenOf({ ...FINE, contractDates: RECORDS.contractDates.map((one) => ({ ...one, met: true, done: true })) }, { running: false, forecast: finished, load: null })),
  'closing-risk': behind(seenOf({ assumptions: [], risks: RECORDS.risks!.map((one) => ({ ...one, hasResponse: true })) }, { running: false, forecast: finished }), 'risk'),
  sprints: behind(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key) }, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: RELEASES })),
  'sprints-untied': behind(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key) }, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: [] })),
  mixed: behind(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key) }, { agile: SPRINTS, forecast: MIXED_FORECAST, releases: RELEASES })),
  'mixed-early': behind(seenOf({ contractDates: RECORDS.contractDates.filter((one) => one.key) }, { agile: { ...SPRINTS, releases: RELEASES_EARLY.map(({ forecast, milestone }) => ({ forecast, due: milestone!.due, source: null })) }, forecast: MIXED_EARLY, releases: RELEASES_EARLY })),
  'sprints-governance': behind(seenOf({}, { agile: SPRINTS, forecast: SPRINT_FORECAST, releases: RELEASES }), 'governance'),
  many: area('risk', { assumptions: many }),
  loading: page(<HealthWaiting failed={null} onRetry={() => {}} />),
  failed: page(<HealthWaiting failed={new Error('no answer')} onRetry={() => {}} />),
};

export default stories;
