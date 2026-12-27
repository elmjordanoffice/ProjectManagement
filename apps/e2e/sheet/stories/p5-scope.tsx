import type { ReactNode } from 'react';
import type { FindClause } from '@/contract/byHand/useClause';
import { PassageList } from '@/contract/FromClause';
import { ClauseSources } from '@/registers/clauses';
import { NotLoaded, Loading } from '@/kit';
import { ChangesTable } from '@/registers/scope/ChangesTable';
import { ChangesView, type ChangesViewProps } from '@/registers/scope/ChangesView';
import { composeEdge, composeScope, type ScopeReads } from '@/registers/scope/compose';
import type { ChangesActs, ChangesSeen, ScopeActs } from '@/registers/scope/contract';
import { ReaderChecks } from '@/registers/scope/ReaderChecks';
import { ScopeFrame, type ScopeViews } from '@/registers/scope/ScopeFrame';
import { ScopeTable } from '@/registers/scope/ScopeTable';
import { ScopeView, type ScopeViewProps } from '@/registers/scope/ScopeView';
import { byHand, check, contract, dates, deliverables, deliveredWork, excusedGap, gaps, ITEMS, linked, openGap, reads, request, TEST, TITLE, TODAY } from '@/registers/scope/test/qamar';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** Scope and quality in each of its states: the deliverables, what the client asked to change, and what opens beside them. */

const facts = manager(() => ({ here: { space: 'plan', page: 'scope' } }));
const none = async () => {};
const back = async () => none;
export const ACTS: ScopeActs = {
  did: (_words, back) => () => void back(),
  add: back,
  change: back,
  takeOff: back,
  makeMilestone: back,
  useTest: back,
  linkSuggested: back,
  link: back,
  unlink: back,
  addCheck: back,
  record: none,
  confirmDrafts: none,
  setAsideDraft: none,
  excuse: back,
  unexcuse: none,
  openWork: () => {},
  exportLink: async () => ({ url: '' }),
};
const views = (view: ScopeViews['view'], offered: ScopeViews['offered'] = ['deliverables', 'changes', 'benefits']): ScopeViews => ({ offered, view, onView: () => {} });
const page = (behind: ReactNode) => whole({ facts, behind });
const scope = (more: Partial<ScopeReads> = {}, props: Partial<ScopeViewProps> = {}) => page(<ScopeView seen={composeScope(reads(more))} acts={ACTS} views={views('deliverables')} tableHref="/plan/scope?table=1" {...props} />);

const carried = (id: string, status: Parameters<typeof check>[3] = 'not_checked') => check(`test-${id}`, id, TEST, status, { criterion: TEST.slice(0, 200) });
/** Some way in: one accepted by silence, one that came back, one with a failed check, one excused, and one with nothing yet. */
const underway: Partial<ScopeReads> = {
  deliverables: deliverables({
    design: linked('design', { deliveredOn: '2027-02-20', acceptedOn: '2027-03-08', bySilence: true }),
    uat: linked('uat', { deliveredOn: '2027-03-05', reviewEnds: '2027-03-19' }),
    production: linked('production'),
    training: linked('training', { deliveredOn: '2027-03-01', reviewEnds: '2027-03-15' }),
    handbook: { suggested: null },
  }),
  checks: {
    canManage: true,
    checks: [
      check('c-1', 'design', 'Every clinical workflow has a named owner', 'passed', { evidenceNote: 'Minutes of the design review, 6 March' }),
      check('c-2', 'design', 'Reviewed by the hospital’s information security office'),
      carried('uat', 'passed'),
      check('c-3', 'uat', 'Bookings appear in the hospital system within a minute', 'passed'),
      carried('production', 'failed'),
      check('c-4', 'production', 'Restores from a backup in under an hour'),
    ],
    drafts: [
      check('d-1', 'training', 'Covers each screen that a trainer teaches', 'not_checked', { state: 'draft', origin: 'deputy' }),
      check('d-2', 'handbook', 'Names who to call for each kind of incident', 'not_checked', { state: 'draft', origin: 'deputy' }),
    ],
  },
  gaps: gaps([excusedGap('training', 'The trainers sign for them at the end of each session')], [openGap('design', 1)]),
  tasks: deliveredWork('uat', '2027-03-05').map((one) => (one.id === 'm-design' ? { ...one, status: 'done', late: false } : one)),
  deliveries: [
    { task: { id: 'm-design' }, status: 'deemed' },
    { task: { id: 'm-uat' }, status: 'delivered' },
  ],
};

const edge = composeEdge(ITEMS, dates(), [TITLE], contract);
const ASKERS = [
  { id: 'faris', name: 'Faris Nasser', party: 'Al-Qamar Health Group', side: 'client' as const },
  { id: 'layla', name: 'Layla Haddad', party: 'Rafid Digital', side: 'internal' as const },
];
const CHANGES: ChangesActs = { record: async () => ({ id: 'request-1', label: 'CR1' }), reword: none, setAssessBy: none, exportLink: async () => ({ url: '' }) };
const changes = (more: Partial<ChangesSeen> = {}, props: Partial<ChangesViewProps> = {}) =>
  page(<ChangesView seen={{ projectId: 'p-1', today: TODAY, readOnly: false, log: [], askers: ASKERS, edge, ...more }} acts={CHANGES} views={views('changes')} tableHref="/plan/scope?view=changes&table=1" {...props} />);
const ASKED = request(1, 'Can patients also book for their children?');
const done = (chosen: string, reason: string) => ({ id: 'x', status: 'decided', chosen, reason, decidedOn: '2027-02-20', version: 2 }) as never;
const LOG = [
  request(6, 'أضيفوا خيار الدفع بالتقسيط عند تجديد الوصفات', { receivedOn: '2027-03-08', assessBy: '2027-03-22' }),
  request(5, 'Show the clinic’s waiting time beside each appointment, updated every five minutes from the hospital system', { receivedOn: '2027-02-18', assessBy: '2027-03-04', from: { id: 'faris', name: 'Faris Nasser' } as never }),
  request(4, 'Send test results by email as well', { receivedOn: '2027-02-10', status: 'waiting', decision: done('ask_client', 'Which results, and to whom?') }),
  request(3, 'Add a Kurdish translation', { receivedOn: '2027-02-02', status: 'sent', decision: done('change', 'The contract names two languages') }),
  request(2, 'Let patients renew a prescription from the results page', { receivedOn: '2027-01-28', status: 'in_scope', decision: done('in_scope', 'Clause 2.1 includes renewals') }),
  request(1, 'Move the design review to the client’s office', { receivedOn: '2027-01-21', origin: 'our_side', status: 'signed', decision: done('change', 'It adds two days of travel') }),
];

const NOTHING: Partial<ScopeReads> = { deliverables: { ...deliverables(), deliverables: [] }, items: [] };
/** Every clause of the contract, to find one in. */
const clauses = contract.passages.map(({ id, clauseRef, text }) => ({ id, clauseRef, heading: null, text, language: contract.language, documentTitle: TITLE }));
const Find: FindClause = ({ onPick }) => <PassageList all={clauses} onPick={onPick} />;
const handbook = ITEMS.find(({ id }) => id === 'handbook')!;
/** One that somebody wrote down, before anything else of the project is here. */
const written = byHand(handbook, { fields: { title: 'Operations handbook', description: 'What to do in each kind of incident, and who to call', dueDate: '2027-04-20', dueRule: null } as never });
const ALONE: Partial<ScopeReads> = {
  deliverables: { ...deliverables(), today: TODAY, deliverables: deliverables({ handbook: { suggested: null, hasCriteria: true } }).deliverables.filter(({ factId }) => factId === 'handbook') },
  checks: { canManage: true, checks: [check('c-1', 'handbook', 'The operations team can follow it without us')], drafts: [] },
  items: [written],
  tasks: [],
  dates: dates(false),
};

const stories: Stories = {
  scope: scope(),
  set: scope({ checks: { canManage: true, checks: [carried('uat'), carried('production')], drafts: [] } }),
  underway: scope(underway),
  delivered: scope({ tasks: deliveredWork('design', '2027-03-09') }),
  excused: scope({ gaps: gaps(['design', 'uat', 'production', 'training', 'handbook'].map((id) => excusedGap(id, 'Agreed with the client'))) }),
  found: scope({ deliverables: { ...deliverables(), deliverables: [] }, items: ITEMS.map((fact) => ({ ...fact, reviewStatus: 'proposed' as const })) }),
  none: scope(NOTHING, { contract: 'none' }),
  /** The contract is here: not read yet, being read, read halfway, and read with nothing found. */
  'none-unread': scope(NOTHING, { contract: 'unread' }),
  'none-reading': scope(NOTHING, { contract: 'reading' }),
  'none-failed': scope(NOTHING, { contract: 'failed' }),
  'none-read': scope(NOTHING, { contract: 'read' }),
  /** There is no Deputy to read a contract with: what we deliver is written down here. */
  'none-alone': scope(NOTHING, { contract: 'none', alone: true }),
  add: scope(NOTHING, { contract: 'none', alone: true, find: Find, opens: { is: 'new' } }),
  'by-hand': scope(ALONE, { alone: true }),
  'one-by-hand': scope(ALONE, { opens: { is: 'one', id: 'handbook' } }),
  'change-by-hand': scope(ALONE, { find: Find, opens: { is: 'change', id: 'handbook' } }),
  'link-none': scope(ALONE, { opens: { is: 'link', id: 'handbook' } }),
  'none-archived': scope({ ...NOTHING, readOnly: true }, { contract: 'none' }),
  archived: scope({ ...underway, readOnly: true }),
  loading: page(<ScopeFrame views={views('deliverables')} top={<Loading blocks={[{ kind: 'large' }, { kind: 'button' }, { kind: 'rows', count: 5 }]} />} />),
  failed: page(<ScopeFrame views={views('deliverables')} top={<NotLoaded error={new Error('x')} onRetry={() => {}} />} />),
  table: page(<ScopeTable seen={composeScope(reads(underway))} acts={ACTS} find={Find} back="/plan/scope" />),
  one: scope(underway, { opens: { is: 'one', id: 'uat' } }),
  'one-new': scope({}, { opens: { is: 'one', id: 'design' } }),
  'one-excused': scope(underway, { opens: { is: 'one', id: 'training' } }),
  'one-accepted': scope(underway, { opens: { is: 'one', id: 'design' } }),
  write: scope({ dates: dates(false) }, { opens: { is: 'add', id: 'design' } }),
  link: scope({}, { opens: { is: 'link', id: 'design' } }),
  check: scope(underway, { opens: { is: 'check', id: 'uat', check: 'c-3' } }),
  excuse: scope({}, { opens: { is: 'excuse' } }),
  drafts: scope(underway, { opens: { is: 'drafts' } }),
  reader: page(<ReaderChecks checks={underway.checks!.checks} today={TODAY} views={views('deliverables', ['deliverables', 'benefits'])} exportLink={async () => ({ url: '' })} />),
  changes: changes(),
  asked: changes({ log: [ASKED] }, { recorded: ASKED.id }),
  log: changes({ log: LOG }),
  answered: changes({ log: LOG.slice(2) }),
  'no-rule': changes({ log: [request(1, 'Can patients also book for their children?', { assessBy: null, assessRule: null, receivedOn: '2027-03-08' })], edge: { ...edge, within: null, weighAt: null, signAt: null, missing: null } }),
  unread: changes({ edge: composeEdge([], dates(false), [], null) }),
  'changes-archived': changes({ log: LOG, readOnly: true }),
  'changes-table': page(
    <ClauseSources>
      <ChangesTable seen={{ projectId: 'p-1', today: TODAY, readOnly: false, log: LOG, askers: ASKERS, edge }} acts={CHANGES} back="/plan/scope?view=changes" />
    </ClauseSources>,
  ),
  record: changes({}, { opens: 'new' }),
};

export default stories;
