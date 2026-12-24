import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { HeardHow, HeardWords } from '@almodeer/i18n';
import { useTell } from '../../kit';
import { freshen } from '../../lib/freshen';
import { rereadMatters } from '../../lib/reread';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDid } from '../../state/history';
import type { Settled, Silent } from './read';

/** What was done about a silence here: its words, and the way back. */
export interface Did {
  words: string;
  undo: () => void;
}

export interface Answers {
  /** Those heard, or not needed, since the page opened. Each keeps its place and says what was done. */
  settled: readonly (Settled & { how: HeardHow | null; did: Did })[];
  /** The owners asked for word from here, by the line. */
  asked: ReadonlyMap<string, Did>;
  settle: (silent: Silent, at: number, how: HeardHow | null) => Promise<boolean>;
  /** A note to the owners on our side. */
  askOwners: (key: string) => Promise<boolean>;
  /** Prepares the message that asks another company, and gives it. It is taken back in the message itself, where nothing was sent yet. */
  write: (key: string) => Promise<string | null>;
  /** The line whose answer is on its way. */
  going: string | null;
  refused: { key: string; error: unknown } | null;
}

/** The answers on Not heard yet. Each is kept with one press and can be taken back the same day; the server says so if it can't be any more. */
export function useAnswers(projectId: string, w: HeardWords): Answers {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const did = useDid();
  const tell = useTell();
  const [settled, setSettled] = useState<Answers['settled']>([]);
  const [asked, setAsked] = useState<Answers['asked']>(new Map());
  const [going, setGoing] = useState<string | null>(null);
  const [refused, setRefused] = useState<Answers['refused']>(null);
  // Who was asked is said on Today too.
  const fresh = () => Promise.all([freshen(qc, [trpc.notHeard.pathFilter()]), rereadMatters(qc)]);

  /** Sends something about a line, and says where it stood why it couldn't be. */
  const send = async <T,>(key: string, what: () => Promise<T>): Promise<T | null> => {
    setRefused(null);
    setGoing(key);
    try {
      return await what();
    } catch (error) {
      setRefused({ key, error });
      return null;
    } finally {
      setGoing(null);
    }
  };

  /** Keeps answers, says so, and gives the way back for whatever the server called them. */
  const make = async (key: string, words: string, answer: () => Promise<string[]>, show: (did: Did) => void, hide: () => void): Promise<boolean> => {
    let ids = await send(key, answer);
    if (!ids) return false;
    const undo = did(
      words,
      async () => {
        await client.notHeard.takeBack.mutate({ projectId, answerIds: ids! });
        await fresh();
        hide();
      },
      async () => {
        ids = await answer();
        show({ words, undo });
        await fresh();
      },
    );
    show({ words, undo });
    tell(words);
    void fresh();
    return true;
  };

  return {
    settled,
    asked,
    going,
    refused,
    settle: (silent, at, how) => {
      const { key } = silent.line;
      const hide = () => setSettled((was) => was.filter((s) => s.line.key !== key));
      return make(
        key,
        how ? w.heardToday[how] : w.notNeeded,
        async () => (await client.notHeard.answer.mutate({ projectId, key, ...(how ? { answer: 'heard' as const, how } : { answer: 'not_needed' as const }) })).answerIds,
        (way) => setSettled((was) => [...was.filter((s) => s.line.key !== key), { ...silent, at, how, did: way }]),
        hide,
      );
    },
    askOwners: (key) =>
      make(
        key,
        w.askedToday,
        async () => [(await client.notHeard.askForWord.mutate({ projectId, key })).answerId],
        (way) => setAsked((was) => new Map([...was, [key, way]])),
        () => setAsked((was) => new Map([...was].filter(([k]) => k !== key))),
      ),
    write: async (key) => {
      const made = await send(key, () => client.notHeard.askForWord.mutate({ projectId, key }));
      if (made) void fresh();
      return made?.outgoingId ?? null;
    },
  };
}
