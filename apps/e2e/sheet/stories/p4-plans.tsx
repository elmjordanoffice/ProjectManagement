import PlansPage from '@/plans/PlansPage';
import { covers, kickoff, lists, step, type Item, type List } from '../answers/plans';
import { noneRead, state } from '../answers/contract';
import { portal } from '../answers/documents';
import { Refused, served, type Answers } from '../served';

const page = (answers: Answers) => served({ at: '/plan/plans', answers }, PlansPage);
const as = (over: Partial<(typeof portal)['projects.list'][number]>) => ({ 'projects.list': portal['projects.list'].map((p) => ({ ...p, ...over })) });
const each = (of: List, change: (p: Item, i: number) => Partial<Item>): List => ({ ...of, plans: of.plans.map((p, i) => ({ ...p, ...change(p, i) })) });
const three = ['3:charter', '3:scope', '3:schedule'];
const approvedAll = each(lists['7'], (p) => ({ status: 'approved', review: null, gaps: [], current: p.current && { ...p.current, status: 'approved' }, approved: p.approved ?? { id: p.current!.id, number: 1, approvedOn: '2027-02-0' + (3 + p.kind.length % 5), approvedBy: 'Layla Haddad', summary: p.current!.summary } }));

/** Having them written, then a second opinion, as the server would answer. */
const course = (): Answers => {
  let at: List = lists['1'];
  return {
    ...step('1', { of: three }),
    'plans.list': () => at,
    'plans.draft': () => {
      at = lists.running;
      setTimeout(() => (at = lists['2']), 1500);
      return { kinds: [], deputy: true };
    },
    'plans.challenge': () => {
      at = each(lists['2'], (p) => (p.kind === 'charter' ? { review: { ...lists['3'].plans[0]!.review!, status: 'running', open: 0, total: 0 } } : {}));
      setTimeout(() => (at = lists['3']), 1500);
      return { runId: 'x' };
    },
  };
};

export default {
  /** Seven of them, none approved: the charter's second opinion has three points. */
  drafts: page(step('7', { kick: '7', over: { 'plans.list': { ...lists['7'], plans: [lists['3'].plans[0]!, ...lists['7'].plans.slice(1)] }, 'kickoff.state': kickoff['1'] } })),
  /** The charter is approved and has a newer draft, and the others wait. */
  charter: page(step('9', { kick: '7' })),
  course: page(course()),
  unwritten: page(step('1', { kick: '1' })),
  /** No fact is confirmed, so nothing can be written: the contract is still to be read, is being read, or was. */
  unread: page(step('0', { kick: '0', over: { 'reading.state': noneRead } })),
  reading: page(step('0', { kick: '0', over: { 'reading.state': { ...noneRead, run: { ...state.run!, status: 'running', step: 'extract' } } } })),
  readFailed: page(step('0', { kick: '0', over: { 'reading.state': { ...noneRead, run: { ...state.run!, status: 'failed', step: 'extract', errorCode: 'unavailable' } } } })),
  toCheck: page(step('0', { kick: '0', over: { 'reading.state': { ...state, counts: { ...state.counts!, proposed: 33, confirmed: 0 } } } })),
  readAlone: page(step('0', { kick: '0', over: { 'plans.list': { ...lists['0'], ai: { available: false } }, 'reading.state': noneRead } })),
  noContract: page(step('0', { kick: '0', over: { 'projects.documents': [], 'kickoff.state': { ...kickoff['0'], started: null } } })),
  writing: page(step('running', { of: ['2:charter'], kick: '1' })),
  written: page(step('2', { of: ['2:charter', '3:scope', '3:schedule'], kick: '1' })),
  some: page(step('3', { of: three, kick: '1' })),
  ready: page(step('4', { of: ['4:charter', '3:scope', '3:schedule'], kick: '1', over: { 'plans.list': { ...lists['4'], plans: lists['4'].plans.map((p) => (p.kind === 'charter' || !p.current ? p : { ...p, status: 'approved' as const, approved: { id: p.current.id, number: 1, approvedOn: '2027-03-08', approvedBy: 'Layla Haddad', summary: p.current.summary }, current: { ...p.current, status: 'approved' as const }, review: null })) } } })),
  /** The others are approved, and the risk register's plan was drafted while nothing was confirmed in it. */
  registerEmpty: page(step('7', { kick: '7', over: { 'plans.list': each(approvedAll, (p) => (p.kind === 'risks' ? { status: 'draft', approved: null, current: { ...p.current!, status: 'draft', summary: { ...p.current!.summary, filled: 0 } } } : {})) } })),
  /** The co-manager can't approve it. */
  coManager: page(step('4', { of: ['4:charter'], kick: 'hana', over: { ...as({ myRole: 'co_manager' }), 'plans.list': { ...lists['4'], canApprove: false, plans: lists['4'].plans.map((p) => (p.current && p.kind !== 'charter' ? { ...p, review: { ...p.review!, open: 0 } } : p)) } } })),
  failed: page(step('2', { of: ['2:charter'], kick: '1', over: { 'plans.list': each(lists['2'], (p) => (p.kind === 'scope' ? { draftRun: { status: 'failed', errorCode: 'unavailable', handWritten: false } } : {})) } })),
  noDeputy: page(step('2', { of: ['2:charter'], kick: '1', over: { 'plans.list': { ...lists['2'], ai: { available: false } } } })),
  approved: page(step('7', { kick: '7', over: { 'plans.list': approvedAll } })),
  newer: page(step('9', { kick: '7', over: { 'plans.list': each(approvedAll, (p) => (p.kind === 'charter' ? { status: 'changes', current: lists['9'].plans[0]!.current, review: lists['9'].plans[0]!.review } : {})) } })),
  /** Written before the first meeting: nothing was held yet, and the email went out. */
  sent: page(step('7', { kick: '7', over: { 'plans.list': approvedAll, 'kickoff.state': { ...kickoff['7'], started: null, drafts: kickoff['7'].drafts.map((d) => (d.kind === 'client_email' ? { ...d, draft: { ...d.draft!, sentOn: '2027-01-12', sentBy: 'Layla Haddad' } } : d)) } } })),
  /** The charter is approved, and the kick-off is still ahead. */
  ahead: page(step('9', { kick: '7', over: { 'kickoff.state': { ...kickoff['5'], started: null } } })),
  /** It was held, and nobody had its papers written. */
  heldNone: page(step('9', { kick: '5' })),
  sprints: page(step('9', { kick: '7', over: { 'plans.list': each(lists['9'], (p) => ({ sprints: true, releasePlan: p.kind === 'schedule' })) } })),
  sponsor: page(step('omar', { over: { ...as({ myRole: 'sponsor' }), 'shelf.covers': covers.omar, 'kickoff.state': { visible: false } } })),
  team: page(step('yousef', { over: { ...as({ myRole: 'team' }), 'shelf.covers': covers.yousef, 'kickoff.state': { visible: false } } })),
  teamNone: page(step('yousef', { over: { ...as({ myRole: 'team' }), 'plans.list': each(lists.yousef, () => ({ status: 'none', current: null, approved: null })), 'kickoff.state': { visible: false } } })),
  client: page(step('7', { over: { ...as({ myRole: 'client_rep' }), 'plans.list': lists.salma as never, 'kickoff.state': { visible: false } } })),
  finished: page(step('9', { kick: '7', over: as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }) })),
  loading: page(step('7', { over: { 'plans.list': undefined } })),
  broken: page(step('7', { over: { 'plans.list': new Refused('INTERNAL_SERVER_ERROR', 500) } })),
};
