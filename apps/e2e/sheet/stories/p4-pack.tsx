import type { ReactNode } from 'react';
import { PackLink } from '@/closure/paper/PackLink';
import { PackPage } from '@/closure/paper/PackPage';
import { PacksPage } from '@/closure/paper/PacksPage';
import { pack, project, type Managed, type Shared } from '../answers/pack';
import { LOGO } from '../answers/logo';
import { as } from '../answers/reports';
import { Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';

const { draft, approved, sent, accepted, toAnswer, answered } = pack;
const opened = (it: ReactNode, each?: readonly Name[]) => (each ? <Pressed each={each}>{it}</Pressed> : it);
const page = (answers: Answers, press?: readonly Name[]) => served({ at: '/report/stages/closure/c1', params: { id: 'c1' }, answers: { ...project, ...answers } }, () => opened(<PackPage id="c1" />, press));
const got = <P extends Managed | Shared>(of: P, over: Partial<P> = {}): Answers => ({ 'closurePack.get': { ...of, ...over } });
const long = 'Nobody has trained the night staff of the second building yet, and the Arabic guide still lacks its last chapter.';
const packs = (of: unknown, who: Answers = {}) => served({ at: '/report/stages/closure', answers: { ...project, ...who, 'closurePack.list': of } }, () => <PacksPage />);
const packed = (number: number, state: Managed['state']) => ({ ...pack.list.packs[0]!, id: `c${number}`, number, state, reason: state === 'returned' ? long : null, outcomeOn: state === 'returned' ? '2027-03-08' : null, sentOn: state === 'draft' ? null : '2027-03-05' });
const link = (answers: Answers, press?: readonly Name[]) => served({ at: '/p/token', params: { token: 'token' }, outside: true, answers }, () => opened(<PackLink token="token" />, press));
const client = as({ myRole: 'client_rep' });
const DOWNLOAD: readonly Name[] = [['Download', 'تنزيل'], ['Download', 'تنزيل']];
const OTHERS: readonly Name[] = [['Give it on another day, or to other people', 'تسليمها في يوم آخر أو إلى أشخاص آخرين']];
const nothing = Object.fromEntries(Object.keys(draft.actions).map((k) => [k, false])) as Managed['actions'];
const [guide, extra] = pack.offers.offers.filter((o) => !o.picked);
/** Files that the client hasn't had, among the ones that go. */
const added = [guide, extra].flatMap((o) => (o ? [{ ...draft.sheet.items[0]!, type: o.packType, id: o.id, title: o.title ?? '', kind: o.subKind ?? '', label: o.label, lifecycle: o.lifecycle, datedOn: o.datedOn, copyHeld: null } as Managed['sheet']['items'][number]] : []));
const withNew: Partial<Managed> = { sheet: { ...draft.sheet, items: [...added, ...draft.sheet.items] }, covers: { ...draft.covers, ...pack.shelf }, flagged: added.map((i) => ({ id: i.id, kind: 'item', title: i.title })) as Managed['flagged'] };
const stale = { documents: draft.documents.map((d) => ({ ...d, letter: { ...d.letter, handWritten: false, stale: true } })) } as Partial<Managed>;
const line = (id: string, type: 'commitment' | 'change' | 'duty' | 'entry', text: string, on: string | null, flagged = false, out: string | null = null) => ({ id, type, text, on, flagged, out });
const open = [
  line('l1', 'commitment', 'Move the archive of old results to the new storage', '2027-04-15'),
  line('l2', 'change', 'Change request 3: send results by text message', '2027-02-20'),
  line('l3', 'duty', 'Keep a support line open on working days', '2027-10-28'),
  line('l4', 'entry', 'Hosting approval took seven weeks, not ten working days.', null, true),
] as unknown as Managed['sheet']['open'];
const [payment, second] = draft.sheet.payments!;
const [golive] = draft.sheet.milestones;

/** Pack 2, made from pack 1 that came back for `reason`, which held `before`. */
const madeFrom = (reason: string, before = draft.sheet.items): Answers => ({
  'closurePack.get': ({ id }: { id: string }) => (id === 'c1' ? { ...draft, number: 2, preparedFrom: 1, sheet: { ...draft.sheet, number: 2 } } : { ...draft, sheet: { ...draft.sheet, items: before } }),
  'closurePack.list': { ...pack.list, packs: [{ ...packed(2, 'draft'), id: 'c1' }, { ...packed(1, 'returned'), id: 'c0', reason }] },
});

/** The whole course of one pack: what is pressed is kept, as the server would. */
const course = (): Answers => {
  let at: Managed = draft;
  const to = (next: Managed) => {
    at = next;
    return { ok: true, version: next.version };
  };
  return {
    'closurePack.get': () => ({ ...at }),
    'closurePack.setItems': ({ items }: { items: { id: string }[] }) => to({ ...at, version: at.version + 1, sheet: { ...at.sheet, items: at.sheet.items.filter((i) => items.some((x) => x.id === i.id)) } }),
    'closurePack.sayWhyLate': ({ late }: { late: { milestoneId: string; why: string }[] }) => to({ ...at, version: at.version + 1, sheet: { ...at.sheet, milestones: at.sheet.milestones.map((m) => ({ ...m, lateWhy: late.find((l) => l.milestoneId === m.id)?.why || undefined })) } }),
    'closurePack.approve': () => to(approved),
    'closurePack.reopen': () => ({ ...to(draft), composed: true }),
    'closurePack.cancel': () => to({ ...draft, state: 'cancelled', actions: nothing }),
    'closurePack.makeLink': { ok: true, linkId: 'l1', url: `https://almodeer.example/p/${'k'.repeat(43)}`, expiresOn: '2027-04-09' },
    'closurePack.exportLink': { ok: true, url: '#' },
    'closurePack.markSent': () => to(sent),
    'closurePack.recordAnswer': () => to(accepted),
  };
};
/** The client's representative answers it on the page. */
const answers = (): Answers => {
  let at: Shared = toAnswer;
  return {
    ...client,
    'closurePack.get': () => ({ ...at }),
    'closurePack.answer': ({ accept, reason }: { accept: boolean; reason: string | null }) => {
      at = accept ? { ...answered, answer: { ...answered.answer!, reason } } : { ...toAnswer, state: 'returned', canAnswer: false, answer: { ...answered.answer!, outcome: 'declined', reason } };
      return { ok: true };
    },
  };
};

export default {
  draft: page(got(draft)),
  /** Pressing goes all the way: settle, approve, take it, mark it as sent. */
  course: page(course()),
  /** Files the client never had, words written before the pack changed, and one of our own lessons under what is open. */
  settle: page(got(draft, { ...withNew, ...stale, sheet: { ...withNew.sheet!, open }, flagged: [...withNew.flagged!, { id: 'l4', kind: 'entry', title: '' }] as Managed['flagged'] })),
  /** The words changed before the pack did: whose they are is said before they can be written again. */
  staleTheirs: page(got(draft, { documents: stale.documents!.map((d) => ({ ...d, letter: { ...d.letter, sentences: d.letter.sentences.map((s, i) => (i ? s : { ...s, origin: 'edited' as const, by: 'Hana Aziz' })) } })) } as Partial<Managed>)),
  /** Work, a request, a duty and an entry are open still; one payment came in, and one line was taken out. */
  open: page(got(draft, { sheet: { ...draft.sheet, open: [...open!.slice(0, 3), line('l5', 'commitment', 'Hand over the spare reader', '2027-05-01', false, 'Hana Aziz')] as unknown as Managed['sheet']['open'], payments: [{ ...payment!, paidOn: '2026-04-12' }, second!] } })),
  /** Every line of the payments was taken out. */
  gone: page(got(draft, { sheet: { ...draft.sheet, payments: draft.sheet.payments!.map((p) => ({ ...p, out: 'Hana Aziz' })) } })),
  /** Why Go-live was late, in a manager's words under its days, on a sheet with the organisation's logo. */
  why: page(got(draft, { logo: LOGO, sheet: { ...draft.sheet, milestones: [{ ...golive!, lateWhy: 'The hosting approval came on 14 October, six weeks after it was asked for.' }] } })),
  sayWhy: page(course(), [['Say why', 'ذكر السبب']]),
  /** No day and no acceptance are on record, and a payment was recorded since: the paper says nothing of it, and what stands beside it does. */
  unrecorded: page(got(draft, { paidSince: [payment!.id], sheet: { ...draft.sheet, milestones: [{ ...golive!, doneOn: null, acceptance: { how: 'none', on: null, by: null, clause: null } }] } })),
  /** Three milestones: on time, late by months, and one that isn't delivered. */
  three: page(got(draft, { sheet: { ...draft.sheet, milestones: [{ ...golive!, id: 'm1', name: 'Design accepted', dueOn: '2026-05-01', doneOn: '2026-05-01', acceptance: { how: 'deemed', on: '2026-05-15', by: null, clause: '4.2' } }, { ...golive!, id: 'm2', dueOn: '2026-07-01', doneOn: '2026-10-28' }, { ...golive!, id: 'm3', name: 'Second building', done: false, doneOn: null, acceptance: { how: 'none', on: null, by: null, clause: null } }] as Managed['sheet']['milestones'] } })),
  writing: page(got(draft, { letter: { deputy: true, drafting: true, ended: {} } })),
  off: page(got(draft, { letter: { deputy: false, drafting: false, ended: {} } })),
  empty: page({ ...got(draft, { sheet: { ...draft.sheet, items: [] }, covers: {} }), 'closurePack.offers': { ...pack.offers, offers: [] } }),
  /** What could go with it is on its way, or didn't come: it is never said that there is nothing. */
  offersComing: page({ ...got(draft, { sheet: { ...draft.sheet, items: [] }, covers: {} }), 'closurePack.offers': undefined }),
  offersLost: page({ ...got(draft, { sheet: { ...draft.sheet, items: [] }, covers: {} }), 'closurePack.offers': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  /** Whom it can go to didn't come, so it can't be marked as given yet. */
  optionsLost: page({ ...got(approved), 'closurePack.sendOptions': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  coManager: page({ ...as({ myRole: 'co_manager' }), ...got(draft, { actions: { ...nothing, edit: true } }) }),
  approved: page(got(approved)),
  approvedCo: page({ ...as({ myRole: 'co_manager' }), ...got(approved, { actions: nothing }) }),
  /** Whom it goes to, and when, and who else reads it here: two roles that can't. */
  give: page(got(approved), OTHERS),
  /** A file changed since it was approved, so nothing of it downloads. */
  held: page({ ...got(approved), 'closurePack.exportLink': { ok: false, problem: 'itemChanged', item: approved.sheet.items[2]!.description } }, DOWNLOAD),
  stale: page(got(approved, { actions: { ...approved.actions, export: false, link: false, markSent: false } })),
  sent: page({ ...got(sent), 'closurePack.links': pack.links }),
  accepted: page(got(accepted)),
  acceptedWith: page(got(accepted, { answer: { ...accepted.answer!, reason: long } })),
  /** It came back on paper, and nobody has added the signed copy yet. */
  signed: page(got(accepted, { state: 'signed', answer: { ...accepted.answer!, via: 'paper', by: null, role: null } as Managed['answer'], actions: { ...accepted.actions, attachCopy: true } })),
  returned: page(got(accepted, { state: 'returned', answer: { ...accepted.answer!, outcome: 'declined', reason: long } as Managed['answer'], actions: { ...accepted.actions, prepareFrom: true } })),
  /** The next pack, made from the one that came back, says what that was returned for, and that its files are the same ones. */
  again: page(madeFrom(long)),
  /** What it was returned for names a file, so it stands beside that file while the same one is in. */
  againFile: page(madeFrom('The user guide has no Arabic edition.', draft.sheet.items.filter((i) => i.type !== 'file' || i.kind !== 'approval'))),
  list: packs({ ...pack.list, parties: [...pack.list.parties, { id: 'p2', name: 'Masar Hosting' }], packs: [packed(3, 'sent'), packed(2, 'draft'), packed(1, 'returned')] }),
  listDone: packs(pack.list),
  listNone: packs({ ...pack.list, packs: [] }),
  listShared: packs({ view: 'shared', parties: [], packs: [] }, client),
  cancelled: page(got(draft, { state: 'cancelled', actions: nothing })),
  archived: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }), ...got(sent, { archived: true, actions: { ...nothing, export: true } }) }),
  /** Whoever answers it, and what they get once they did. */
  toAnswer: page(answers()),
  answered: page({ ...client, ...got(answered) }),
  returnedReader: page({ ...client, ...got(answered, { state: 'returned', answer: { ...answered.answer!, outcome: 'declined', reason: long } as Shared['answer'] }) }),
  /** Whoever it was shared with reads it, and answers nothing. */
  sponsor: page({ ...as({ myRole: 'sponsor' }), ...got(toAnswer, { canAnswer: false, isParty: false, me: null }) }),
  /** A file changed since, and another is gone. */
  changed: page({ ...client, ...got(toAnswer, { items: toAnswer.items.map((i, n) => (n === 1 ? { ...i, state: 'changed' } : n === 4 ? { ...i, state: 'gone' } : i)) as Shared['items'] }) }),
  link: link({ 'closurePack.openLink': { ...pack.link, logo: LOGO } as typeof pack.link, 'closurePack.linkFile': { url: '#' } }),
  /** The day it asked for an answer by has passed. */
  linkLate: link({ 'closurePack.openLink': { ...pack.link, today: '2027-04-02' } as typeof pack.link }),
  /** The project was archived before anybody answered. */
  linkArchived: link({ 'closurePack.openLink': { ...pack.link, archived: true } as typeof pack.link }),
  linkComing: link({ 'closurePack.openLink': () => new Promise(() => undefined) }),
  /** What they press to take the pack doesn't come. */
  linkFails: link({ 'closurePack.openLink': pack.link, 'closurePack.linkFile': new Refused('INTERNAL_SERVER_ERROR', 500) }, [['Download the pack', 'تنزيل الحزمة']]),
  linkGone: link({ 'closurePack.openLink': { available: false, organisation: 'Sarab Systems' } }),
  loading: page({}),
  notShared: page({ ...client, 'closurePack.get': new Refused('notFound', 404) }),
  failed: page({ 'closurePack.get': new Refused('INTERNAL_SERVER_ERROR') }),
};
