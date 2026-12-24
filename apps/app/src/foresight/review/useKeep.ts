import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTell } from '../../kit';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDid } from '../../state/history';
import type { PrivateReview } from '../data';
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
  const turn = useRef<Promise<unknown>>(Promise.resolve());
  const { id } = review;

  const send = useCallback(
    async (change: Partial<Kept>, suggested = false) => {
      const key = trpc.privateReview.get.queryKey({ id });
      const now = () => qc.getQueryData(key);
      const put = (values: Partial<Kept>) => qc.setQueryData(key, (was) => was && { ...was, ...values });
      const was = now();
      const before = was && (Object.fromEntries(Object.keys(change).map((k) => [k, was[k as keyof Kept]])) as Partial<Kept>);
      await qc.cancelQueries({ queryKey: key });
      put(change);
      const saved = turn.current.then(() => {
        const { habitKey = null, habitOwn = null, ownWords = null } = { ...now(), ...change };
        return client.privateReview.save.mutate({ id, habitKey, habitOwn: suggested ? null : habitOwn, ownWords, suggested });
      });
      turn.current = saved.catch(() => undefined);
      try {
        await saved;
      } catch (error) {
        if (before) put(before);
        throw error;
      }
    },
    [client, id, qc, trpc],
  );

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
