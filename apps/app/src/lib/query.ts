import { QueryClient, onlineManager, type Query } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { useSyncExternalStore } from 'react';
import superjson from 'superjson';
import { forgetKept } from './kept';
import { kv } from './kv';
import { local } from './local';
import { httpStatus, setRequestOrg } from './trpc';

export const queryClient = new QueryClient({
  defaultOptions: {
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
 * Offline read: answers the person has already seen are kept in IndexedDB on the web, so pages
 * they opened stay readable without a connection. Cleared on sign-out and when someone else signs in.
 */
export const persister = kv.available
  ? createAsyncStoragePersister({
      storage: kv,
      key: 'almodeer.cache',
      serialize: (data) => superjson.stringify(data),
      deserialize: (text) => superjson.parse(text),
      throttleTime: 1000,
    })
  : null;

/** Only project answers are kept for offline reading; sign-in state and server settings are always asked afresh. */
export function shouldPersist(query: Query): boolean {
  const root = query.queryKey[0];
  return query.state.status === 'success' && root !== 'session' && root !== 'serverConfig';
}

export const PERSIST_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
/** Raised when the shape of cached answers changes, so an old cache is discarded rather than misread. */
export const CACHE_VERSION = 'phase0-1';

export async function clearLocalData(): Promise<void> {
  queryClient.clear();
  local.set('cacheOrg', null);
  // Filters, saved views and recent palette items say what the person looked at.
  forgetKept();
  if (persister) await persister.removeClient();
}

const isAccount = (q: Query) => JSON.stringify(q.queryKey[0]) === JSON.stringify(['me', 'get']);

/**
 * Makes requests act in an organisation. Answers are kept under keys that do not name the
 * organisation, so when it changes everything but the person's own account is forgotten first:
 * one organisation's projects are never shown, or sent back, under another's name. The
 * organisation the kept answers belong to is remembered, so a reload in the same one keeps them.
 */
export function actIn(orgId: string): void {
  const kept = local.get('cacheOrg');
  if (kept !== orgId) {
    if (kept !== null) {
      queryClient.removeQueries({ predicate: (q) => !isAccount(q) });
      if (persister) void persister.removeClient();
    }
    local.set('cacheOrg', orgId);
  }
  setRequestOrg(orgId);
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
