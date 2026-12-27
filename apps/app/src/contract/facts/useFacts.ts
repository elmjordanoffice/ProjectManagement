/** What a person says of the facts that were read: it is so, it is almost so, it isn't there, look at it again. */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { ends, failed as lose, kept, sentBy, unseen } from '../../lib/fromPanel';
import { errorCode, useTRPC } from '../../lib/trpc';
import { useRefreshContract } from '../useContract';

export type Fact = AppRouterOutputs['reading']['items'][number];
type Reviewing = AppRouterInputs['reading']['review'];
type Each<T> = T extends unknown ? Omit<T, 'itemId' | 'version'> : never;
export type Verdict = Each<Reviewing>;

export function useFacts() {
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const review = useMutation(trpc.reading.review.mutationOptions());
  return useSaying((fact, verdict) => review.mutateAsync({ ...verdict, itemId: fact.id, version: fact.version } as Reviewing), refresh);
}

/** The same, kept by `keep` for each fact, and by `after` once for all of them. */
export function useSaying(keep: (fact: Pick<Fact, 'id' | 'version'>, verdict: Verdict) => Promise<unknown>, after?: () => Promise<unknown>) {
  const [busy, setBusy] = useState<readonly string[]>([]);
  const [failed, setFailed] = useState<{ id: string; error: unknown } | null>(null);
  return {
    /** The facts being kept now. */
    busy,
    failed,
    /** Someone else changed it first: what stands now is on the page. */
    elsewhere: failed ? errorCode(failed.error) === 'changedElsewhere' : false,
    clear: () => setFailed(null),
    say: async (facts: readonly Pick<Fact, 'id' | 'version'>[], verdict: Verdict): Promise<boolean> => {
      const press = sentBy();
      setFailed(null);
      setBusy(facts.map((f) => f.id));
      let all = true;
      // One after another, so that what was kept before one fails is known.
      for (const fact of facts) {
        try {
          await keep(fact, verdict);
        } catch (error) {
          // Whoever has closed the panel is told in a message, by its name, and not a second time where the fact stands.
          if (!press || !unseen(press)) setFailed({ id: fact.id, error });
          ends(press);
          lose(press, error);
          all = false;
          break;
        }
      }
      if (all) kept(press);
      await after?.();
      setBusy([]);
      return all;
    },
  };
}

export type Facts = ReturnType<typeof useFacts>;
