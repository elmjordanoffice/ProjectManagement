import { QueryClient, onlineManager, type Query } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { useSyncExternalStore } from 'react';
import superjson from 'superjson';
import { kv } from './kv';
import { httpStatus } from './trpc';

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
  if (persister) await persister.removeClient();
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}
