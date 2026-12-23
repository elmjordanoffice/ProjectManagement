import ContractPage from '@/contract/ContractPage';
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/contract.json';
import set from '../answers/contractConfirmed.json';
import rules from '../answers/contractRules.json';
import { Refused, served, type Answers } from '../served';

/** What the demo project's server said on 10 March 2027, once every fact of its contract was checked. */
interface Said {
  'projects.list': AppRouterOutputs['projects']['list'];
  'projects.documents': AppRouterOutputs['projects']['documents'];
  'reading.state': AppRouterOutputs['reading']['state'];
  'reading.items': AppRouterOutputs['reading']['items'];
  'reading.findings': AppRouterOutputs['reading']['findings'];
  'reading.questions': AppRouterOutputs['reading']['questions'];
  'matters.questions': AppRouterOutputs['matters']['questions'];
  'dates.view': AppRouterOutputs['dates']['view'];
  'contract.setup': AppRouterOutputs['contract']['setup'];
  'contract.propose': AppRouterOutputs['contract']['propose'];
  'contractPage.view': AppRouterOutputs['contractPage']['view'];
}
/** What code reads in a promise's clause, and the dates a rule gives. */
const reading = {
  'dates.propose': ({ factId }: { factId: string }) => rules.proposals.find((p) => p.proposal.rule.fact.id === factId) ?? rules.proposals[0],
  'dates.preview': rules['dates.preview'],
  'dates.fromClause': ({ quote }: { quote: string }) => ({ quote, reading: { proposal: { mode: 'on_event', event: 'change_request', offset: { n: 10, unit: 'working_days', direction: 'after' } }, unread: [], conflict: null } }),
};
const said = { ...captured, ...reading } as unknown as Said & Answers;
const page = (over: { [K in keyof Said]?: Said[K] | Refused | undefined } & Answers = {}) => served({ at: '/plan/contract', answers: { ...said, ...over } }, ContractPage);

const project = said['projects.list'][0]!;
const as = (over: Partial<typeof project>) => ({ 'projects.list': [{ ...project, ...over }] });
const state = said['reading.state'];
const counts = state.counts!;
const view = said['contractPage.view'];
const dates = said['dates.view'];
const setup = said['contract.setup'];

/** What the server says once the four that payment requests rest on are confirmed. */
const confirmed = { ...(set as unknown as Pick<Said, 'contract.setup' | 'contractPage.view'>), 'dates.view': { ...dates, setupConfirmed: true } };
const closed = {
  'matters.questions': { ...said['matters.questions'], questions: [] },
  'reading.questions': said['reading.questions'].map((q, i) => ({ ...q, status: 'answered' as const, answer: ['15 June 2027 (Clause 4.3)', 'It came by email today.', 'Yes.'][i] ?? 'Yes.', answeredOn: '2027-03-10' })),
  'reading.findings': said['reading.findings'].map((f, i) => ({ ...f, status: 'resolved' as const, note: ['15 June 2027 (Clause 4.3)', 'It came by email today.', 'Yes.', 'Both: a report every two weeks, and one a month.'][i] ?? null })),
};

const long = 'Release of the patient portal for user acceptance testing at every hospital and clinic of the cluster';
const later = dates.groups.later;
/** A calendar with four dates to each of its own, a long name among them, and three times the promises. */
const many = {
  'dates.view': {
    ...dates,
    groups: {
      ...dates.groups,
      later: later.flatMap((row, i) =>
        [0, 1, 2, 3].map((n) => ({
          ...row,
          label: n === 1 ? long : row.label,
          ...(n && row.occurrence ? { occurrence: { ...row.occurrence, on: `2027-${String(4 + n + i).padStart(2, '0')}-${10 + n * 4}`, candidates: null, subject: row.occurrence.subject ? { ...row.occurrence.subject, id: `${row.occurrence.subject.id}${n}` } : null } } : {}),
        })),
      ),
    },
  } as unknown as Said['dates.view'],
  'contractPage.view': { ...view, undated: view.undated.flatMap((p) => [0, 1, 2].map((n) => ({ ...p, id: `${p.id}${n}`, label: n === 1 ? `${p.label}, in writing and to every member of the steering committee` : p.label }))) },
};

export default {
  /** Four points open, the facts checked, and nothing confirmed for a payment request. */
  points: page(),
  /** Nothing is open, and what payment requests rest on is confirmed. */
  settled: page({ ...closed, ...confirmed }),
  many: page(many),
  none: page({ 'projects.documents': [], 'reading.state': { ...state, run: null, counts: null } }),
  unread: page({ 'reading.state': { ...state, run: null, counts: null } }),
  /** This server has nobody to read with. */
  noReader: page({ 'reading.state': { ...state, ai: { available: false, reason: 'no_key' }, run: null, counts: null } }),
  reading: page({ 'reading.state': { ...state, run: { ...state.run!, status: 'running', step: 'extract' }, counts: null } }),
  stopped: page({ 'reading.state': { ...state, run: { ...state.run!, status: 'failed', errorCode: 'provider_error' }, counts: null } }),
  facts: page({ 'reading.state': { ...state, counts: { ...counts, proposed: 33, confirmed: 0 } } }),
  /** The co-manager settles points, and only reads what the project manager confirms. */
  coManager: page({ ...as({ myRole: 'co_manager' }), 'contract.setup': { ...setup, canConfirm: false }, 'dates.view': { ...dates, isProjectManager: false } }),
  finished: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }), ...closed, ...confirmed }),
  finishedOpen: page(as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' })),
  notShared: page(as({ myRole: 'team' })),
  loading: page({ 'dates.view': undefined }),
  failed: page({ 'contractPage.view': new Refused('INTERNAL_SERVER_ERROR') }),
};
