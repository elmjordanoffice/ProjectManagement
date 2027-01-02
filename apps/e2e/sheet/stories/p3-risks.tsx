import { RisksPage } from '@/registers/log/RisksPage';
import TablePage from '@/registers/log/TablePage';
import { as, draft, entries, finished, idOf, nothing, project, said, with_ } from '../answers/p3Risks';
import { noneRead, said as ofContract } from '../answers/contract';
import { usePathname, walksTo } from '../router';
import { onceAsked, Refused, served, type Answers } from '../served';

const page = (params?: Record<string, string>, over: Answers = {}) => served({ at: '/plan/risks', params, answers: { ...said, ...over } }, RisksPage);
const at = (label: string, over?: Answers) => page({ entry: idOf(label) }, over);

const long = 'The production environment for the patient portal of every hospital and clinic of the cluster is late because the hosting company has not been approved in writing';
/** Forty entries, some with very long names. */
const many = { ...entries, entries: Array.from({ length: 40 }, (_, i) => ({ ...entries.entries[i % entries.entries.length]!, id: `${entries.entries[i % entries.entries.length]!.id.slice(0, -3)}${100 + i}`, number: i + 1, ...(i % 4 === 1 ? { title: long } : {}) })) };
const visible = said['drafting.state'];
const contract: Answers = { 'projects.documents': ofContract['projects.documents'], 'reading.state': ofContract['reading.state'] };
const bare: Answers = { ...nothing, 'drafting.state': { ...visible, started: false } };
/** The server where somebody else's change of one risk arrives just before the reader's own. */
const meanwhile = (change: Parameters<typeof with_>[0]): Answers => {
  let arrived = false;
  return {
    'registers.entries': () => (arrived ? with_((e) => (e.label === 'R3' ? { ...change(e), version: e.version + 1 } : {})) : entries),
    'registers.change': ({ version }: { version: number }) => (arrived ? { version: version + 1 } : ((arrived = true), new Refused('changedElsewhere', 409))),
  };
};
const slowly = onceAsked(({ version }: { version: number }) => ({ version: version + 1 }));
/** Two entries without an owner: the first one given isn't kept, for `why`, and the ones after it are. Each answers once it is asked to. */
const firstFails = (why: Refused): Answers => {
  let failed = false;
  return {
    'registers.entries': () => with_((e) => (e.label === 'R3' ? { owner: null, version: e.version + (failed && why.status === 409 ? 1 : 0) } : e.label === 'R4' ? { owner: null } : {})),
    'registers.change': onceAsked(({ version }: { version: number }) => (failed ? { version: version + 1 } : ((failed = true), why))),
  };
};
/** The risks and their table, for somebody who goes from the one to the other before an answer is there. */
function Both() {
  const back = `/plan/risks?entry=${idOf('R3')}`;
  walksTo({ '/plan/risks/table': '/plan/risks/table', [back]: back });
  return usePathname() === '/plan/risks' ? <RisksPage /> : <TablePage />;
}
const hana = { id: said['projects.people'].parties.flatMap((p) => p.people).find((p) => p.name === 'Hana Aziz')!.id, name: 'Hana Aziz', onProject: true };

/** The issue that a risk became once somebody said that it had happened. */
const became = { ...draft, id: '01a2309f-0000-7000-8000-0000000000b5', kind: 'issue' as const, origin: 'entry' as const, title: entries.entries.find((e) => e.label === 'R5')!.title };

export default {
  /** What bites first is open: the approval, five days away, with what a late one does to the work. */
  hosting: at('R3'),
  first: page(),
  list: page({ show: 'relied' }),
  dependency: at('D1'),
  late: at('A2'),
  /** The work that rests on it is done, so it is asked whether it held. */
  held: at('A1', { 'registers.entries': with_((e) => (e.label === 'A1' ? { asksIfHeld: true, pastItsDate: false, needsAttention: true } : {})) }),
  noDate: at('A3'),
  issue: at('I1'),
  /** Nothing has been said about how likely it is. */
  unrated: at('R4', { 'registers.entries': with_((e) => (e.label === 'R4' ? { fields: { ...e.fields, likelihood: null, impact: null } as typeof e.fields, needsAttention: false } : {})) }),
  draft: page({ entry: draft.id }),
  closed: at('R5', { 'registers.entries': with_((e) => (e.label === 'R5' ? { status: 'closed', open: false, closedOn: '2027-03-02', needsAttention: false, note: 'The client agreed to take the penalty clause out.' } : {})) }),
  /** It happened, and the issue drafted for it waits for the manager. */
  happened: at('R5', {
    'registers.entries': { ...with_((e) => (e.label === 'R5' ? { status: 'happened', open: false, closedOn: '2027-03-10', needsAttention: false } : {})), drafts: [...(entries.drafts ?? []), became] },
    'registers.entry': { entry: entries.entries.find((e) => e.label === 'R5')!, links: [{ id: 'became', relation: 'became', direction: 'to', type: 'register_entry', recordId: became.id, label: null }], quotes: [], checkin: null, comment: null, proposals: [] },
  }),
  adding: page({ entry: idOf('R3'), add: 'risk' }),
  /** Someone else changes it while it is corrected in its panel: what we do about it, and who watches it; or only who watches it and who may see it. */
  meanwhile: at('R3', meanwhile((e) => ({ fields: { ...e.fields, response: 'Ask the client’s sponsor for the approval in writing, and hold the order for the environment until it comes.' } as typeof e.fields, owner: hana }))),
  besides: at('R3', meanwhile(() => ({ owner: hana, sharing: 'external_safe' }))),
  /** It has no owner, and the server answers once it is asked to; then the same with two of them. */
  slowOwner: at('R3', { 'registers.entries': with_((e) => (e.label === 'R3' ? { owner: null } : {})), 'registers.change': slowly }),
  slowOwners: at('R3', { 'registers.entries': with_((e) => (e.label === 'R3' || e.label === 'R4' ? { owner: null } : {})), 'registers.change': slowly }),
  ownerRefused: at('R3', firstFails(new Refused('changedElsewhere', 409))),
  ownerLost: at('R3', firstFails(new Refused('INTERNAL_SERVER_ERROR'))),
  ownerAway: served({ at: '/plan/risks', params: { entry: idOf('R3') }, answers: { ...said, ...firstFails(new Refused('changedElsewhere', 409)) } }, Both),
  /** Before anything is in it: the contract's facts are checked, so Deputy can draft the first ones; then nobody has checked them, and there is no contract. */
  none: page(undefined, { ...bare, ...contract }),
  noneUnread: page(undefined, { ...bare, ...contract, 'reading.state': noneRead }),
  noneBare: page(undefined, { ...bare, 'projects.documents': [], 'reading.state': noneRead }),
  drafting: page(undefined, { ...bare, ...contract, 'drafting.state': { ...visible, started: true, deputy: { ...visible.deputy, running: true } } }),
  /** This server has nobody to draft with. */
  noDeputy: page(undefined, { ...bare, ...contract, 'drafting.state': { ...visible, started: false, deputy: { ...visible.deputy, available: false } } }),
  many: page({ entry: many.entries[1]!.id }, { 'registers.entries': many }),
  finished: at('R3', finished),
  /** An archived project where nothing was ever recorded. */
  noneFinished: page(undefined, { ...nothing, ...finished }),
  /** The risk's owner, the sponsor, and the client, who reads none of it. */
  owner: page(undefined, as('yousef')),
  sponsor: at('R3', as('omar')),
  client: page(undefined, as('salma')),
  noneForReader: page(undefined, { ...as('omar'), 'registers.entries': { ...entries, entries: [], drafts: null } }),
  loading: page(undefined, { 'registers.entries': undefined }),
  failed: page(undefined, { 'registers.entries': new Refused('INTERNAL_SERVER_ERROR') }),
  missing: page({ entry: '01a2309f-0000-7000-8000-000000000000' }),
  coManager: at('R3', { 'projects.list': [{ ...project, myRole: 'co_manager' }] }),
};
