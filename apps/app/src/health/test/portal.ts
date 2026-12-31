import { againstContract, budgetForecast, calendarFor, healthRings, healthRingsWithSprints, type AgileRingRecords, type BudgetTotals, type FinishChances, type FinishForecast, type RingRecords, type Stretch } from '@almodeer/domain';
import type { ForecastView, HealthSeen, Load, Outside, ReleaseCard } from '../contract';

/** The patient portal on 10 March 2027, checked and forecast as the server does it: for the tests, and to look at the page. */

export const TODAY = '2027-03-10';
const WORK_WEEK = { workingWeekdays: [0, 1, 2, 3, 4], holidays: ['2027-03-14', '2027-03-15', '2027-05-16'] };
const CONTRACT = { date: '2027-08-31', source: 'Clause 4.1' };
const against = (on: string) => againstContract(on, CONTRACT.date, calendarFor({ calendar: WORK_WEEK }));
const sar = (units: number) => BigInt(Math.round(units * 100));

const date = (taskId: string, name: string, due: string, expected: string, more: Partial<RingRecords['contractDates'][number]> = {}): RingRecords['contractDates'][number] => ({ taskId, name, due, expected, source: null, other: null, owedToParty: true, key: false, done: false, accepted: false, met: false, ...more });
export const DATES = [
  date('design', 'Solution design accepted', '2027-03-07', '2027-04-04', { source: 'Annex B, M2' }),
  date('integration', 'Integration complete', '2027-04-30', '2027-05-30'),
  date('hosting', 'Production environment ready', '2027-05-13', '2027-05-30', { owedToParty: false, off: { on: '2027-05-15', by: '2027-05-13', holiday: false } }),
  date('uat', 'Release for user acceptance testing', '2027-06-15', '2027-07-11', { other: { date: '2027-06-22', source: 'Annex B' } }),
  date('tested', 'User acceptance testing complete', '2027-08-03', '2027-08-29'),
  date('golive', 'Go-live', '2027-08-31', '2027-09-26', { key: true }),
];

type Forecast = ForecastView & Pick<FinishForecast, 'finish'>;
export const PACE: Forecast = {
  case: 'range',
  today: TODAY,
  key: { taskId: 'golive', name: 'Go-live' },
  contract: CONTRACT,
  earliest: '2027-09-26',
  likely: '2027-12-08',
  latest: '2027-12-08',
  pace: { doneDays: 36.5, plannedDays: 50, value: 0.73 },
  remaining: 142,
  needed: 195,
  baselineSavedOn: '2027-01-06',
  finish: '2027-12-08',
  against: against('2027-12-08'),
  oneDate: false,
  done: null,
  calendar: WORK_WEEK,
  agile: null,
  chances: null,
  releaseChances: null,
};
export const TOO_EARLY: Forecast = { ...PACE, case: 'too_early', likely: null, latest: null, pace: null, needed: null, finish: PACE.earliest, against: against(PACE.earliest!) };
/** The same with nothing linked to go-live: the contract's date alone, and the day the work ends. */
export const UNLINKED: Forecast = { ...TOO_EARLY, case: 'unlinked', earliest: null, remaining: null, finish: null, against: null, unlinked: { workEnds: '2027-11-30', work: true } };

const stretch = (i: number, doneDays: number, finish: string, beyond = false): Stretch => {
  const day = (back: number) => new Date(Date.parse('2027-03-09T00:00:00Z') - back * 7 * 86_400_000).toISOString().slice(0, 10);
  return { from: new Date(Date.parse(`${day(i)}T00:00:00Z`) - 27 * 86_400_000).toISOString().slice(0, 10), to: day(i), doneDays, plannedDays: 20, pace: doneDays / 20, finish, beyond, byContract: finish <= CONTRACT.date };
};
const paces: [number, string][] = [
  [14.5, '2027-12-08'],
  [15, '2027-11-28'],
  [18, '2027-10-12'],
  [20, '2027-08-29'],
  [19, '2027-10-03'],
  [16, '2027-11-14'],
  [20, '2027-08-29'],
  [13, '2028-01-05'],
  [17, '2027-10-27'],
];
const STRETCHES = paces.map(([done, finish], i) => stretch(i, done, finish));
export const CHANCES: FinishChances = {
  case: 'chances',
  k: STRETCHES.length,
  m: 2,
  contract: CONTRACT.date,
  earliest: PACE.earliest,
  fastest: '2027-08-29',
  slowest: '2028-01-05',
  slowestBeyond: false,
  percent: null,
  firstStart: '2026-12-06',
  keptFrom: '2026-12-06',
  historyLate: false,
  stretches: STRETCHES,
  paces: { lowest: 0.65, highest: 1, last: 0.73 },
  critical: { doneDays: 21, plannedDays: 33, value: 0.64 },
  allPace: 0.73,
};
export const FIVE: FinishChances = { ...CHANCES, case: 'too_early', k: 5, m: null, fastest: null, slowest: null, stretches: STRETCHES.slice(0, 5) };

const TOTALS: BudgetTotals = { lines: 6, plannedMinor: sar(3_600_000), spentMinor: sar(406_500), earnedMinor: sar(374_400), costs: 3, costsTo: '2027-02-28', digits: 2 };
export const budgetOf = (more: Partial<BudgetTotals> = {}): NonNullable<HealthSeen['budget']> => ({ forecast: budgetForecast({ ...TOTALS, ...more }), money: { currency: 'SAR', digits: 2 } });

const named = (names: readonly string[]) => names.map((name, i) => ({ id: `${i} ${name}`, name }));
const risk = (title: string, more: Partial<NonNullable<RingRecords['risks']>[number]> = {}): NonNullable<RingRecords['risks']>[number] => ({ id: title, title, open: true, needsAttention: false, ownerOnProject: true, hasResponse: true, reviewOn: '2027-04-01', ...more });

export const RECORDS: RingRecords = {
  today: TODAY,
  decisions: [{ id: 'd1', question: 'Which map service the portal uses', status: 'decided', decideBy: '2027-02-10', raisedOn: '2027-01-20', addressedTo: null }],
  requests: [],
  deliverables: ['Solution design document', 'Release for user acceptance testing', 'Production release', 'Training materials', 'Operations handbook'].map((name) => ({ id: name, name, criteria: 0 })),
  qualityChecks: [],
  contractDates: DATES,
  criticalPath: ['prototype', 'golive'],
  commitments: [{ taskId: 'prototype', name: 'UX design and clickable prototype', done: false, late: false, due: '2027-03-21', otherDue: null, owners: [{ name: 'Dana Sabbagh', confidence: 'at_risk', on: '2027-03-04' }] }],
  forecast: PACE,
  dependencies: [{ id: 'dep', title: 'Hosting approval from Qamar', open: true, neededBy: '2027-03-15' }],
  duties: null,
  lines: [{ id: 'l1', name: 'Design', plannedMinor: sar(480_000), spentMinor: sar(288_000) }],
  budget: budgetOf().forecast,
  acceptances: [],
  payments: [],
  reports: { rules: 0, late: [] },
  owedToClient: [{ taskId: 'design', name: 'Solution design accepted', late: true, due: '2027-03-07', otherDue: null, reasons: ['overdue'] }],
  communication: { items: 4, unreached: named(['Qamar Health Cluster', 'Bayan Hosting']) },
  partiesQuiet: [{ id: '0 Qamar Health Cluster', name: 'Qamar Health Cluster', since: '2027-02-17' }],
  engagement: { set: 0, gaps: 0 },
  overCapacity: 2,
  tasks: { count: 24, unassigned: [] },
  accountability: { rows: 0, gaps: [] },
  risks: [risk('The production environment is late because hosting is not approved.', { reviewOn: null }), risk('Integration slips while test environments are unavailable.', { reviewOn: null, hasResponse: false })],
  assumptions: [
    { id: 'a1', title: 'The client names its sponsor and single point of contact on time.', open: true, verifyBy: '2027-01-10' },
    { id: 'a2', title: 'Test environments of the hospital information system are available when integration starts.', open: true, verifyBy: '2027-03-01' },
  ],
  issues: null,
};

/** Nothing recorded yet. */
export const EMPTY: RingRecords = {
  ...RECORDS,
  decisions: [],
  deliverables: null,
  contractDates: [],
  criticalPath: [],
  commitments: [],
  forecast: { ...TOO_EARLY, case: 'no_schedule', key: null, contract: null, earliest: null, remaining: null, baselineSavedOn: null, finish: null, against: null },
  dependencies: null,
  lines: [],
  budget: null,
  owedToClient: [],
  communication: { items: 0, unreached: [] },
  partiesQuiet: null,
  overCapacity: null,
  tasks: { count: 0, unassigned: [] },
  risks: null,
  assumptions: null,
};

const STARTS = ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04', '2027-04-11', '2027-04-18', '2027-04-25'];
export const loadOf = (people: readonly { id: string; name: string; days: readonly number[]; party?: Load['people'][number]['partyKind'] }[], line: (week: number) => number = () => 5): Pick<Load, 'weeks' | 'people'> => ({
  weeks: STARTS.map((start, i) => ({ start, end: new Date(Date.parse(`${start}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10), workdays: line(i) })),
  people: people.map(({ id, name, days, party = 'internal' }) => ({
    personId: id,
    name,
    roleTitle: null,
    partyName: '',
    partyKind: party,
    cells: days.map((assignedDays, i) => ({ assignedDays, capacityDays: line(i), waitingDays: 0, percent: Math.round((assignedDays / line(i)) * 100), peakPercent: 100, taskIds: [] })),
  })),
});
export const LOAD = loadOf([
  { id: 'yousef', name: 'Yousef Karim', days: [5, 5, 5, 5, 5, 5, 5, 1] },
  { id: 'sami', name: 'Sami Odeh', days: [10, 10, 6, 5, 5, 5, 5, 1] },
  { id: 'tariq', name: 'Tariq Habib', days: [5, 9, 10, 10, 10, 6, 5, 1] },
  { id: 'dana', name: 'Dana Sabbagh', days: [5, 5, 9, 5, 0, 0, 0, 0] },
]);

export const OUTSIDE: Outside = { approach: 'step_by_step', n: 1 };
export const PAST: Outside = { approach: 'step_by_step', n: 5, late: 3, min: 12, max: 64 };

/** The rings come from the records, so what the page says and what it draws are one. */
export function seenOf(records: Partial<RingRecords> = {}, { agile = null, ...more }: Partial<HealthSeen> & { agile?: AgileRingRecords | null } = {}): HealthSeen {
  const all = { ...RECORDS, ...(more.forecast ? { forecast: { ...more.forecast, finish: more.forecast.likely ?? more.forecast.earliest } } : {}), ...(more.budget !== undefined ? { budget: more.budget?.forecast ?? null } : {}), ...records };
  return {
    today: TODAY,
    running: true,
    archived: false,
    money: { currency: 'SAR', digits: 2 },
    rings: agile ? healthRingsWithSprints(all, agile) : healthRings(all),
    forecast: { ...PACE, chances: FIVE },
    outside: OUTSIDE,
    budget: all.budget ? { forecast: all.budget, money: { currency: 'SAR', digits: 2 } } : null,
    releases: [],
    load: LOAD,
    ...more,
  };
}
export const empty = (): HealthSeen => seenOf(EMPTY, { forecast: { ...PACE, ...EMPTY.forecast }, load: null });

/* ---------------------------------------------------------------- work in sprints */

const release = (number: number, name: string, milestone: { id: string; name: string; due: string }, likely: string | null, rest: number): ReleaseCard => ({
  id: `r${number}`,
  number,
  name,
  milestone: { ...milestone, source: null },
  chart: { points: [], doneAxis: [] },
  forecast: { releaseId: `r${number}`, number, name, milestoneId: milestone.id, plannedOn: milestone.due, deliveredOn: null, case: likely ? 'forecast' : 'nothing_done', unit: 'points', unestimated: 0, scope: rest + 40, done: 40, leftWithBefore: rest, perSprint: likely ? 21.3 : 0, lastThree: likely ? [18, 22, 24] : [0, 0, 0], sprintsNeeded: likely ? Math.ceil(rest / 21.3) : null, likely },
}) as unknown as ReleaseCard;
export const RELEASES = [release(1, 'Appointments', { id: 'uat', name: 'Release for user acceptance testing', due: '2027-06-15' }, '2027-07-04', 84), release(2, 'Results and messages', { id: 'golive', name: 'Go-live', due: '2027-08-31' }, '2027-08-15', 120)];
export const SPRINTS: AgileRingRecords = {
  releases: RELEASES.map(({ forecast, milestone }) => ({ forecast, due: milestone!.due, source: null })),
  closedSprints: 6,
  unanswered: [{ id: 'i1', name: 'Reschedule an appointment' }],
  activeSprint: true,
  withoutCriteria: [],
  overLimit: [{ id: 'c2', name: 'In review', count: 6, limit: 4 }],
  unrecorded: [{ id: 's5', number: 5, review: true, retrospective: false }],
};
export const SPRINT_FORECAST: Forecast = {
  ...PACE,
  likely: '2027-09-29',
  latest: '2027-09-29',
  pace: null,
  needed: null,
  against: against('2027-09-29'),
  agile: { method: 'sprints', releases: RELEASES.map(({ forecast }) => forecast), tooEarly: [], stepPace: null } as unknown as NonNullable<ForecastView['agile']>,
  releaseChances: RELEASES.map((one, i) => ({ releaseId: one.id, case: 'chances', cadence: 'sprints', k: 6, m: i ? 5 : 2, due: one.milestone!.due, slowest: i ? '2027-09-12' : '2027-08-01', slowestBeyond: false, nothing: 0, periods: [] })),
};
/** Part of the work in sprints and part of it step by step: the releases decide the dates, and so does the pace of the steps. */
export const MIXED_FORECAST: Forecast = { ...SPRINT_FORECAST, pace: { doneDays: 21, plannedDays: 30, value: 0.7 }, agile: { ...SPRINT_FORECAST.agile!, method: 'mixed' } };
export const RELEASES_EARLY: ReleaseCard[] = RELEASES.map((one) => ({ ...one, forecast: { ...one.forecast, case: 'too_early', perSprint: null, sprintsNeeded: null, likely: null } }));
/** Neither the sprints nor the steps have gone on for long enough to say anything of the rest. */
export const MIXED_EARLY: Forecast = { ...MIXED_FORECAST, case: 'too_early', likely: null, latest: null, pace: null, releaseChances: [], agile: { ...MIXED_FORECAST.agile!, releases: RELEASES_EARLY.map(({ forecast }) => forecast), tooEarly: ['releases', 'pace'] } };
