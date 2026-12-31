import FactsPage from '@/contract/facts/FactsPage';
import { as, counts, inFigures, leavesOpen, noDeputy, noneRead, said, state, type Said } from '../answers/contract';
import { onceAsked, Refused, served, type Answers } from '../served';

type Facts = Said['reading.items'];
const page = (over: { [K in keyof Said]?: Said[K] | Refused | undefined } & Answers = {}, params?: Record<string, string>) => served({ at: '/plan/documents/review', ...(params ? { params } : {}), answers: { ...said, ...over } }, FactsPage);

const facts = said['reading.items'];
const waiting = (f: Facts[number]) => ({ ...f, reviewStatus: 'proposed' as const, reviewedOn: null, note: null });
const read = (all: Facts, over: Partial<Said['reading.state']> = {}) => {
  const of = (is: string) => all.filter((f) => f.reviewStatus === is).length;
  return { 'reading.items': all, 'reading.state': { ...state, counts: { ...counts, proposed: of('proposed'), confirmed: of('confirmed'), corrected: of('corrected'), rejected: of('rejected') }, ...over } };
};
/** As the reading came: nobody has checked anything, and one date isn't in the words it was read from. */
const misread = facts.findIndex((x) => x.kind === 'milestone') + 2;
const all = facts.map((f, i): Facts[number] => (i === misread ? ({ ...waiting(f), fields: { ...f.fields, date: '2027-01-18' }, needsConfirmation: 'date_not_in_quote' } as Facts[number]) : { ...waiting(f), needsConfirmation: null }));
/** Half of it checked, one left out and one changed. */
const some = facts.map((f, i): Facts[number] => (i % 2 ? waiting(f) : i === 8 ? { ...f, reviewStatus: 'rejected', rejectionReason: 'duplicate', note: 'The annex says it with its date.' } : i === 14 ? { ...f, reviewStatus: 'corrected', extractedFields: { ...f.fields, date: '2027-03-21' } as Facts[number]['fields'] } : f));
const long = 'Release of the patient portal for user acceptance testing at every hospital and clinic of the cluster, with the hospital information system connected and every reported severity 1 defect closed';
const many = [0, 1, 2, 3].flatMap((n) => all.map((f) => ({ ...f, id: `${f.id}${n}`, ...(n === 1 && f.kind === 'milestone' ? { fields: { ...f.fields, title: long } } : {}) }))) as Facts;

/** What is said of a fact stands, as it does on the server, so the page can be worked through to its end. A fact takes it at the version it stands at and no other. */
const keeps = (first: Facts) => {
  let now: Facts = first.map((f) => ({ ...f, version: f.reviewStatus === 'proposed' ? 1 : 2 }));
  const is = { confirm: 'confirmed', correct: 'corrected', reject: 'rejected', reopen: 'proposed' } as const;
  return {
    ...read(now),
    'reading.items': () => now,
    'reading.state': () => read(now)['reading.state'],
    'reading.review': ({ itemId, version, action, reason, fields }: { itemId: string; version: number; action: keyof typeof is; reason?: string; fields?: Facts[number]['fields'] }) => {
      if (now.find((f) => f.id === itemId)?.version !== version) return new Refused('changedElsewhere', 409);
      now = now.map((f) => (f.id === itemId ? { ...f, ...(fields ? { fields } : {}), reviewStatus: is[action], rejectionReason: reason ?? null, reviewedOn: action === 'reopen' ? null : '2027-03-10', version: f.version + 1 } : f)) as Facts;
      return { version: version + 1 };
    },
  } as unknown as Parameters<typeof page>[0];
};

/** The answer to a fact that was changed waits to be let through: it is refused once, and then taken. */
const refusedOnce = (): Answers => {
  let asked = 0;
  return { 'reading.review': onceAsked(() => ((asked += 1) === 1 ? new Refused('INTERNAL_SERVER_ERROR') : { version: 3 })) };
};

/** Two that the manager wrote down themselves, and a third that the contract was then found to say in its own words. */
const byHand = facts.map((f, i): Facts[number] => {
  const mine = facts.filter((x) => x.kind === f.kind).indexOf(f);
  if (f.kind === 'deliverable' && mine === 0) return { ...f, origin: 'manual', citations: [], added: { by: 'Layla Haddad', on: '2027-03-04' } } as Facts[number];
  if (f.kind === 'deliverable' && mine === 1) return { ...f, origin: 'manual', added: { by: 'Omar Saleh', on: '2027-03-05' } } as Facts[number];
  if (f.kind === 'deliverable' && mine === 2) return { ...waiting(f), sameAs: facts[i - 2]!.id } as Facts[number];
  return f;
});

export default {
  toCheck: page(read(all)),
  /** Two of the days are in figures that can be read two ways. */
  open: page({ ...read(inFigures(all)), 'reading.written': leavesOpen(said['reading.written']) }),
  /** What is pressed is kept. */
  kept: page(keeps(all)),
  /** The same, where some of it was checked before. */
  goesOn: page(keeps(some)),
  some: page(read(some)),
  checked: page(read(facts)),
  checkedLate: page({ ...read(facts), ...refusedOnce() }),
  /** What was added by hand stands among what was read, with who and when. */
  byHand: page(read(byHand)),
  many: page(read(many)),
  /** Answers were given, and Deputy reads the files once more. */
  again: page({ ...read(some), ...read(some, { run: { ...state.run!, status: 'running', step: 'extract' } }) }),
  unread: page({ 'reading.items': [], 'reading.state': noneRead }),
  noReader: page({ 'reading.items': [], 'reading.state': { ...noneRead, ai: noDeputy } }),
  reading: page({ 'reading.items': [], 'reading.state': { ...noneRead, run: { ...state.run!, status: 'running', step: 'extract' } } }),
  /** They can be checked while the rest of the first reading goes on. */
  found: page(read(all, { stands: false, run: { ...state.run!, status: 'running', step: 'issues' } })),
  /** It stopped after them, and goes on from there. */
  partly: page(read(some, { stopped: 'issues', run: { ...state.run!, step: 'issues', errorCode: 'unavailable' } })),
  stopped: page({ 'reading.items': [], 'reading.state': { ...noneRead, run: { ...state.run!, status: 'failed', errorCode: 'unavailable' } } }),
  nothing: page({ 'reading.items': [], 'reading.state': { ...state, counts: { ...counts, proposed: 0, confirmed: 0 } } }),
  none: page({ 'projects.documents': [], 'reading.items': [], 'reading.state': { ...noneRead, documents: { parsed: 0, pending: 0 } } }),
  archived: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }), ...read(some) }),
  notShared: page(as({ myRole: 'team' })),
  loading: page({ 'reading.items': undefined }),
  failed: page({ 'reading.items': new Refused('INTERNAL_SERVER_ERROR') }),
};
