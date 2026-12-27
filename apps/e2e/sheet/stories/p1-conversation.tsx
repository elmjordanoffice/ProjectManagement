import type { AppRouterOutputs } from '@almodeer/server/router';
import Conversation from '../../../app/app/(app)/run/conversation';
import whiteboard from '../../fixtures/conversation/qpp-booking-flow-whiteboard.png';
import captured from '../answers/p1-conversation.json';
import developer from '../answers/p1-mine.json';
import manager from '../answers/p1-today.json';
import { Pressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

type Page = AppRouterOutputs['conversation']['page'];
type Waiting = AppRouterOutputs['conversationRecords']['waiting'];
type Recorded = AppRouterOutputs['conversationRecords']['recorded'];
type Prefill = AppRouterOutputs['conversationRecords']['prefill'];
type Said = Answers & { 'conversation.page': Page; 'conversationRecords.waiting': Waiting; 'conversationRecords.recorded': Recorded; prefill: Record<string, Prefill> };

/** What the demo project's server said on 10 March 2027 to its manager and to a developer, and to the manager once both cards were recorded. */
const { layla, yousef, after } = captured as unknown as { layla: Said; yousef: Said; after: Said };

const drawn = (page: Page): Page => ({ ...page, messages: page.messages.map((m) => ({ ...m, files: m.files.map((f) => ({ ...f, thumbnail: `/${String(whiteboard).replace(/^\.?\//, '')}` })) })) });
/** The day everybody had read to: yesterday's last message. */
const READ_TO = 7;

/** The conversation as it is read again after each press. */
function living(said: Said, frame: object, over: Answers = {}): Answers {
  let page = drawn({ ...said['conversation.page'], place: READ_TO });
  let waiting = said['conversationRecords.waiting'];
  let recorded = said['conversationRecords.recorded'];
  const out = (proposalId: string) => {
    waiting = { ...waiting, cards: waiting.cards.filter((card) => card.id !== proposalId) };
  };
  const keep = ({ proposalId, draft }: { proposalId: string | null; draft: { kind: string } }) => {
    if (proposalId) out(proposalId);
    recorded = { ...recorded, records: [...after['conversationRecords.recorded'].records.filter((one) => one.kind === draft.kind), ...recorded.records] };
    return { kind: draft.kind, record: after['conversationRecords.recorded'].records.find((one) => one.kind === draft.kind)?.record, undo: proposalId && draft.kind === 'commitment' ? { proposalId, version: 1 } : null };
  };
  return {
    ...frame,
    ...said,
    'conversation.page': () => page,
    'conversation.newer': () => ({ gap: false, messages: [], replyCounts: [], thumbnails: [], onTop: page.onTop.map((m) => m.id), pinned: page.pinned, channel: page.channel, archived: false, asOf: page.asOf, lastNumber: page.lastNumber }),
    'conversation.gotIt': () => {
      page = { ...page, onTop: [] };
      return {};
    },
    'conversationRecords.waiting': () => waiting,
    'conversationRecords.recorded': () => recorded,
    'conversationRecords.prepare': {},
    'conversationRecords.prefill': ({ proposalId, messageId, kind }: { proposalId: string | null; messageId: string | null; kind: string }) =>
      said.prefill[`${proposalId ?? said['conversationRecords.waiting'].cards.find((card) => card.messageIds[0] === messageId)?.id} ${kind}`],
    'conversationRecords.record': keep,
    'conversationRecords.dismiss': ({ proposalId }: { proposalId: string }) => out(proposalId),
    'conversationRecords.sayRight': ({ proposalId }: { proposalId: string }) => out(proposalId),
    'conversationRecords.notACommitment': ({ proposalId }: { proposalId: string }) => out(proposalId),
    ...over,
  };
}

const at = (answers: Answers, params?: Record<string, string>) => served({ at: '/run/conversation', params, answers }, Conversation);
const nothing: Answers = {
  'conversation.page': { ...layla['conversation.page'], messages: [], onTop: [], lastNumber: 0 },
  'conversationRecords.waiting': after['conversationRecords.waiting'],
};
const to = layla['conversation.page'].messages[1]!;
const failed = new Refused('INTERNAL_SERVER_ERROR', 500);
/** Neither the messages before these nor the earlier replies to one can be read. */
const unread: Answers = (() => {
  const page = drawn(layla['conversation.page']);
  const messages = page.messages.map((m) => (m.id === to.id ? { ...m, replies: { ...m.replies, count: m.replies.count + 9 } } : m));
  return { 'conversation.page': ({ before }: { before?: number }) => (before === undefined ? { ...page, messages, hasOlder: true } : failed), 'conversation.replies': failed };
})();
const MORE = [
  ['Show earlier replies', 'عرض ردود أقدم'],
  ['Show older messages', 'عرض رسائل أقدم'],
] as const;

const KEEP = [/^(Photo: |صورة: )/, /^(Save in the archive|حفظه في الأرشيف)$/];
/** The whiteboard's photo, kept with the project from here. */
const keeping = (keptAs: string | null) =>
  served(
    {
      at: '/run/conversation',
      answers: living(layla, manager, {
        'conversation.fileLink': { url: `/${String(whiteboard).replace(/^\.?\//, '')}` },
        'conversation.fileText': { textState: 'image', keptAs },
        'conversation.keepFile': { id: 'f1' },
        'archive.items': { items: [{ tags: ['booking'] }], orgTags: ['Design'] },
      }),
    },
    () => (
      <Pressed each={KEEP}>
        <Conversation />
      </Pressed>
    ),
  );

/** The project conversation: the manager's, a developer's own, what was recorded from it, and before anything was said. */
export default {
  team: at(living(layla, manager)),
  mine: at(living(yousef, developer)),
  /** Opened from a link to one message, which stands lit under the head. */
  gone: at(living(layla, manager, { 'conversation.page': { ...drawn(layla['conversation.page']), focus: { messageId: to.id, replyTo: null } } }), { message: to.id }),
  missing: at(living(layla, manager, { 'conversation.page': ({ around }: { around?: string }) => (around ? new Refused('NOT_FOUND', 404) : drawn(layla['conversation.page'])) }), { message: to.id }),
  recorded: at(living({ ...layla, ...after }, manager), { view: 'recorded' }),
  none: at(living(layla, manager), { view: 'recorded' }),
  done: at(living({ ...layla, ...after }, manager)),
  empty: at(living(layla, manager, nothing)),
  archived: at(living(layla, manager, { 'conversation.page': { ...drawn(layla['conversation.page']), archived: true, channel: { ...layla['conversation.page'].channel, may: { read: true, write: false, run: false } } }, 'conversationRecords.waiting': after['conversationRecords.waiting'] })),
  notsent: at(living(yousef, developer, { 'conversation.post': failed })),
  loading: at({ ...manager, ...layla, 'conversation.page': undefined }),
  failed: at({ ...manager, ...layla, 'conversation.page': failed }),
  /** Asked for more, and told in the place of each that it couldn't be read. */
  unread: served({ at: '/run/conversation', answers: living(layla, manager, unread) }, () => (
    <Pressed each={MORE}>
      <Conversation />
    </Pressed>
  )),
  keep: keeping(null),
  /** It is among the project's files already, so the form isn't shown. */
  kept: keeping('f1'),
};
