/**
 * Whose pages this device keeps: one account at a time, written where every tab of the browser reads it. A tab that signs out
 * clears it, and every other tab hears of it from the browser. A tab that was asleep then looks when it is woken.
 */
import { local } from './local';

const NAME = 'cacheOwner';

/** Whose answers this device is keeping, or null before anyone has signed in on it and after they signed out. */
export const cacheOwner = (): string | null => local.get(NAME);

export const setCacheOwner = (userId: string | null): void => local.set(NAME, userId);

const ENDED = 'sessionEnded';

/** Whether whoever was here last didn't sign out: their session ran out. */
export const sessionEnded = (): boolean => local.get(ENDED) !== null;
export const setSessionEnded = (ended: boolean): void => local.set(ENDED, ended ? '1' : null);

/** Whose session ran out in this tab: the address it stands on is theirs. A browser loads the app anew for sign-in, so the tab holds it over that. */
const LEFT = 'almodeer.leftBy';
const tab = typeof sessionStorage === 'undefined' ? null : sessionStorage;
let leftBy = tab?.getItem(LEFT) ?? null;

export function setLeftBy(userId: string | null): void {
  leftBy = userId;
  try {
    if (userId === null) tab?.removeItem(LEFT);
    else tab?.setItem(LEFT, userId);
  } catch {
    // Without room for it the next person to sign in here is shown the address, which opens nothing that isn't theirs.
  }
}

/** Whether this tab stands on the page of somebody other than whoever signed in now, which is asked once. */
export function leftByAnother(userId: string): boolean {
  const others = leftBy !== null && leftBy !== userId;
  setLeftBy(null);
  return others;
}

/** Calls `look` whenever another tab may have changed whose pages are kept. The phone apps have no other tabs, and no such events. */
export function watchOwner(look: () => void): void {
  if (typeof addEventListener === 'undefined') return;
  // A key of null is the whole store being emptied at once.
  addEventListener('storage', ({ key }) => {
    if (key === null || key === `almodeer.${NAME}`) look();
  });
  addEventListener('pageshow', look);
  addEventListener('focus', look);
}
