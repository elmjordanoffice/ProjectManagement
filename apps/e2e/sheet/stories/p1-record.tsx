import { useEffect, type ReactNode } from 'react';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { FilePage } from '@/documents/file/FilePage';
import { OutgoingPage } from '@/living/outgoing/OutgoingPage';
import { useTaskSheet } from '@/plan/TaskSheet';
import { RisksPage } from '@/registers/log/RisksPage';
import { ScheduleScreen } from '@/schedule/ScheduleScreen';
import { files, project as archived } from '../answers/files';
import { around, inBoth, pages } from '../answers/outgoing';
import talked from '../answers/p1-conversation.json';
import * as risks from '../answers/p3Risks';
import plan from '../answers/schedule.json';
import captured from '../answers/task.json';
import { Pressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

type Out = AppRouterOutputs;
type From = NonNullable<Out['conversationRecords']['fromChannel']['from']>;
type Kept = From['kept'][number];

const { messages } = (talked as unknown as { layla: { 'conversation.page': Out['conversation']['page'] } }).layla['conversation.page'];
const said = (number: number) => messages.find((m) => m.number === number)!;
const [promise, agreed] = [said(2), said(2).replies.shown[0]!];
const quote = (m: typeof promise, over: Partial<Kept['quotes'][number]> = {}): Kept['quotes'][number] => ({ messageId: m.id, words: m.words!, by: { name: m.author } as Kept['quotes'][number]['by'], on: m.onDay, asked: false, reason: false, people: m.people, records: m.records, ...over });
const came = (over: Partial<From> = {}): From => ({
  messages: [{ id: promise.id, channelId: promise.channelId, on: promise.onDay }],
  kept: [{ proposalId: 'p', origin: 'deputy', proposedBy: null, made: true, quotes: [quote(promise)] }],
  mayDropQuotes: true,
  ...over,
});
/** What the channel holds of the record a page is about. */
const talk = (from: From | null, naming: readonly number[] = []): Answers => ({
  'conversationRecords.fromChannel': { from },
  'conversation.mentionedOn': { messages: naming.map(said) },
});

const task = plan['plan.get'].tasks.find((t) => t.name === 'Set up development and test environments')!.id;
const tasks: Answers = { ...plan, 'commitments.list': captured['commitments.list'], 'plan.busy': captured['plan.busy'], 'tasks.activity': { items: [], files: [] }, 'notHeard.askedForDate': [], 'commitments.drafts': [] };
function Opened({ children }: { children: ReactNode }) {
  const sheet = useTaskSheet();
  useEffect(() => sheet.open(task), []);
  return children;
}
const FOLD = [/^(In the conversation|في المحادثة)/] as const;
const opened = (answers: Answers, each: readonly RegExp[] = FOLD) =>
  served({ at: '/plan/schedule', answers: { ...tasks, ...answers } }, () => (
    <Pressed each={each}>
      <Opened>
        <ScheduleScreen />
      </Opened>
    </Pressed>
  ));
const risk = (answers: Answers, who: Answers = {}) => served({ at: '/plan/risks', params: { entry: risks.idOf('R3') }, answers: { 'projects.get': plan['projects.get'], ...risks.said, ...who, ...answers } }, RisksPage);
const team = { ...came(), kept: [], mayDropQuotes: false };
/** The words go off the record as the server takes them, and are read again without them. */
const taking = (): Answers => {
  let now = came();
  return { ...talk(null), 'conversationRecords.fromChannel': () => ({ from: now }), 'conversationRecords.dropQuotes': () => ((now = { ...now, kept: now.kept.map((k) => ({ ...k, quotes: [] })) }), null) };
};
const [TAKE_OFF, TAKE] = [/^(Take the words off|إزالة الكلمات عن السجل)$/, /^(Take them off|إزالتها)$/];

export default {
  /** A task made from a promise, and two messages that name it since. */
  task: opened(talk(came(), [7, 2])),
  folded: opened(talk(came(), [7]), []),
  /** Two messages of two days, the later one agreeing to what the other asks. */
  agreed: opened(talk(came({ messages: [{ id: promise.id, channelId: promise.channelId, on: promise.onDay }, { id: agreed.id, channelId: promise.channelId, on: '2027-03-09' }], kept: [{ ...came().kept[0]!, quotes: [quote(promise, { asked: true }), quote({ ...promise, ...agreed } as typeof promise, { on: '2027-03-09' })] }] }))),
  asks: opened(taking(), [...FOLD, TAKE_OFF]),
  taken: opened(taking(), [...FOLD, TAKE_OFF, TAKE]),
  notTaken: opened({ ...taking(), 'conversationRecords.dropQuotes': new Refused('INTERNAL_SERVER_ERROR') }, [...FOLD, TAKE_OFF, TAKE]),
  /** It is only named. */
  named: opened(talk(null, [7])),
  unread: opened({ 'conversationRecords.fromChannel': new Refused('INTERNAL_SERVER_ERROR'), 'conversation.mentionedOn': { messages: [] } }),
  /** A risk that was here already and was linked to a message, for the managers, and for whoever only reads the channel. */
  risk: risk(talk(came({ kept: [{ ...came().kept[0]!, made: false }] }), [4])),
  reader: risk(talk(team), risks.as('yousef')),
  file: served({ at: '/plan/documents/f1', params: { documentId: 'f1' }, answers: { ...archived, 'archive.file': { ...files.guide, fromConversation: { messageId: 'm5', channelId: 'c1', on: '2027-03-09' } }, ...talk(null, [5]) } }, () => <FilePage id="f1" name="User guide" />),
  letter: served({ at: '/plan/documents/outgoing/r1', params: { id: 'r1' }, answers: { 'projects.get': plan['projects.get'], ...around, ...inBoth(pages.draft), ...talk(null, [8]) } }, () => (
    <Pressed each={[/^(More|المزيد)$/, ...FOLD]}>
      <OutgoingPage id="r1" />
    </Pressed>
  )),
};
