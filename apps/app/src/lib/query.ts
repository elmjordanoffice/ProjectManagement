import { MutationCache, QueryClient, onlineManager, type Query } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { useSyncExternalStore } from 'react';
import superjson from 'superjson';
import { forgetKept } from './kept';
import { kv } from './kv';
import { local } from './local';
import { faultOf } from './readErrorText';
import { rereadAfterConflict, rereadMatters } from './reread';
import { httpStatus, setRequestOrg } from './trpc';

/** Told when a save got no answer: the toasts say so, whatever the page that made it says itself. */
const unanswered = new Set<(error: unknown) => void>();

export function onSaveUnanswered(tell: (error: unknown) => void): () => void {
  unanswered.add(tell);
  return () => void unanswered.delete(tell);
}

/**
 * For a request that saves nothing, such as the link to a file: when no answer comes, the page says in its
 * own words what did not happen, and nobody is told to look whether something was saved.
 */
export const asksForFile = { saysWhy: true } as const;

export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // A change refused because someone changed the record meanwhile reads the pages on screen again.
      void rereadAfterConflict(queryClient, error);
      if (faultOf(error) === 'unreachable' && !mutation.meta?.saysWhy) unanswered.forEach((tell) => tell(error));
    },
    // One that is kept reads what needs the person.
    onSuccess: (_data, _sent, _context, change) => void rereadMatters(queryClient, change.options.mutationKey),
  }),
  defaultOptions: {
    // A save made offline fails at once and says so. Waiting for the connection, it would spin without a word and then
    // run by itself, unseen.
    mutations: { networkMode: 'always' },
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      // An answer of "not allowed" or "not signed in" will not change on a retry.
      retry: (count, error) => {
        const status = httpStatus(error);
        if (status !== null && status >= 400 && status < 500) return false;
        return count < 2;
      },
    },
  },
});

/**
 * The organisation this tab's answers belong to, or null while it holds none of an organisation's
 * answers. Kept in memory, per tab: another tab of the same browser can be in another organisation
 * at the same time, so nothing shared between tabs can say what this one holds.
 */
let answersOrg: string | null = null;

/** The offline copy, with the organisation its answers belong to written beside them. */
type KeptCopy = PersistedClient & { org: string | null };

const storage = kv.available
  ? createAsyncStoragePersister({
      storage: kv,
      key: 'almodeer.cache',
      serialize: (data) => superjson.stringify(data),
      deserialize: (text) => superjson.parse(text),
      throttleTime: 1000,
    })
  : null;

/**
 * Offline read: answers the person has already seen are kept in IndexedDB on the web, so pages
 * they opened stay readable without a connection. Cleared on sign-out and when someone else signs in.
 * Every tab writes the same copy, so it names the organisation of the answers in it, taken when
 * they are (a write comes up to a second later). Reading it back tells the tab whose answers it
 * starts with.
 */
export const persister: Persister | null = storage && {
  persistClient: (client) => {
    const kept: KeptCopy = { ...client, org: answersOrg };
    return storage.persistClient(kept);
  },
  restoreClient: async () => {
    const kept = (await storage.restoreClient()) as KeptCopy | undefined;
    answersOrg = kept?.org ?? null;
    return kept;
  },
  removeClient: () => storage.removeClient(),
};

/** Only project answers are kept for offline reading; sign-in state and server settings are always asked afresh. */
export function shouldPersist(query: Query): boolean {
  const root = query.queryKey[0];
  return query.state.status === 'success' && root !== 'session' && root !== 'serverConfig';
}

export const PERSIST_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/**
 * Once the offline copy is read back, every answer in it is asked for again: the copy shows at
 * once, and the page comes up to date as the answers arrive. Without this, an answer kept less than
 * half a minute before a reload would count as fresh, and the page would show what changed
 * elsewhere in the meantime only half a minute later. Offline, the questions wait for the connection.
 */
export function refreshKept(): void {
  void queryClient.invalidateQueries();
}
/** Raised when the shape of cached answers changes, so an old cache is discarded rather than misread. */
export const CACHE_VERSION = 'phase3-ux-1';

export async function clearLocalData(): Promise<void> {
  queryClient.clear();
  answersOrg = null;
  // Filters, saved views and recent palette items say what the person looked at, and so does Today's scope.
  forgetKept();
  local.forget('todayScope:');
  if (persister) await persister.removeClient();
}

const isAccount = (q: Query) => JSON.stringify(q.queryKey[0]) === JSON.stringify(['me', 'get']);

/**
 * Makes this tab's requests act in an organisation. Answers are kept under keys that do not name
 * the organisation, so when the tab holds another one's answers, everything but the person's own
 * account is forgotten first: one organisation's projects are never shown, or sent back, under
 * another's name. The offline copy follows at its next write, named for the new organisation.
 */
export function actIn(orgId: string): void {
  setRequestOrg(orgId);
  if (answersOrg === orgId) return;
  // Writes of the offline copy made while the old answers go still name the old organisation.
  if (answersOrg !== null) queryClient.removeQueries({ predicate: (q) => !isAccount(q) });
  answersOrg = orgId;
}

/** Whose answers this device is keeping, or null before anyone has signed in on it. */
export function cacheOwner(): string | null {
  return local.get('cacheOwner');
}

/**
 * Answers kept on this device belong to the account that fetched them. When a different account
 * is now signed in (a sign-in link opened on a shared computer, say), everything but the account
 * itself is forgotten before any page shows, so no one sees what was kept for someone else.
 */
export async function keepFor(userId: string): Promise<void> {
  const owner = cacheOwner();
  if (owner !== null && owner !== userId) {
    queryClient.removeQueries({ predicate: (q) => !isAccount(q) });
    answersOrg = null;
    if (persister) await persister.removeClient();
  }
  local.set('cacheOwner', userId);
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}
