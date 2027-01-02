import ContractPage from '@/contract/ContractPage';
import { as, closed, confirmed, counts, dates, days, leavesOpen, noDeputy, noneRead, said, setup, state, view, type Said } from '../answers/contract';
import { Refused, served, type Answers } from '../served';

const page = (over: { [K in keyof Said]?: Said[K] | Refused | undefined } & Answers = {}) => served({ at: '/plan/contract', answers: { ...said, ...over } }, ContractPage);

const long = 'Release of the patient portal for user acceptance testing at every hospital and clinic of the cluster';
const later = dates.groups.later;
/** A calendar with four dates to each of its own, a long name among them, and three times the promises. */
const many = {
  'dates.view': {
    ...dates,
    toSet: dates.toSet * 3,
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

/** The server keeps the first promise's date and refuses the second. */
const second = (): Answers => {
  let saves = 0;
  return { 'dates.save': () => ((saves += 1) === 2 ? new Refused('INTERNAL_SERVER_ERROR') : { id: `rule${saves}`, version: 1 }), 'dates.stop': {} };
};

/** A project whose contract isn't here: what is agreed was written down by hand. */
const kept = {
  ...closed,
  'projects.documents': [],
  'reading.findings': [],
  'reading.questions': [],
  'reading.written': { days: [], hijri: [], open: [] },
  'reading.state': { ...noneRead, ai: noDeputy, counts: { ...counts, proposed: 0, confirmed: 3, corrected: 0, rejected: 0, findingsOpen: 0, questionsOpen: 0 } },
  'contract.propose': { ...said['contract.propose'], fees: [], vat: [], paymentPeriods: [] },
};
/** The one date of the testing release, once somebody has said which of the two counts. */
const agreed = { ...confirmed['dates.view'], groups: { ...dates.groups, later: later.map((row) => (row.occurrence?.candidates ? { ...row, occurrence: { ...row.occurrence, candidates: null } } : row)) } } as Said['dates.view'];
const four = confirmed['contract.setup'].setup!;

export default {
  /** Four points open, the facts checked, and nothing confirmed for a payment request. */
  points: page(),
  /** One point that no clause gives an answer to: a person writes what was agreed. */
  ownWords: page({ 'matters.questions': { ...said['matters.questions'], questions: said['matters.questions'].questions.slice(0, 1).map((q) => ({ ...q, options: null, dated: null })) } }),
  /** Two points settled and the others open, one of which was asked and has no answer yet. */
  partSettled: page({
    'reading.questions': closed['reading.questions'].slice(0, 2),
    'reading.findings': closed['reading.findings'].slice(0, 2),
    'matters.questions': {
      ...said['matters.questions'],
      questions: said['matters.questions'].questions.slice(2).map((q) => (q.question ? { ...q, question: { ...q.question, said: { words: 'Not yet.', by: 'Layla Haddad', on: '2027-03-09' } } } : q)),
    },
  }),
  /** Nothing is open, and what payment requests rest on is confirmed. */
  settled: page({ ...closed, ...confirmed, 'dates.view': agreed }),
  many: page(many),
  undating: page({ ...closed, ...confirmed, ...second() }),
  /** A milestone delivered and waiting for its party is neither late nor done. */
  delivered: page({ ...closed, ...confirmed, ...delivered }),
  /** A share that a delivery releases: accepted with its request cancelled, the next one still with the client. */
  released: page({
    ...closed,
    ...confirmed,
    'contractPage.view': {
      ...view,
      shares: view.shares.map((s, i) => (i === 1 ? { ...s, delivery: { unrequested: { acceptanceId: 'a1', cancelled: 1, problem: null, choice: null } } } : i === 2 ? { ...s, delivery: { unrequested: null } } : s)),
    },
  }),
  none: page({ 'projects.documents': [], 'reading.state': noneRead }),
  /** Nobody has read it, and it speaks with its own dates. */
  unread: page({ 'reading.state': noneRead }),
  /** What the contract gives for the four is still on its way, or didn't come: nothing stands where it can be confirmed. */
  asking: page({ 'contract.propose': undefined }),
  notAsked: page({ 'contract.propose': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  /** The dates that it writes didn't come: the page says so, and stands. */
  notWritten: page({ 'reading.state': noneRead, 'reading.written': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  /** Two of its days can be read two ways, and one is a month without a day. */
  open: page({ 'reading.state': { ...noneRead, ai: noDeputy }, 'reading.written': leavesOpen(said['reading.written']) }),
  /** The same once some of it was kept. */
  keptOpen: page({
    'reading.findings': [],
    'reading.questions': [],
    'matters.questions': closed['matters.questions'],
    'reading.state': { ...noneRead, ai: noDeputy, counts: { ...counts, proposed: 0, confirmed: 2, corrected: 0, rejected: 0, findingsOpen: 0, questionsOpen: 0 } },
    'reading.written': leavesOpen(said['reading.written']),
  }),
  /** Nobody to read with: its dates are gone through by hand. */
  noReader: page({ 'reading.state': { ...noneRead, ai: noDeputy } }),
  /** Some of them were kept, and nobody has looked for what the contract leaves out. */
  byHand: page({
    'reading.findings': [],
    'reading.questions': [],
    'matters.questions': closed['matters.questions'],
    'reading.state': { ...noneRead, ai: noDeputy, counts: { ...counts, proposed: 0, confirmed: 4, corrected: 0, rejected: 0, findingsOpen: 0, questionsOpen: 0 } },
    'reading.written': { ...days, days: days.days.map((d, i) => (i < 4 ? { ...d, said: 'kept' as const } : d)) },
  }),
  /** The contract itself isn't here, and nothing is written down of what payment requests rest on. */
  handKept: page(kept),
  handConfirmed: page({
    ...kept,
    ...confirmed,
    'contract.setup': { ...confirmed['contract.setup'], setup: { ...four, fee: { ...four.fee!, quote: null }, vat: { ...four.vat, quote: null }, payment: { ...four.payment!, clause: null, unit: 'working_days', quote: null }, confirmed: { by: 'Layla Haddad', on: '2027-03-04' } } } as Said['contract.setup'],
  }),
  /** The file has just come: its words are being taken out of it, then its dates stand while Deputy looks for the rest. */
  arriving: page({ 'reading.state': { ...noneRead, documents: { parsed: 0, pending: 1 } }, 'reading.written': { days: [], hijri: [], open: [] } }),
  reading: page({ 'reading.state': { ...noneRead, run: { ...state.run!, status: 'running', step: 'extract' } } }),
  /** Its facts are found and can be checked, while the rest of the reading goes on. */
  found: page({ 'reading.state': { ...noneRead, run: { ...state.run!, status: 'running', step: 'issues' }, counts: { ...counts, proposed: 33, confirmed: 0, findingsOpen: 0, questionsOpen: 0 } } }),
  asks: page({ 'reading.state': { ...noneRead, run: { ...state.run!, status: 'running', step: 'questions' }, counts: { ...counts, proposed: 33, confirmed: 0, findingsOpen: 4, questionsOpen: 0 } } }),
  stopped: page({ 'reading.state': { ...noneRead, run: { ...state.run!, status: 'failed', step: 'extract', errorCode: 'unavailable' } } }),
  /** It stopped after its facts were found: they are kept, and it goes on from there. */
  partly: page({ ...closed, 'reading.state': { ...state, stopped: 'issues', run: { ...state.run!, step: 'issues', errorCode: 'unavailable' }, counts: { ...counts, proposed: 33, confirmed: 0, findingsOpen: 0, questionsOpen: 0 } } }),
  partlyChecked: page({ ...closed, ...confirmed, 'reading.state': { ...state, stopped: 'questions', run: { ...state.run!, step: 'questions', errorCode: 'refused' } } }),
  /** A second reading takes nothing away while it runs. */
  again: page({ 'reading.state': { ...state, run: { ...state.run!, status: 'running', step: 'extract' } } }),
  /** Dates in the Hijri calendar are said and never converted. */
  hijri: page({ 'reading.state': noneRead, 'reading.written': { days: days.days.slice(0, 5), hijri: days.days.slice(5, 7).flatMap((d) => d.places.slice(0, 1)), open: [] } }),
  facts: page({ 'reading.state': { ...state, counts: { ...counts, proposed: 33, confirmed: 0 } } }),
  /** The co-manager settles points, and only reads what the project manager confirms. */
  coManager: page({ ...as({ myRole: 'co_manager' }), 'contract.setup': { ...setup, canConfirm: false }, 'dates.view': { ...dates, isProjectManager: false } }),
  finished: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }), ...closed, ...confirmed }),
  finishedOpen: page(as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' })),
  notShared: page(as({ myRole: 'team' })),
  loading: page({ 'dates.view': undefined }),
  failed: page({ 'contractPage.view': new Refused('INTERNAL_SERVER_ERROR') }),
};
