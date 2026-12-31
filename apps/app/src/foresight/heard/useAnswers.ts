import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { HeardHow, HeardWords } from '@almodeer/i18n';
import { useTell } from '../../kit';
import { freshen } from '../../lib/freshen';
import { rereadMatters } from '../../lib/reread';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDid } from '../../state/history';
import { standAgain, type Settled, type Silent } from './read';

/** What was done about a silence here: its words, and the way back. */
export interface Did {
  words: string;
  undo: () => void;
}

/** What was heard: how it came, the day it came, and what was said where somebody wrote it. */
export interface Heard {
  how: HeardHow;
  on: string;
  note: string | null;
}

export interface Answers {
  /** Those heard, or not needed (`heard` null), since the page opened. Each keeps its place and says what was done, with what was said or why. */
  settled: readonly (Settled & { heard: Heard | null; note: string | null; did: Did; /** Adds why it isn't needed, to an answer that holds without it. */ explain: (why: string) => Promise<boolean> })[];
  /** The owners asked for word from here, by the line. */
  asked: ReadonlyMap<string, Did>;
  settle: (silent: Silent, at: number, heard: Heard | null) => Promise<boolean>;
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

  /**
   * Keeps answers, says so, and gives the way back for whatever the server called them, and the way to answer the same once more in
   * their place, with what was written since.
   */
  const make = async (key: string, words: string, answer: (replaces?: string[]) => Promise<string[]>, show: (did: Did, again: () => Promise<boolean>) => void, hide: () => void): Promise<boolean> => {
    let ids = await send(key, () => answer());
    if (!ids) return false;
    // An Undo pressed while more is being kept takes back what is kept by then.
    let keeping: Promise<unknown> = Promise.resolve();
    const again = () => {
      const more = send(key, () => answer(ids!)).then((next) => {
        if (next) ids = next;
        return !!next;
      });
      keeping = more;
      return more;
    };
    const undo = did(
      words,
      async () => {
        await keeping;
        await client.notHeard.takeBack.mutate({ projectId, answerIds: ids! });
        hide();
        await fresh();
      },
      async () => {
        ids = await answer();
        show({ words, undo }, again);
        await fresh();
      },
    );
    show({ words, undo }, again);
    tell(words);
    void fresh();
    return true;
  };

  return {
    settled,
    asked,
    going,
    refused,
    settle: (silent, at, heard) => {
      const { key } = silent.line;
      const others = (was: Answers['settled']) => was.filter((s) => s.line.key !== key);
      let note = heard?.note ?? null;
      return make(
        key,
        heard ? w.heardBy(heard.how, heard.on) : w.notNeeded,
        async (replaces) => {
          const what = heard ? { answer: 'heard' as const, how: heard.how, on: heard.on } : { answer: 'not_needed' as const };
          return (await client.notHeard.answer.mutate({ projectId, key, ...what, ...(note ? { note } : {}), replaces })).answerIds;
        },
        (way, again) => {
          const show = () => setSettled((was) => [...others(was), { ...silent, at, heard, note, did: way, explain }]);
          const explain = async (why: string) => {
            const before = note;
            note = why;
            const kept = await again();
            if (!kept) note = before;
            else show();
            return kept;
          };
          show();
        },
        () => {
          qc.setQueryData(trpc.notHeard.list.queryKey({ projectId }), (was) => was && { ...was, lines: standAgain(was.lines, { ...silent, at }) });
          setSettled(others);
        },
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
