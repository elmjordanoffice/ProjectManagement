import { benefitState, duePeriods, measuredValues, startingValue, type BenefitFacts, type BenefitMeasure, type BenefitValue, type BenefitVerdictKey } from '@almodeer/domain';
import type { Entry } from '../../registers/data';
import type { BenefitItem, BenefitPage, ImportsData } from '../data';
import type { Answerer, BenefitRow } from '../contract';

/** The lab results app's benefits after go-live, worked out as the server works them out: for the tests, and to look at their pages. */

export const TODAY = '2027-03-10';
/** Delivered on 28 October and accepted on 3 November, which is what measuring starts from. */
const LIVE = '2026-11-03';
const WENT_LIVE: BenefitItem['start'] = { kind: 'go_live', on: '2026-10-28' };
const GO_LIVE = 'go-live';

export const PEOPLE: Answerer[] = [
  { id: 'hana', name: 'Hana Aziz', role: 'Project manager', party: 'Sarab Systems', me: true },
  { id: 'omar', name: 'Omar Saleh', role: 'Sponsor', party: 'Sarab Systems', me: false },
  { id: 'layla', name: 'Layla Rahman', role: 'Delivery lead', party: 'Sarab Systems', me: false },
];
const nameOf = (id: string | null) => PEOPLE.find((one) => one.id === id)?.name ?? null;

type Value = [on: string, value: string, over?: Partial<BenefitValue>];
export interface BenefitGiven {
  id: string;
  title: string;
  owner?: string | null;
  measure?: BenefitMeasure;
  /** Its words, as the register holds them. */
  words?: Partial<BenefitItem['words']>;
  targetDate?: string | null;
  start?: BenefitItem['start'];
  startedOn?: string | null;
  before?: Value | null;
  values?: readonly Value[];
  verdict?: { verdict: BenefitVerdictKey; on: string; reason: string | null } | null;
  restsOn?: readonly string[];
  clauses?: readonly string[];
  sharing?: BenefitItem['sharing'];
  canRecord?: boolean;
}

export function benefit(of: BenefitGiven, today = TODAY): BenefitRow {
  const { measure = {}, targetDate = null, startedOn = LIVE, start = startedOn ? WENT_LIVE : { kind: 'go_live' }, before = null, verdict = null, owner = 'omar' } = of;
  const fact = (kind: BenefitValue['kind'], [on, value, over]: Value, i: number): BenefitValue => ({ id: `${of.id}-${kind}-${i}`, kind, for: on, value, source: 'typed', importId: null, replacesId: null, withdrawn: false, ...over });
  const values = [...(before ? [fact('starting', before, 0)] : []), ...(of.values ?? []).map((value, i) => fact('value', value, i))];
  const ready = measure.every !== undefined;
  const facts: BenefitFacts = { measure, targetDate, startedOn: ready ? startedOn : null, values, verdict };
  const { key, reading } = benefitState(facts, today);
  const measured = measuredValues(facts);
  const plain = (value: BenefitValue | null | undefined) => (value ? { for: value.for, value: value.value } : null);
  return {
    id: of.id,
    label: of.id,
    title: of.title,
    owner: owner ? { id: owner, name: nameOf(owner) ?? owner, onProject: true } : null,
    sharing: of.sharing ?? 'internal',
    version: 2,
    words: { measure: null, startingValue: null, target: null, ...of.words },
    targetDate,
    measure,
    measureReady: ready,
    start,
    startedOn,
    state: key,
    reading,
    baseline: plain(startingValue(values)),
    latest: plain(measured.at(-1)),
    measured: measured.map(({ id, for: on, value }) => ({ id, for: on, value })),
    due: duePeriods(facts, today),
    verdict,
    canRecord: of.canRecord ?? true,
    restsOn: of.restsOn ?? [],
    clauses: of.clauses ?? [],
    refs: [],
  };
}

const monthly = (unit: string, targetValue: number, valuesFrom: string, decimals: 0 | 1 = 0): BenefitMeasure => ({ unit, better: 'down', decimals, targetValue, measureFrom: { milestone: GO_LIVE }, every: 'month', valuesFrom });

export const CALLS: BenefitGiven = {
  id: 'B1',
  title: 'Fewer calls to clinics asking for results.',
  measure: monthly('calls a month', 1500, 'Qamar’s monthly call centre report'),
  words: { measure: 'Calls to Qamar’s clinics asking for lab results, a month.', target: '1,500 calls a month by the end of April 2027' },
  targetDate: '2027-04-30',
  before: ['2026-09-30', '4200.00'],
  values: [
    ['2026-11-30', '3900.00'],
    ['2026-12-31', '3100.00'],
    ['2027-01-31', '2600.00'],
    ['2027-02-28', '2350.00', { source: 'import', importId: 'i1' }],
  ],
};
export const SOONER: BenefitGiven = {
  id: 'B2',
  title: 'Patients see their results sooner.',
  measure: monthly('days', 2, 'the lab system’s monthly report', 1),
  words: { measure: 'Median days from the test to the patient seeing the result.', target: '2 days by the end of January 2027' },
  targetDate: '2027-01-31',
  before: ['2026-09-30', '4.00'],
  values: [
    ['2026-11-30', '2.50'],
    ['2026-12-31', '2.00'],
    ['2027-01-31', '1.80'],
  ],
  verdict: { verdict: 'realised', on: '2027-02-08', reason: 'Met its target in December and held in January.' },
  sharing: 'external_safe',
};
export const PRINTS: BenefitGiven = {
  id: 'B3',
  title: 'Clinic staff print fewer results.',
  owner: 'hana',
  measure: { ...monthly('results printed a month', 2000, 'the clinics’ print counts'), measureFrom: { date: '2027-02-01' } },
  words: { measure: 'Results printed at the clinics, a month.', target: '2,000 results printed a month by the end of June 2027' },
  targetDate: '2027-06-30',
  start: { kind: 'date', date: '2027-02-01' },
  startedOn: '2027-02-01',
  before: ['2027-01-31', '9000.00'],
  values: [['2027-02-28', '7400.00', { source: 'import', importId: 'i1' }]],
};
export const THREE = [CALLS, SOONER, PRINTS].map((one) => benefit(one));

export const IMPORTS: ImportsData = [{ id: 'i1', fileName: 'qlr-benefit-values.xlsx', read: 4, kept: 2, on: '2027-03-04', by: 'Hana Aziz', undone: null }];

const RECORDED: Record<string, { on: string; by: string }> = {
  '2026-09-30': { on: '2026-10-21', by: 'Omar Saleh' },
  '2026-11-30': { on: '2026-12-03', by: 'Omar Saleh' },
  '2026-12-31': { on: '2027-01-05', by: 'Omar Saleh' },
  '2027-01-31': { on: '2027-02-04', by: 'Omar Saleh' },
  '2027-02-28': { on: '2027-03-04', by: 'Hana Aziz' },
};

type History = BenefitPage['history'];
/** Its history as the server tells it: each value once, then its verdicts, the latest first. */
export function historyOf(of: BenefitGiven): History {
  const value = (kind: 'value' | 'starting', [on, given, over]: Value, i: number): Extract<History[number], { type: 'value' }> => {
    const { on: day, by } = RECORDED[on] ?? { on: on, by: 'Omar Saleh' };
    const imported = over?.source === 'import';
    return {
      type: 'value',
      id: `${of.id}-${kind}-${i}`,
      at: `${day}T09:00:00.000Z`,
      kind,
      for: on,
      value: given,
      source: over?.source ?? 'typed',
      fileName: imported ? 'qlr-benefit-values.xlsx' : null,
      fromWords: imported ? 'Qamar’s call centre report for February 2027' : null,
      document: null,
      note: null,
      replaces: null,
      reason: null,
      on: day,
      by,
      withdrawn: null,
      replaced: false,
    };
  };
  const verdict = of.verdict
    ? [{ type: 'verdict' as const, id: `${of.id}-verdict`, at: `${of.verdict.on}T10:00:00.000Z`, verdict: of.verdict.verdict, reason: of.verdict.reason, facts: { for: of.values?.at(-1)?.[0], value: of.values?.at(-1)?.[1], target: String(of.measure?.targetValue ?? '') } as Extract<History[number], { type: 'verdict' }>['facts'], on: of.verdict.on, by: 'Hana Aziz' }]
    : [];
  return [...(of.before ? [value('starting', of.before, 0)] : []), ...(of.values ?? []).map((one, i) => value('value', one, i)), ...verdict].sort((a, b) => b.at.localeCompare(a.at));
}

/** Its record in the register. */
export function entryOf(of: BenefitGiven, over: Partial<Entry> = {}): Entry {
  const row = benefit(of);
  return {
    id: of.id,
    kind: 'benefit',
    number: Number(of.id.slice(1)),
    label: of.id,
    title: of.title,
    description: null,
    owner: row.owner,
    named: [],
    status: 'planned',
    state: 'confirmed',
    origin: 'manager',
    why: null,
    sharing: row.sharing,
    version: 2,
    fields: { ...row.words, targetDate: row.targetDate, ...row.measure },
    refs: [],
    tags: [],
    ...over,
  } as unknown as Entry;
}
