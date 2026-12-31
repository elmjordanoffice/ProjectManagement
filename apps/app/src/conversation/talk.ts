/** What every part of the Conversation page shares: what is held of the channel, and what a press in it does. */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { uuidv7, type RecordDraft } from '@almodeer/domain';
import type { TalkWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTell } from '../kit/parts';
import { openFileLink } from '../lib/files';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { useLook } from '../kit/look';
import type { Channel, RecordedView, Waiting, WaitingCard } from './data';
import { everyMessage, type Held, type Said, type Thread } from './hold';
import { toSend } from './naming';
import { outbox, useOutboxPlace, type Unsent, type Written } from './outbox';

/** What is open over the page. */
export type Opened =
  | { is: 'turn'; from: { messageId: string } | { proposalId: string } }
  | { is: 'said' | 'announce' | 'files' | 'find' }
  | { is: 'photo'; file: Said['files'][number] }
  | { is: 'keep'; files: Said['files'] }
  | { is: 'remove'; said: Said };

export type RecordDone = AppRouterOutputs['conversationRecords']['record'];

/** What is being written, and to whom. */
export type Answering = { how: 'reply' | 'edit'; said: Said } | null;

export interface Talk {
  w: TalkWords;
  projectId: string;
  held: Held;
  waiting: Waiting | null;
  /** What each message became, by the message. */
  became: ReadonlyMap<string, readonly RecordedView[]>;
  /** There is room for the cards beside the messages. */
  beside: boolean;
  /** Runs the project, so a client's request has a page for them. */
  manages: boolean;
  /** Puts what was sent here among the project's own files. */
  keeps: boolean;
  acts: Acts;
  /** The message that was gone to, for a moment. */
  lit: string | null;
  /** Goes to a message and lights it, reading the page around it where it isn't held. */
  to: (messageId: string) => void;
  open: (what: Opened) => void;
  answer: (to: Answering) => void;
}

export const TalkContext = createContext<Talk | null>(null);

export function useTalk(): Talk {
  const talk = useContext(TalkContext);
  if (!talk) throw new Error('useTalk outside the Conversation page');
  return talk;
}

export interface Acts {
  /** A press on this is still being answered. */
  busy: (key: string) => boolean;
  /** Why the last press on it did nothing, for the words beside it. */
  why: (key: string) => { error?: unknown; why?: string } | null;
  /** What a message was made into on this visit, with the way back. */
  undoOf: (messageId: string) => (() => void) | null;
  /** Records a card as it reads. */
  keep: (card: WaitingCard) => Promise<void>;
  /** After a record was made or linked: says it, keeps the way back, and has the pages read it. */
  settled: (messageId: string, done: RecordDone) => Promise<void>;
  dismiss: (card: WaitingCard) => Promise<void>;
  sayRight: (card: WaitingCard) => Promise<void>;
  notMine: (card: WaitingCard) => Promise<void>;
  pin: (said: Said) => Promise<void>;
  gotIt: (said: Said) => Promise<void>;
  endAnnouncement: (said: Said) => Promise<void>;
  /** Downloads a file. */
  save: (fileId: string) => Promise<void>;
  deputyReads: (reads: boolean) => Promise<void>;
  send: (written: Written, replyTo: string | null) => Promise<void>;
  sendAgain: (one: Unsent) => Promise<void>;
  /** Takes away what wasn't sent. */
  takeAway: (one: Unsent) => void;
  /** Says what a panel's press did, once the panel is gone. */
  said: (words: string) => void;
  /** Has everything a record can change read again. The channel's page is joined to by its own stream. */
  reread: () => Promise<unknown>;
  /** Has what is new in the channel read now, without waiting for its stream. */
  fresh: () => Promise<void>;
  /** The refusal in the conversation's own words, for a panel's foot. */
  refusal: (error: unknown) => { error?: unknown; why?: string };
}

/** The kind, the day and the title a record is called by, for the line under its message. */
const says = (w: TalkWords, { kind, record }: RecordDone): string => {
  const due = record.type === 'plan_task' ? record.due : null;
  return w.becameWords(kind, { due, open: record.type === 'decision' && !record.decided });
};

/** What a press on the page does. Each says why where it was refused, beside what was pressed. */
export function useActs(projectId: string, w: TalkWords, channel: Channel): Acts {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const did = useDid();
  const tell = useTell();
  const say = useSaid();
  const { locale, m } = useLook();
  const { news, change } = channel;
  const [going, setGoing] = useState<ReadonlySet<string>>(new Set());
  const [refused, setRefused] = useState<Readonly<Record<string, { error?: unknown; why?: string }>>>({});
  const [undos, setUndos] = useState<Readonly<Record<string, () => void>>>({});
  const now = useRef(going);
  const place = useOutboxPlace();

  const refusal = useCallback(
    (error: unknown) => {
      const why = w.refused(errorCode(error));
      return why ? { why } : { error };
    },
    [w],
  );
  const reread = useCallback(() => {
    const page = JSON.stringify(trpc.conversation.page.queryKey()[0]);
    return qc.invalidateQueries({ predicate: (query) => JSON.stringify(query.queryKey[0]) !== page });
  }, [qc, trpc]);
  const run = async (key: string, doing: () => Promise<unknown>) => {
    if (now.current.has(key)) return;
    now.current = new Set([...now.current, key]);
    setGoing(now.current);
    setRefused(({ [key]: _, ...rest }) => rest);
    try {
      await doing();
    } catch (error) {
      setRefused((was) => ({ ...was, [key]: refusal(error) }));
    } finally {
      now.current = new Set([...now.current].filter((k) => k !== key));
      setGoing(now.current);
    }
  };

  const settled: Acts['settled'] = async (messageId, done) => {
    const words = says(w, done);
    const { undo } = done;
    if (undo) {
      const back = did(words, async () => {
        await client.conversationRecords.undo.mutate({ projectId, ...undo });
        setUndos(({ [messageId]: _, ...rest }) => rest);
        await reread();
      });
      setUndos((was) => ({ ...was, [messageId]: back }));
    }
    tell(words);
    await reread();
  };
  /** Settles a card one way or another, after which it leaves the list. */
  const about = (card: WaitingCard, words: string, doing: () => Promise<unknown>) =>
    run(card.id, async () => {
      await doing();
      tell(words);
      await reread();
    });

  const send = async (one: Unsent) => {
    outbox.put(place, { ...one, failed: null });
    const { words, records } = toSend(one.text, one.named);
    // A new message names only records, since `keep` is for one that is being changed.
    const refs = records.flatMap((r) => ('keep' in r ? [] : [r]));
    const { id, replyTo, files } = one;
    try {
      const sent = await client.conversation.post.mutate({ projectId, channelId: files[0]?.channelId ?? null, id, words, replyTo, files: files.map((f) => f.id), records: refs });
      await news();
      outbox.take(place, sent.id);
    } catch (error) {
      outbox.put(place, { ...one, failed: { why: w.refused(errorCode(error)) } });
    }
  };

  return {
    busy: (key) => going.has(key),
    why: (key) => refused[key] ?? null,
    undoOf: (messageId) => undos[messageId] ?? null,
    refusal,
    fresh: news,
    said: (words) => say.success(words),
    reread,
    settled,
    keep: (card) =>
      run(card.id, async () => {
        const draft: RecordDraft = card.draft;
        const done = await client.conversationRecords.record.mutate({ projectId, proposalId: card.id, pressId: uuidv7(), mark: card.mark, draft, language: locale });
        await settled(card.messageIds[0] ?? card.id, done);
      }),
    dismiss: (card) => about(card, w.dismissed, () => client.conversationRecords.dismiss.mutate({ projectId, proposalId: card.id })),
    sayRight: (card) => about(card, w.saidRight, () => client.conversationRecords.sayRight.mutate({ projectId, proposalId: card.id })),
    notMine: (card) => about(card, w.records.yours.not, () => client.conversationRecords.notACommitment.mutate({ projectId, proposalId: card.id })),
    pin: (said) =>
      run(said.id, async () => {
        const put = (pinned: boolean) => client.conversation.pin.mutate({ messageId: said.id, pinned });
        const fresh = () => Promise.all([news(), qc.invalidateQueries(trpc.conversation.details.pathFilter())]);
        // The next Undo waits for the server's answer, and not for what is new to be read.
        const turn = (pinned: boolean) => put(pinned).then(() => void fresh());
        const { pin, unpin } = w.conversation.actions;
        await put(!said.pinned);
        await fresh();
        const words = said.pinned ? unpin : pin;
        say.success(said.pinned ? w.unpinned : w.conversation.message.pinned, { label: m.plan.undo, run: did(words, () => turn(said.pinned), () => turn(!said.pinned)) });
      }),
    gotIt: (said) => {
      change((held) => ({ ...held, onTop: held.onTop.filter((one) => one.id !== said.id) }));
      return run(said.id, async () => {
        try {
          await client.conversation.gotIt.mutate({ messageId: said.id });
        } catch (error) {
          change((held) => ({ ...held, onTop: [...held.onTop, said] }));
          throw error;
        }
        await qc.invalidateQueries(trpc.conversation.marks.pathFilter());
      });
    },
    endAnnouncement: (said) =>
      run(said.id, async () => {
        await client.conversation.endAnnouncement.mutate({ messageId: said.id });
        await news();
      }),
    save: (fileId) => run(fileId, () => client.conversation.fileLink.mutate({ fileId, save: true }).then(({ url }) => openFileLink(url))),
    deputyReads: (reads) =>
      run('deputy', async () => {
        const turn = async (deputyReads: boolean) => {
          await client.conversation.setDetails.mutate({ projectId, changes: { deputyReads } });
          change((held) => ({ ...held, channel: { ...held.channel, deputyReads } }));
          await reread();
        };
        await turn(reads);
        const words = reads ? w.readBy.started : w.readBy.stopped;
        say.success(words, { label: m.plan.undo, run: did(words, () => turn(!reads), () => turn(reads)) });
      }),
    send: (written, replyTo) => send({ ...written, id: uuidv7(), replyTo, failed: null }),
    sendAgain: send,
    takeAway: (one) => outbox.take(place, one.id),
  };
}

/** The message, and the one its thread stands under: an answer to an answer goes under the first. */
export function threadIn(held: Held, said: Said): Said {
  if (said.replyTo === null) return said;
  return held.messages.find((over: Thread) => over.id === said.replyTo) ?? everyMessage(held).find((one) => one.id === said.replyTo) ?? said;
}
