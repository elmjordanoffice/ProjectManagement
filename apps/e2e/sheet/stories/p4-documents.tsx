import DocumentsPage from '@/documents/DocumentsPage';
import { lab, portal, roles, type Files } from '../answers/documents';
import { Refused, served, type Answers } from '../served';
import { covering, FOLDED } from '../story';

type Over = { [K in keyof Files]?: Files[K] | Refused | undefined } & Answers;
const page = (of: Answers, over: Over = {}, params: Record<string, string> = {}) => served({ at: '/plan/documents', params, answers: { ...of, ...over } }, () => <DocumentsPage list={params.list === 'all'} />);
const as = (of: Files, over: Partial<Files['projects.list'][number]>) => ({ 'projects.list': of['projects.list'].map((p) => ({ ...p, ...over })) });

const { items } = lab['archive.items'];
const none = { ...portal['archive.items'], items: [] };
/** Twelve years of a project: every kind many times over, one of them with a name that never ends. */
const many = {
  'archive.items': {
    ...lab['archive.items'],
    items: items.flatMap((i, k) =>
      Array.from({ length: k % 3 === 0 ? 11 : 6 }, (_, n) => ({
        ...i,
        id: n ? `${i.id}${n}` : i.id,
        waits: i.waits && !n,
        ...(n === 2 && i.type === 'file' ? { title: 'Letter on the release of the patient portal for user acceptance testing at every hospital and clinic of the cluster' } : {}),
        datedOn: `20${26 - (n % 4)}-${String(1 + ((k + n) % 12)).padStart(2, '0')}-${10 + n}`,
        tags: n % 5 === 0 ? ['Approvals', 'موافقات العميل'].slice(0, 1 + (n % 2)) : i.tags,
        addedBy: n % 4 === 3 ? 'Yousef Rahman' : i.addedBy,
      })),
    ),
  },
} satisfies Over;
const closed = { 'archive.check': { ...lab['archive.check'], lines: lab['archive.check'].lines.map((l) => ({ ...l, state: 'in_place' as const, items: [] })), summary: { met: 10, total: 10, gaps: 0 } } };
const sent = {
  'archive.items': {
    ...portal['archive.items'],
    items: [
      { ...items.find((i) => i.subKind === 'payment_request')!, lifecycle: 'approved' as const, datedOn: '2027-03-09' },
      { ...items.find((i) => i.subKind === 'report')!, title: 'Progress report, February', datedOn: '2027-03-01' },
      { ...items.find((i) => i.subKind === 'correspondence')!, datedOn: '2027-02-24' },
      ...portal['archive.items'].items,
    ],
  },
  'archive.thumbnails': lab['archive.thumbnails'],
  'shelf.covers': { ...portal['shelf.covers'], covers: { ...portal['shelf.covers'].covers, ...lab['shelf.covers'].covers } },
} satisfies Over;

/** What the team sent in the project's conversation: a photo, a scan and a sheet, each at its message. */
const talk = (['Reception screens.jpg', 'Signed delivery note.pdf', 'Training rota.xlsx'] as const).map((fileName, n) => ({
  ...items[0]!,
  type: 'conversation_file' as const,
  id: `01a2a6f8-0000-7000-8000-00000000000${n}`,
  linkedId: `01a2a6f8-0000-7000-8000-00000000010${n}`,
  title: fileName,
  fileName,
  subKind: n ? 'other' : 'photo',
  contentType: ['image/jpeg', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'][n]!,
  lifecycle: 'in_conversation' as const,
  datedOn: ['2027-03-08', '2027-03-02', '2026-11-05'][n]!,
  addedOn: ['2027-03-08', '2027-03-02', '2026-11-05'][n]!,
  tags: [],
  addedBy: null,
  waits: false,
  hasThumbnail: !n,
}));
const talked = (of: Files, over: Over = {}): Over => ({
  ...over,
  'archive.items': { ...((over['archive.items'] ?? of['archive.items']) as Files['archive.items']), conversationFiles: talk },
  'archive.thumbnails': { ...of['archive.thumbnails'], [talk[0]!.id]: lab['archive.thumbnails'][items.find((i) => i.subKind === 'photo')!.id]! },
});

/** Nothing has been read yet, and the contract already names a file that isn't here. */
const unread = {
  'projects.documents': portal['projects.documents'].map((d) => ({ ...d, readOn: null, facts: { total: 0, confirmed: 0 } })),
  'reading.state': { ...portal['reading.state'], stands: false, stopped: null, run: null, counts: null },
} satisfies Over;

export default {
  /** The contract names a file that nobody has added. */
  missing: page(portal),
  /** Something has gone out, something waits to, and a letter was kept. */
  sent: page(portal, sent),
  found: page(portal),
  list: page(portal, {}, { list: 'all' }),
  /** Every named file is here. */
  here: page(portal, { 'contractPage.missing': [] }),
  unread: page(portal, unread),
  /** Nobody to read them with. */
  noReader: page(portal, { ...unread, 'contractPage.missing': [], 'reading.state': { ...unread['reading.state'], ai: { available: false as const, reason: 'no_key' as const } } }),
  /** Deputy has started on them. */
  begun: page(portal, { ...unread, 'reading.state': { ...unread['reading.state'], run: { ...portal['reading.state'].run!, status: 'running' as const } } }),
  reading: page(portal, { 'contractPage.missing': [], 'reading.state': { ...unread['reading.state'], documents: { parsed: 0, pending: 2 } }, 'projects.documents': portal['projects.documents'].map((d) => ({ ...d, status: 'parsing' as const, readOn: null, facts: { total: 0, confirmed: 0 } })) }),
  /** A project's first day. */
  first: page(portal, { 'archive.items': none, 'projects.documents': [], 'contractPage.missing': [] }),
  firstReader: page(portal, { 'archive.items': { ...none, manages: false }, 'projects.documents': [], ...as(portal, { myRole: 'team' }) }),
  noContract: page(portal, { 'projects.documents': [], 'contractPage.missing': [], 'archive.items': { ...portal['archive.items'], items: portal['archive.items'].items.filter((i) => i.type === 'plan') } }),
  finished: page(lab),
  finishedList: page(lab, {}, { list: 'all' }),
  /** The newest first, a heading over each month. */
  finishedNewest: page(lab, {}, { order: 'new' }),
  outgoing: covering(page(lab, {}, { view: 'outgoing' }), FOLDED),
  /** Nothing is left to add before it is archived. */
  full: page(lab, closed),
  /** Files were sent in the conversation too: they aren't the archive's, and are listed at their messages. */
  talked: page(portal, talked(portal)),
  fullTalked: page(lab, talked(lab, closed)),
  teamTalked: page(portal, { ...as(portal, { myRole: 'team' }), ...talked(portal, roles.yousef.portal) }),
  /** The first file of a project was sent in its conversation. */
  firstTalked: page(portal, { ...talked(portal, { 'archive.items': none }), 'projects.documents': [], 'contractPage.missing': [] }),
  archived: page(lab, { ...closed, ...as(lab, { archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }), 'archive.items': { ...lab['archive.items'], archived: true } }),
  many: page(lab, many),
  manyList: page(lab, many, { list: 'all' }),
  manyNewest: page(lab, many, { order: 'new' }),
  /** The client's own representative reads what was shared with her. */
  client: page(lab, { ...as(lab, { myRole: 'client_rep' }), ...roles.salma.lab }),
  team: page(portal, { ...as(portal, { myRole: 'team' }), ...roles.yousef.portal }),
  /** A reader who is told that files exist and can open none of them. */
  outside: page(portal, { ...as(portal, { myRole: 'observer' }), ...roles.noura.portal }),
  supplier: page(portal, { ...as(portal, { myRole: 'vendor_rep' }), ...roles.rami.portal }),
  loading: page(portal, { 'archive.items': undefined }),
  failed: page(portal, { 'archive.items': new Refused('INTERNAL_SERVER_ERROR') }),
};
