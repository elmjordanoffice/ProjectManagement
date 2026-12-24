import ContractPage from '@/contract/ContractPage';
import { as, closed, confirmed, counts, dates, said, setup, state, view, type Said } from '../answers/contract';
import { Refused, served, type Answers } from '../served';

const page = (over: { [K in keyof Said]?: Said[K] | Refused | undefined } & Answers = {}) => served({ at: '/plan/contract', answers: { ...said, ...over } }, ContractPage);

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

/** The design was delivered on the day, three days after its date, and waits for the client: it is no longer among what has passed. */
const delivered = {
  'dates.view': {
    ...dates,
    groups: {
      ...dates.groups,
      passed: [],
      earlier: [...dates.groups.earlier, ...dates.groups.passed.map((row) => ({ ...row, group: 'earlier' as const, occurrence: { ...row.occurrence!, state: 'marked' as const, delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' as const } } }))],
    },
  },
};

export default {
  /** Four points open, the facts checked, and nothing confirmed for a payment request. */
  points: page(),
  /** Nothing is open, and what payment requests rest on is confirmed. */
  settled: page({ ...closed, ...confirmed }),
  many: page(many),
  /** A milestone delivered and waiting for its party is neither late nor done. */
  delivered: page({ ...closed, ...confirmed, ...delivered }),
  none: page({ 'projects.documents': [], 'reading.state': { ...state, run: null, counts: null } }),
  unread: page({ 'reading.state': { ...state, run: null, counts: null } }),
  /** What the contract gives for the four is still on its way, or didn't come: nothing stands where it can be confirmed. */
  asking: page({ 'contract.propose': undefined }),
  notAsked: page({ 'contract.propose': new Refused('INTERNAL_SERVER_ERROR', 500) }),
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
