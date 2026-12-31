/**
 * The instant layer (docs/architecture.md section 7.1): what a person does is on screen in the frame after the press, and the
 * server's answer comes after it. One list of their own changes for the account that is signed in.
 */
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { vibrate } from '../../kit/vibrate';
import { isWeb } from '../../ui/web';
import { waitedFor } from '../beside';
import { goes } from '../heard';
import { httpStatus, useTRPC, useTRPCClient } from '../trpc';
import { Changes, type Around } from './changes';
import type { AnyKind, Drawn, DrawnPath, Pending } from './types';

const Ctx = createContext<Changes | null>(null);

/** Where the app looks for an answer and asks for it again: the one on this device that holds the record. */
function around(qc: QueryClient, trpc: ReturnType<typeof useTRPC>, client: ReturnType<typeof useTRPCClient>): Around {
  const holding = (kind: AnyKind, input: object) =>
    qc.getQueriesData<Drawn[DrawnPath]>({ queryKey: [kind.home.split('.')] }).find((entry): entry is [typeof entry[0], Drawn[DrawnPath]] => entry[1] !== undefined && kind.see(entry[1], input) !== null);
  return {
    client,
    answer: (kind, input) => holding(kind, input)?.[1] ?? null,
    fresh: async (kind, input) => {
      const queryKey = holding(kind, input)?.[0];
      if (!queryKey) return null;
      await qc.refetchQueries({ queryKey, exact: true });
      const answer = qc.getQueryData<Drawn[DrawnPath]>(queryKey);
      return answer ? kind.see(answer, input) : null;
    },
    changed: (error) => httpStatus(error) === 409,
    lost: () => vibrate('refused'),
    // What was changed here is drawn over the pages until they have it, so this waits for them also while an Undo is on its way.
    reread: (kinds) => waitedFor(() => Promise.all([...new Set([...kinds].map((kind) => kind.reread))].map((reread) => reread(qc, trpc)))),
    goes,
  };
}

export function InstantProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const [changes] = useState(() => new Changes(around(qc, trpc, client)));
  // It is on screen already, and would be lost without a word if the page went before its answer came: so the browser asks first.
  const waits = useSyncExternalStore(changes.subscribe, changes.waits, changes.waits);
  useEffect(() => {
    if (!isWeb || !waits) return;
    const leaves = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', leaves);
    return () => window.removeEventListener('beforeunload', leaves);
  }, [waits]);
  return <Ctx.Provider value={changes}>{children}</Ctx.Provider>;
}

export function useChanges(): Changes {
  const changes = useContext(Ctx);
  if (!changes) throw new Error('useChanges needs InstantProvider');
  return changes;
}

/** Given to a query as its `select`: its answer with the person's own changes in it. */
export function useDrawn<P extends DrawnPath>(path: P): (answer: Drawn[P]) => Drawn[P] {
  const changes = useChanges();
  const over = useSyncExternalStore(changes.subscribe, changes.over, changes.over);
  // A new function only when what is drawn changes, so that an answer is gone through again only then.
  return useCallback((answer: Drawn[P]) => changes.draw(path, answer), [changes, path, over]);
}

/** After this long without an answer, it is said that a change is on its way. */
const SLOW = 1000;

/** Whether a change has been on its way for longer than a person would expect: any of theirs, or those to one record. */
export function useSlow(record?: string): boolean {
  const changes = useChanges();
  const first = useSyncExternalStore(changes.subscribe, () => firstOnItsWay(changes.all(), record), () => null);
  const [slow, setSlow] = useState<number | null>(null);
  useEffect(() => {
    if (first === null) return;
    const wait = setTimeout(() => setSlow(first), Math.max(0, first + SLOW - Date.now()));
    return () => clearTimeout(wait);
  }, [first]);
  return first !== null && slow === first;
}

const firstOnItsWay = (list: readonly Pending[], record: string | undefined): number | null =>
  list.find((p) => p.standing !== 'saved' && (record === undefined || p.record === record))?.at ?? null;
