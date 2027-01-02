import { OutgoingPage } from '@/living/outgoing/OutgoingPage';
import { around, inBoth, pages, peopleOfSalma, readOn, wordRequest, type Managed } from '../answers/outgoing';
import { lab, portal } from '../answers/documents';
import { Refused, served, type Answers } from '../served';

const { draft, approved, sent, due, paid, golive, signed, salma, change } = pages;
const page = (answers: Answers) => served({ at: '/plan/documents/outgoing/r1', params: { id: 'r1' }, answers: { ...around, ...answers } }, () => <OutgoingPage id="r1" />);
const as = (over: Partial<(typeof portal)['projects.list'][number]>) => ({ 'projects.list': portal['projects.list'].map((p) => ({ ...p, ...over })) });
const actions = (of: Managed, over: Partial<Managed['actions']>) => ({ ...of.actions, ...over });
const nothing: Managed['actions'] = { edit: false, composeAgain: false, approve: false, reopen: false, cancel: false, markSent: false, invoiceReceived: false, outcome: false, correct: { invoice: false, paid: false }, export: false };
const cancelled = { status: 'cancelled', actions: nothing } satisfies Partial<Managed>;
const source = (state: 'changed' | 'gone', under: 'basis' | 'due') => ({ sources: draft.en.sources.map((s) => (s.under === under ? { ...s, state } : s)) });

const NOTE = 'Kindly send the payment advice to our finance team, and tell us if anything is missing from this request.';
const withNote = (of: typeof draft, words: string) => {
  const one = (l: 'en' | 'ar'): Managed => {
    const { doc } = of[l];
    const end = doc.sections.length - 1;
    return { ...of[l], note: words, doc: { ...doc, sections: words ? [...doc.sections.slice(0, end), { key: 'note', heading: l === 'en' ? 'Note' : 'ملاحظة', blocks: [{ type: 'paragraph', text: words, sources: null }] }, ...doc.sections.slice(end)] : doc.sections } };
  };
  return { en: one('en'), ar: one('ar') };
};
const twoSums = { methodChoice: { percent: 10, percentage: '48000000', amount: '45000000', digits: 2, currency: 'SAR', chosen: null } } as unknown as Partial<Managed>;

/** One that a milestone released, before it is approved. The one above is for a day of the contract, and names no milestone. */
const ofMilestone = (over: Partial<Managed>): typeof draft => {
  const one = (l: 'en' | 'ar'): Managed => {
    const { status, actions, version, approvedOn, sentOn } = draft[l];
    return { ...golive[l], status, actions, version, approvedOn, sentOn, head: { ...golive[l].head, status: draft[l].head.status }, ...over };
  };
  return { en: one('en'), ar: one('ar') };
};

/** The whole course of one request: what is pressed is kept, as the server would. */
const course = (): Answers => {
  let at: typeof draft = draft;
  let over: Partial<Managed> = {};
  const to = (next: typeof draft, more: Partial<Managed> = {}) => {
    at = next;
    over = more;
    return { version: next.en.version, dueOn: due.en.dueOn, dueNonWorking: true, ok: true };
  };
  return {
    'outgoing.get': ({ language }: { language?: 'en' | 'ar' }) => ({ ...at[language ?? 'en'], language: 'en', ...over }),
    'outgoing.edit': ({ patch }: { patch: { note?: string; title?: string } }) => to(patch.note === undefined ? at : withNote(draft, patch.note), patch.title ? { title: patch.title } : {}),
    'outgoing.composeAgain': () => to(draft),
    'outgoing.approve': () => to(approved),
    'outgoing.reopen': () => to(draft),
    'outgoing.cancel': () => to(draft, cancelled),
    'outgoing.text': { text: 'Payment request 1' },
    'outgoing.exportLink': { url: '#', filename: 'request.pdf' },
    'outgoing.markSent': ({ share }: { share: Managed['readers'] }) => to(sent, { readers: share }),
    'outgoing.invoiceReceived': () => to(due),
    'outgoing.outcome': () => to(paid),
  };
};

export default {
  /** Worked out from the contract, for the project manager to approve. */
  draft: page(inBoth(draft)),
  /** Pressing goes all the way: approve it, take it, mark it as sent, the invoice, the payment. */
  course: page(course()),
  noted: page(inBoth(withNote(draft, NOTE))),
  /** Nothing that is written by hand is kept. */
  lost: page({ ...inBoth(draft), 'outgoing.edit': new Refused('INTERNAL_SERVER_ERROR') }),
  /** The co-manager prepares it. Approving it is the project manager's. */
  coManager: page({ ...as({ myRole: 'co_manager' }), ...inBoth(draft, { actions: actions(draft.en, { approve: false, cancel: false }) }) }),
  coManagerSums: page({ ...as({ myRole: 'co_manager' }), ...inBoth(draft, { ...twoSums, actions: actions(draft.en, { approve: false, cancel: false }) }) }),
  /** What must be settled before it is approved. */
  twoSums: page(inBoth(draft, twoSums)),
  changed: page(inBoth(draft, source('changed', 'basis'))),
  /** The milestone got another name in the plan since the draft was made. */
  renamed: page(inBoth(ofMilestone({ renamed: 'The app is live for patients' }))),
  gone: page(inBoth(draft, { ...source('gone', 'due'), ...twoSums })),
  approved: page(inBoth(approved)),
  approvedByCo: page({ ...as({ myRole: 'co_manager' }), ...inBoth(approved, { actions: actions(approved.en, { markSent: false, reopen: false, cancel: false }) }) }),
  /** A week after the approval, the days since then are offered. */
  later: page(inBoth(approved, { today: '2027-03-17' })),
  /** Something under it changed after it was approved, so it can't go out. */
  stale: page(inBoth(approved, { ...source('changed', 'basis'), actions: actions(approved.en, { markSent: false, export: false }) })),
  sent: page(inBoth(sent, { readers: ['team', 'sponsor'] })),
  due: page(inBoth(due, { today: '2027-03-29' })),
  late: page(inBoth(due, { today: '2027-04-28' })),
  paid: page(inBoth(paid, { today: '2027-04-20', outcomeOn: '2027-04-19' })),
  /** Released by a milestone, with a term that the client never got an invoice for. */
  golive: page(inBoth(golive)),
  signed: page(inBoth(signed)),
  /** Whether a signed copy was added couldn't be asked. */
  signedLost: page({ ...inBoth(sent), 'archive.items': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  /** Cancelled: a new one is drafted from the delivery or from the day that was given, by the project manager, unless another took its place. */
  cancelled: page({ ...inBoth(draft, { ...cancelled, instead: { request: null, delivery: { acceptanceId: 'a1', cancelled: 1, problem: null, choice: null }, event: null } }), 'payments.fromAcceptance': { ok: true, id: 'r2' } }),
  cancelledSums: page(inBoth(draft, { ...cancelled, instead: { request: null, delivery: { acceptanceId: 'a1', cancelled: 1, problem: 'choose_method', choice: twoSums.methodChoice! }, event: null } })),
  cancelledDay: page({ ...inBoth(draft, { ...cancelled, instead: { request: null, delivery: null, event: { factId: 'f1', trigger: 'Signature', on: '2026-12-01', note: 'The agreement was signed.', signed: { made: { on: '2026-12-01', clause: null }, starts: { on: '2027-01-10', clause: '3.1' } } } } }), 'payments.fromEvent': { ok: true, id: 'r2' } }),
  cancelledReplaced: page(inBoth(draft, { ...cancelled, instead: { request: { id: 'r2', sequence: 2 }, delivery: null, event: null } })),
  archived: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }), ...inBoth(sent) }),
  longName: page(inBoth(draft, { title: 'Payment request for the acceptance of the integration with the hospital information systems of every site of the cluster' })),
  /** The client's own representative reads what was sent. */
  client: page({ ...as({ myRole: 'client_rep' }), ...inBoth(salma, readOn), 'projects.people': peopleOfSalma }),
  /** A change request that was sent and came back signed, to someone who reads it. */
  change: page({ ...as({ myRole: 'client_rep' }), ...inBoth(change, { ...readOn, outcome: 'signed', outcomeOn: '2026-10-22' }), 'projects.people': peopleOfSalma, 'archive.items': { ...lab['archive.items'], items: lab['archive.items'].items.slice(0, 1).map((i) => ({ ...i, id: 'f1', type: 'file' as const, subKind: 'signed_copy' as const, linkedId: 'r1' })) } }),
  /** A request for word, which Not heard yet approves and sends: a manager reads it before that, and the client after. */
  word: page(inBoth(wordRequest('draft'))),
  wordSent: page({ ...as({ myRole: 'client_rep' }), ...inBoth(wordRequest('sent')), 'projects.people': peopleOfSalma }),
  loading: page({}),
  failed: page({ 'outgoing.get': new Refused('INTERNAL_SERVER_ERROR') }),
  notShared: page({ 'outgoing.get': new Refused('notFound', 404) }),
};
