import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import Page from '../../../app/app/(app)/run/not-heard';
import manager from '../answers/p1-today.json';
import { Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';

type List = AppRouterOutputs['notHeard']['list'];
type Line = List['lines'][number];
type Message = AppRouterOutputs['notHeard']['message'];

const TODAY = '2027-03-10';
const QAMAR = { id: 'qamar', name: 'Qamar Health Cluster' };
const line = (key: string, name: string, neededOn: string, over: Partial<Line> = {}): Line => ({ key, kind: 'commitment', recordId: key, taskId: null, name, neededOn, lastWordOn: null, parentKey: null, party: null, due: neededOn, sentOn: null, clause: null, silenceAccepts: false, documentKind: null, sequence: null, heard: null, asked: null, messageId: null, ask: null, ...over });

const qamar = line('party:qamar', QAMAR.name, '2027-02-28', { kind: 'party', recordId: 'qamar', party: QAMAR, lastWordOn: '2027-02-17', ask: 'party' });
const review = line('review:r1', 'Client review of the design', '2027-02-28', { kind: 'review', taskId: 'design', parentKey: qamar.key, party: QAMAR, lastWordOn: '2027-02-17', silenceAccepts: true, clause: '6.1', ask: 'party' });
const approval = line('dependency:d1', 'The client’s written approval of the hosting company.', '2027-03-15', { kind: 'dependency', parentKey: qamar.key, party: QAMAR, ask: 'party' });
const messaging = line('commitment:t1', 'Build secure messaging', '2027-03-21', { taskId: 't1', ask: 'owner' });
const change = line('reply:o1', 'Sixty trainers instead of forty', '2027-03-08', { kind: 'reply', lastWordOn: '2027-02-22', sentOn: '2027-02-22', documentKind: 'change_request', sequence: 4, party: { id: 'bayan', name: 'Bayan Hosting' }, ask: 'party' });
const risk = line('risk:k1', 'The hospital information system’s interface may change during the build', '2026-12-20', { kind: 'risk', lastWordOn: '2026-11-22' });
const duty = line('duty:c1', 'Access for our engineers to the data centre', '2027-03-01', { kind: 'duty', clause: '5.2', party: { id: 'bayan', name: 'Bayan Hosting' }, ask: 'party' });

const next: List['next'] = [
  { kind: 'dependency', recordId: 'd2', name: 'Production environment ready', on: '2027-05-13', party: 'Bayan Hosting' },
  { kind: 'dependency', recordId: 'd3', name: 'Anonymised test data from the client', on: '2027-05-23', party: QAMAR.name },
];

const TITLE = 'Qamar patient portal: two things we need from you';

/** The list as it is read again after each press. */
function living(lines: Line[], over: Answers = {}, given: List['next'] = next): Answers {
  let now = lines;
  let message: Message = {
    id: 'm1',
    projectId: 'qpp',
    title: TITLE,
    language: 'en',
    status: 'draft',
    project: 'Qamar patient portal',
    from: 'Layla Haddad',
    party: QAMAR,
    records: lines.filter((l) => l.parentKey === qamar.key).map((l) => ({ kind: l.kind, id: l.recordId, name: l.name, on: l.neededOn, lastWordOn: l.lastWordOn, clause: l.clause })),
    sentOn: null,
    version: 1,
    canApprove: true,
    canMarkSent: false,
    canCancel: true,
  };
  const put = (key: string, change: Partial<Line>) => (now = now.map((l) => (l.key === key ? { ...l, ...change } : l)));
  return {
    ...manager,
    'notHeard.list': (): List => ({ today: TODAY, clientId: QAMAR.id, lines: now, next: given }),
    'notHeard.answer': ({ key }: AppRouterInputs['notHeard']['answer']) => {
      now = now.filter((l) => l.key !== key && l.parentKey !== key);
      return { answerIds: [key] };
    },
    'notHeard.takeBack': () => {
      now = lines;
      return { ok: true };
    },
    'notHeard.askForWord': ({ key }: AppRouterInputs['notHeard']['askForWord']) => {
      const party = now.find((l) => l.key === key)?.ask === 'party';
      put(key, party ? { asked: { prepared: TODAY }, messageId: 'm1' } : { asked: { on: TODAY } });
      return { outgoingId: party ? 'm1' : null, answerId: key };
    },
    'notHeard.message': () => message,
    'notHeard.approveMessage': () => {
      message = { ...message, status: 'approved', version: 2, canApprove: false, canMarkSent: true };
      return { version: 2 };
    },
    'notHeard.markMessageSent': () => {
      message = { ...message, status: 'sent', sentOn: TODAY, version: 3, canMarkSent: false, canCancel: false };
      put(qamar.key, { asked: { on: TODAY } });
      return { version: 3 };
    },
    'notHeard.cancelMessage': () => {
      put(qamar.key, { asked: null, messageId: null });
      return { version: 3 };
    },
    ...over,
  };
}

const at = (answers: Answers, params: Record<string, string> = {}) => served({ at: '/run/not-heard', params, answers }, Page);
const two = [qamar, review, messaging];
/** The same with something pressed; each line's own ways are said with its name. */
const then = (answers: Answers, each: readonly Name[]) =>
  served({ at: '/run/not-heard', params: {}, answers }, () => (
    <Pressed each={each}>
      <Page />
    </Pressed>
  ));
const HEARD: Name = /^(We heard|وصل الخبر).+Qamar/;
const PHONE: Name = ['By phone', 'هاتفيًا'];
const UNNEEDED: Name = /^(Not needed|غير مطلوب).+Build secure messaging/;

/** Not heard yet, for the project's managers: silences with their days, one with nothing due, and one that can't be read. */
export default {
  two: at(living(two)),
  /** As the demo project stands on 10 March: what is late holds everything else up, so no word is due. */
  clear: at(living([])),
  /** The client owes several things, beside other kinds of silence. */
  many: at(living([risk, qamar, review, approval, duty, change, messaging])),
  one: at(living([messaging])),
  /** Word came by phone three weeks ago, and nothing since: the line is back, with what was said then. */
  back: at(living([{ ...qamar, lastWordOn: '2027-02-19', heard: { on: '2027-02-19', how: 'phone', note: 'Their reviewers return on the first of March and take it up that week.' } }, review, messaging])),
  asked: at(living([{ ...qamar, asked: { prepared: TODAY }, messageId: 'm1' }, review, { ...messaging, asked: { on: '2027-03-08' } }])),
  sent: at(living([{ ...qamar, asked: { on: '2027-03-08' }, messageId: 'm1' }, review, messaging], { 'notHeard.message': (): Message => ({ id: 'm1', projectId: 'qpp', title: TITLE, language: 'en', status: 'sent', project: 'Qamar patient portal', from: 'Layla Haddad', party: QAMAR, records: [{ kind: 'review', id: 'r1', name: review.name, on: review.neededOn, lastWordOn: review.lastWordOn, clause: '6.1' }], sentOn: '2027-03-08', version: 3, canApprove: false, canMarkSent: false, canCancel: false }) })),
  party: at(living([messaging, { ...qamar, neededOn: '2027-03-28' }, { ...review, neededOn: '2027-03-28' }]), { party: QAMAR.id }),
  nothing: at(living([], {}, [])),
  notsaved: at(living(two, { 'notHeard.answer': new Refused('INTERNAL_SERVER_ERROR', 500), 'notHeard.askForWord': new Refused('INTERNAL_SERVER_ERROR', 500) })),
  /** What was heard: the day, which starts at today, a line of what was said, and how it came. */
  how: then(living(two), [HEARD]),
  heard: then(living(two), [HEARD, PHONE]),
  /** The day given was before one of the things the company owes word on had begun: the form stays. */
  tooearly: then(living(two, { 'notHeard.answer': new Refused('beforeItBegan', 400) }), [HEARD, PHONE]),
  unneeded: then(living(two), [UNNEEDED]),
  loading: at({ ...manager, 'notHeard.list': undefined }),
  failed: at({ ...manager, 'notHeard.list': new Refused('INTERNAL_SERVER_ERROR', 500) }),
};
