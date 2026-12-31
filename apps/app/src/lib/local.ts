import { device } from './device';

/**
 * What the app keeps on this device by a name, there again when it is opened: in the browser's store, which every tab reads at
 * once, or in the phone app's own folder (`device.ts`).
 *
 * One rule for all of it: it carries the person in its name (`keptKey` in `lib/kept.ts`) and is forgotten when they sign out. The
 * few that stay say nothing of anybody, and are listed here with the reason. No other name can be written.
 */
export const STAYS = {
  locale: 'the language of sign-in, before anybody is known',
  appearance: 'light or dark there, before anybody is known',
  sidebar: 'whether the frame stands folded',
  letters: 'which of the app’s own font files this browser has fetched, so that the next page waits for them',
  lastWayIn: 'which way of signing in worked here last, for sign-in to put first',
  justSignedIn: 'that somebody is signing in, until the account has opened',
  signOutOwed: 'that somebody signed out and the server hasn’t heard of it yet',
  sessionEnded: 'that a session ran out here, for sign-in to say so, until somebody has signed in',
  cacheOwner: 'whose pages this device keeps: signing out empties it, which every tab hears',
  server: 'which copy of Almodeer the phone app talks to',
  opened: 'that the phone app was opened here before, so that a new one starts without what an earlier one left in the phone’s safe',
} as const;

/** The name of something kept for one person: `keptKey` makes it. */
export type KeptKey = `kept.${string}`;
export type DeviceKey = keyof typeof STAYS | KeptKey;

const APP = 'almodeer.';
const storage = device;
const memory = new Map<string, string>();

export const local = {
  get(key: DeviceKey): string | null {
    const k = `${APP}${key}`;
    return storage ? storage.getItem(k) : (memory.get(k) ?? null);
  },
  set(key: DeviceKey, value: string | null): void {
    const k = `${APP}${key}`;
    if (storage) {
      if (value === null) storage.removeItem(k);
      else storage.setItem(k, value);
    } else if (value === null) memory.delete(k);
    else memory.set(k, value);
  },
  /** The names of everything kept for one person whose name begins with `start`. */
  names(start: KeptKey): KeptKey[] {
    const all = storage ? Array.from({ length: storage.length }, (_, i) => storage.key(i)!) : [...memory.keys()];
    return all.filter((k) => k.startsWith(`${APP}${start}`)).map((k) => k.slice(APP.length) as KeptKey);
  },
  /** Forgets everything of the app's but what stays, and what is spared. */
  forgetAll(spared: (key: string) => boolean = () => false): void {
    const all = storage ? Array.from({ length: storage.length }, (_, i) => storage.key(i)!) : [...memory.keys()];
    for (const k of all) {
      if (!k.startsWith(APP)) continue;
      const key = k.slice(APP.length);
      if (key in STAYS || spared(key)) continue;
      if (storage) storage.removeItem(k);
      else memory.delete(k);
    }
  },
};
