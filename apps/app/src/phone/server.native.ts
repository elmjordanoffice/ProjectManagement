import { useSyncExternalStore } from 'react';
import type { AddressFault } from '@almodeer/i18n';
import { apiUrl } from '../lib/config.native';
import { local } from '../lib/local';
import { clearLocalData } from '../lib/query';
import { forgetSession } from '../lib/safe.native';
import { askServer, serverOf } from './address';

/** Which server the phone app talks to, and whether another is being chosen. Until that one has answered, the one before stays. */
let now = { server: apiUrl(), choosing: false };
const listeners = new Set<() => void>();
const turn = (next: typeof now) => {
  now = next;
  for (const heard of listeners) heard();
};

export const useServer = () =>
  useSyncExternalStore(
    (heard) => {
      listeners.add(heard);
      return () => void listeners.delete(heard);
    },
    () => now,
  );

export const chooseAnother = (): void => turn({ ...now, choosing: true });
export const stayHere = (): void => turn({ ...now, choosing: false });

const BUILT_FOR = process.env.EXPO_PUBLIC_API_URL;
const open = (address: string) => __DEV__ || address === BUILT_FOR;

/** Goes over to the server that somebody typed, or says why not. Another server knows nobody who was signed in at the one before, and nothing of theirs stays on the phone. */
export async function goTo(typed: string): Promise<AddressFault | null> {
  const asked = serverOf(typed, open);
  if (!asked) return 'none';
  const found = await askServer(asked, open);
  if ('why' in found) return found.why;
  if (found.server !== now.server) {
    await forgetSession();
    await clearLocalData({ signedOut: true });
    local.set('signOutOwed', null);
    local.set('server', found.server);
  }
  turn({ server: found.server, choosing: false });
  return null;
}
