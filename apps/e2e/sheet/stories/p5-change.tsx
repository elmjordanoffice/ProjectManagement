import { useState } from 'react';
import { changeLeft, type Carried } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { SignedPanel } from '@/documents/SignedPanel';
import { useLook } from '@/kit';
import type { ChangePage } from '@/money/data';
import { ChangeView, type ChangeOpen } from '@/registers/scope/change/ChangeView';
import { Waiting } from '@/registers/scope/change/Waiting';
import type { ChangeActs, ChangeSeen } from '@/registers/scope/change/contract';
import { composeEdge } from '@/registers/scope/compose';
import { change, decided, document, reading } from '@/registers/scope/test/change';
import { contract, dates, ITEMS, TITLE, TODAY } from '@/registers/scope/test/qamar';
import { project } from '../answers/files';
import { served } from '../served';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** One request for a change in each of its states: asked, answered, and its change request as far as it can come. */

const facts = manager(() => ({ here: { space: 'plan', page: 'scope' } }));
const none = async () => {};
const edge = composeEdge(ITEMS, dates(), [TITLE], contract);
const ASKERS = [
  { id: 'faris', name: 'Faris Nasser', party: 'Al-Qamar Health Group', side: 'client' as const },
  { id: 'layla', name: 'Layla Haddad', party: 'Rafid Digital', side: 'internal' as const },
];

type Show = Partial<Omit<ChangeSeen, 'page'>> & { opens?: ChangeOpen };

function Shown({ page, opens = null, ...more }: Show & { page: ChangePage }) {
  const { locale } = useLook();
  const [language, setLanguage] = useState<Locale>(page.document?.language ?? locale);
  const { document: paper } = page;
  const shown = paper ? { ...page, document: { ...paper, doc: document({ status: paper.status, effects: paper.effects, language, words: page.request.request }).doc } } : page;
  const acts: ChangeActs = {
    reword: none, setAssessBy: none, askDeputy: none, answer: none, answerAgain: none, toBacklog: none, compose: none, write: none, approve: none, reopen: none, cancel: none, sent: none, ended: none, carry: none,
    file: async () => ({ url: '' }),
    text: async () => '',
    read: setLanguage,
  };
  return <ChangeView seen={{ page: shown, readOnly: false, edge, askers: ASKERS, language, backlog: null, signed: { fileId: null, canAttach: false }, ...more }} acts={acts} opens={opens} attach={(onClose) => <SignedPanel id="paper" name="CR-1" onDone={onClose} onClose={onClose} />} />;
}

const show = (page: ChangePage, more: Show = {}) => whole({ facts, behind: <Shown page={page} {...more} /> });
const LONG =
  'أضيفوا إلى بوابة المرضى حجز المواعيد للأبناء ولمن يرعاهم المريض من كبار السن، مع إشعار ولي الأمر برسالة قصيرة قبل الموعد بيوم، وإظهار نتائج التحاليل الخاصة بهم في الحساب نفسه بعد موافقة المستشفى على ذلك كتابةً';
const answered = [decided('change')];
const empty = { scope: '', dates: '', fee: '' };
const EFFECTS = { scope: 'One new page, and a link to the hospital’s booking service.', dates: 'Go-live moves by two weeks, to 14 September 2027.', fee: 'SAR 90,000.00 more.' };
const left = (carried: Carried) => changeLeft(EFFECTS, carried);
const paper = (more: Parameters<typeof document>[0] = {}, page: Parameters<typeof change>[0] = {}) => change({ status: 'drafted', decisions: answered, document: document(more), ...page });

const stories: Stories = {
  asked: show(change({ reading: reading() })),
  'no-reading': show(change()),
  running: show(change({ deputy: { available: true, read: true, running: true, failed: null } })),
  off: show(change({ deputy: { available: false, read: true, running: false, failed: null } })),
  late: show(change({ words: LONG, request: { receivedOn: '2027-02-18', assessBy: '2027-03-04', from: { id: 'faris', name: 'Faris Nasser' } as never } })),
  'no-rule': show(change({ request: { assessBy: null, assessRule: null } }), { edge: { ...edge, within: null, weighAt: null, signAt: null, missing: null } }),
  /** What the contract gives a request couldn't be read. */
  'edge-unread': show(change({ request: { assessBy: null, assessRule: null } }), { edge: null, askers: [] }),
  'co-manager': show(change({ canDecide: false, isPm: false, reading: reading() })),
  unread: show(change({ scope: [], deputy: { available: true, read: false, running: false, failed: null } }), { edge: composeEdge([], dates(false), [], null) }),
  demo: show(change({ reading: reading({ handWritten: true }) })),
  waiting: show(change({ status: 'waiting', decisions: [decided('ask_client', 'Which children: under eighteen, or anyone in their care?')], reading: reading() })),
  'in-scope': show(change({ status: 'in_scope', decisions: [decided('ask_client', 'Is it one patient at a time?', { id: 'd-0', decidedOn: '2027-03-08' }), decided('in_scope', 'It is the same booking, with another name on it.')] }), { backlog: { canAdd: true, added: null } }),
  'in-backlog': show(change({ status: 'in_scope', decisions: [decided('in_scope', 'It is the same booking, with another name on it.')] }), { backlog: { canAdd: false, added: { id: 't-1', name: 'Book an appointment for a child' } } }),
  gaps: show(paper({ effects: empty })),
  ready: show(paper()),
  'ready-arabic': show(paper({ language: 'ar' })),
  'ready-co': show(paper({ actions: { edit: true, approve: false, reopen: false, cancel: false, markSent: false, outcome: false, export: false } }, { isPm: false })),
  approved: show(paper({ status: 'approved' })),
  sent: show(paper({ status: 'sent' }, { status: 'sent' })),
  signed: show(paper({ status: 'sent', outcome: 'signed', outcomeOn: TODAY, effects: EFFECTS }, { status: 'signed', request: { parts: left({}) } }), { signed: { fileId: null, canAttach: true } }),
  /** The same once its date was recorded from it: the fee and the work are still to be done. */
  carried: show(paper({ status: 'sent', outcome: 'signed', outcomeOn: TODAY, effects: EFFECTS }, { status: 'signed', request: { parts: left({ dates: { as: 'done', on: TODAY } }) } })),
  'carried-co': show(paper({ status: 'sent', outcome: 'signed', outcomeOn: TODAY, effects: EFFECTS }, { status: 'signed', isPm: false, request: { parts: left({ fee: { as: 'aside', on: TODAY } }) } })),
  declined: show(paper({ status: 'sent', outcome: 'declined', outcomeOn: TODAY }, { status: 'declined' }), { signed: { fileId: null, canAttach: false } }),
  cancelled: show(change({ status: 'drafted', decisions: answered })),
  archived: show(paper({ status: 'sent', outcome: 'signed', outcomeOn: TODAY }, { status: 'signed' }), { readOnly: true, signed: { fileId: 'file', canAttach: false } }),
  write: show(paper({ effects: empty }), { opens: 'write' }),
  'mark-sent': show(paper({ status: 'approved' }), { opens: 'sent' }),
  ended: show(paper({ status: 'sent' }, { status: 'sent' }), { opens: 'ended' }),
  cancel: show(paper(), { opens: 'cancel' }),
  file: show(paper({ status: 'approved' }), { opens: 'file' }),
  /** Its panel sends the file to the server, so the page stands in the app's own frame. */
  'add-signed': served({ at: '/plan/scope/changes/r1', params: { id: 'r1' }, answers: project }, () => <Shown page={paper({ status: 'sent', outcome: 'signed', outcomeOn: TODAY }, { status: 'signed' })} signed={{ fileId: null, canAttach: true }} opens="signed" />),
  words: show(change({ reading: reading() }), { opens: 'words' }),
  loading: whole({ facts, behind: <Waiting failed={null} onRetry={() => {}} /> }),
  failed: whole({ facts, behind: <Waiting failed={new Error('x')} onRetry={() => {}} /> }),
  gone: whole({ facts, behind: <Waiting failed={new Error('x')} gone onRetry={() => {}} /> }),
};

export default stories;
