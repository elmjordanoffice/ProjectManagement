import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTell } from '../../kit';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDid } from '../../state/history';
import type { PrivateReview } from '../data';
import { inTurn } from './inTurn';
import type { Kept } from './read';

/** The two things a person keeps on a review, each for itself. */
export type Part = 'words' | 'habit';

export interface Keep {
  /** Keeps a part of the review, says so, and gives the way back. Null where it wasn't kept: then `refused` says which part, and why. */
  keep: (part: Part, change: Partial<Kept>, words: string, more?: { suggested?: boolean; onBack?: () => void }) => Promise<(() => void) | null>;
  /** The part that is on its way. */
  going: Part | null;
  refused: { part: Part; error: unknown } | null;
}

/** Keeps the reader's own words and their habit. The server takes both in one row, so what is kept goes one after the other, each with what the other left. */
export function useKeep(review: PrivateReview): Keep {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const did = useDid();
  const tell = useTell();
  const [going, setGoing] = useState<Part | null>(null);
  const [refused, setRefused] = useState<Keep['refused']>(null);
  const { id } = review;

  const inLine = useMemo(() => {
    const key = trpc.privateReview.get.queryKey({ id });
    const send = inTurn<Kept, { suggested: boolean }>({
      now: () => qc.getQueryData(key),
      put: (values) => void qc.setQueryData(key, (was) => was && { ...was, ...values }),
      save: ({ habitKey = null, habitOwn = null, ownWords = null }, { suggested }) => client.privateReview.save.mutate({ id, habitKey, habitOwn: suggested ? null : habitOwn, ownWords, suggested }),
    });
    return { send, cancel: () => qc.cancelQueries({ queryKey: key }) };
  }, [client, id, qc, trpc]);
  const send = async (change: Partial<Kept>, suggested = false) => {
    await inLine.cancel();
    await inLine.send(change, { suggested });
  };

  const keep: Keep['keep'] = async (part, change, words, { suggested = false, onBack } = {}) => {
    const before = Object.fromEntries(Object.keys(change).map((k) => [k, review[k as keyof Kept]])) as Partial<Kept>;
    setRefused(null);
    setGoing(part);
    try {
      await send(change, suggested);
    } catch (error) {
      setRefused({ part, error });
      return null;
    } finally {
      setGoing(null);
    }
    tell(words);
    return did(
      words,
      async () => {
        await send(before);
        onBack?.();
      },
      () => send(change),
    );
  };
  return { keep, going, refused };
}
