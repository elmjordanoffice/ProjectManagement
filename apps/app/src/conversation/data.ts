/**
 * The project's conversation in the app (docs/conversation.md section 5.7): the page that is held, kept up to date while it
 * is open, and what waits to be recorded or came from it. Nothing here asks or keeps who has read, who is there or who is
 * writing.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { listen } from '../lib/stream';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { everyMessage, joinNews, joinPage, joinReplies, undrawn, type Held } from './hold';
import { forgetRemoved } from './turned';

export type Waiting = AppRouterOutputs['conversationRecords']['waiting'];
export type WaitingCard = Waiting['cards'][number];
export type Recorded = AppRouterOutputs['conversationRecords']['recorded'];
export type RecordedView = Recorded['records'][number];
export type RecordView = RecordedView['record'];
export type RecordCard = Held['messages'][number]['records'][number];
export type OpenRecord = Extract<RecordCard, { open: true }>;
export type Prefill = AppRouterOutputs['conversationRecords']['prefill'];
export type Details = AppRouterOutputs['conversation']['details'];

/** More of what is there: it is being read, or why it couldn't be. */
export type More = 'reading' | { error: unknown };

/** While Deputy reads what is new, the page asks again this often. */
const READING_MS = 2_000;

/** The channel's page, at the newest or around one message, and how more of it is read. */
export function useChannel(projectId: string, around: string | null) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { org } = useSession();
  // It is joined to from then on, so nothing but coming here reads it anew: that would take away what was read further back.
  const options = trpc.conversation.page.queryOptions({ projectId, ...(around ? { around } : {}) }, { staleTime: Infinity, refetchOnMount: 'always', refetchOnWindowFocus: false, refetchOnReconnect: false });
  const page = useQuery(options);
  const key = JSON.stringify(options.queryKey);
  const change = useCallback((next: (held: Held) => Held) => qc.setQueryData(options.queryKey, (was: Held | undefined) => was && next(was)), [qc, key]);

  const held = page.data;
  useEffect(() => {
    if (held) forgetRemoved([...held.onTop, ...everyMessage(held)]);
  }, [held]);

  const asking = useRef<{ again: boolean; done: Promise<void> } | null>(null);
  /** Reads what is new, and is through once that stands here. Asked while it is being read, it is read once more after. */
  const news = useCallback((): Promise<void> => {
    if (asking.current) {
      asking.current.again = true;
      return asking.current.done;
    }
    const mine = { again: true, done: Promise.resolve() };
    asking.current = mine;
    const read = async () => {
      try {
        while (mine.again) {
          mine.again = false;
          // The page itself may be on its way, read before what is new. It would take the place of what had joined, so it comes first.
          if (qc.getQueryState(options.queryKey)?.fetchStatus === 'fetching') await qc.fetchQuery({ ...options, staleTime: 0 }).catch(() => {});
          const held = qc.getQueryData(options.queryKey);
          if (!held?.channel.id) {
            await qc.invalidateQueries({ queryKey: options.queryKey });
            continue;
          }
          const got = await client.conversation.newer.query({ channelId: held.channel.id, after: held.lastNumber, asOf: held.asOf, photos: undrawn(held) });
          // Also of one further back than the page that is held.
          forgetRemoved(got.messages);
          // What is sent here stands in Documents as well, as long as it stands here.
          if (got.gap || got.messages.length || got.thumbnails.length) for (const of of [trpc.archive.items, trpc.archive.thumbnails]) void qc.invalidateQueries(of.pathFilter());
          if (got.gap) await qc.invalidateQueries({ queryKey: options.queryKey });
          else change((was) => joinNews(was, got) ?? was);
        }
      } catch {
        // The stream says so again, or the next time it opens reads it.
      } finally {
        asking.current = null;
      }
    };
    mine.done = read();
    return mine.done;
  }, [client, trpc, qc, key, change]);

  const heldProposals = useCallback(() => void qc.invalidateQueries(trpc.conversationRecords.pathFilter()), [qc, trpc]);
  useEffect(
    () =>
      listen(`/api/projects/${projectId}/conversation/events?org=${org.id}`, {
        again: () => {
          void news();
          heldProposals();
        },
        on: {
          talk: () => {
            void news();
            heldProposals();
          },
          proposal: heldProposals,
        },
      }),
    [projectId, org.id, news, heldProposals],
  );

  /** What more is being read, or couldn't be: the page's two ends, and the replies under a message by its id. */
  const [more, setMore] = useState<Readonly<Record<string, More | undefined>>>({});
  const reading = useRef(new Set<string>());
  const readMore = useCallback(async (of: string, read: () => Promise<void>) => {
    if (reading.current.has(of)) return;
    reading.current.add(of);
    const say = (now: More | undefined) => setMore((was) => ({ ...was, [of]: now }));
    say('reading');
    try {
      await read();
      say(undefined);
    } catch (error) {
      say({ error });
    } finally {
      reading.current.delete(of);
    }
  }, []);
  const further = useCallback(
    (end: 'older' | 'newer') => {
      const held = qc.getQueryData(options.queryKey);
      const from = end === 'older' ? held?.messages[0]?.number : held?.messages.at(-1)?.number;
      if (!held || from === undefined || !(end === 'older' ? held.hasOlder : held.hasNewer)) return;
      void readMore(end, async () => {
        const got = await client.conversation.page.query({ projectId, channelId: held.channel.id, ...(end === 'older' ? { before: from } : { after: from }) });
        change((was) => joinPage(was, got, end));
      });
    },
    [client, qc, key, projectId, change, readMore],
  );
  const earlier = useCallback(
    (messageId: string, before: number) =>
      void readMore(messageId, async () => {
        const got = await client.conversation.replies.query({ messageId, before });
        change((was) => joinReplies(was, messageId, got.replies));
      }),
    [client, change, readMore],
  );

  return { page, news, further, more, earlier, change, reread: () => qc.invalidateQueries({ queryKey: options.queryKey }) };
}

export type Channel = ReturnType<typeof useChannel>;

/** What waits to be recorded from the channel, and what came of it. */
export function useKept(projectId: string) {
  const trpc = useTRPC();
  const waiting = useQuery(trpc.conversationRecords.waiting.queryOptions({ projectId }, { refetchInterval: (q) => (q.state.data?.deputy.reading?.running ? READING_MS : false) }));
  const recorded = useQuery(trpc.conversationRecords.recorded.queryOptions({ projectId }));
  return { waiting, recorded };
}
