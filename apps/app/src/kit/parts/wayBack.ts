/**
 * On a phone the way back closes what is open over a page before it leaves the page. What opens stands on an entry of its own
 * in the browser's history, over the page's and with the page's own name, so the router sees no other page when it goes.
 *
 * The browser can't be told to drop an entry without going back, and going back while a page is being opened would take that
 * page away. So an entry whose sheet was closed by its button stays, for the next one that opens. The way back passes over
 * it by itself, and never takes a press that does nothing.
 */
import { useEffect, useRef } from 'react';
import { isWeb } from '../../ui/web';

/** What the browser remembers of an entry: the page's name, as the router gave it, and how many things stand over the page. */
interface Entry {
  id?: string;
  over?: number;
}

/** What is open, the latest last, and what closes each. */
const open: (() => void)[] = [];
/** The entry the browser is on, as it was last seen, and the page's address there. */
let at: { id: string | undefined; over: number; address: string } | null = null;

const entry = (): Entry => (window.history.state as Entry | null) ?? {};
const address = () => window.location.pathname + window.location.search + window.location.hash;

/** Where the browser is. The router writes its own over what the browser remembers of an entry whenever the page's address changes. */
function look(): void {
  const { id, over = 0 } = entry();
  at = { id, over: at && id === at.id ? at.over : over, address: address() };
}

/** An entry for what is open and has none yet. */
function raise(): void {
  look();
  if (!at || at.over >= open.length) return;
  at.over = open.length;
  window.history.pushState({ ...entry(), over: at.over }, '');
}

function wentBack(): void {
  const from = at;
  const now = entry();
  at = { id: now.id, over: now.over ?? 0, address: address() };
  // Another page, or the way forward.
  if (!from || at.id !== from.id || at.over >= from.over) return;
  if (at.address !== from.address) {
    // What was chosen in the sheet, such as a filter, is in the page's address, and stays chosen. The router reads it after this.
    at.address = from.address;
    window.history.replaceState(now, '', from.address);
  }
  const last = open.at(-1);
  if (!last) {
    window.history.back();
    return;
  }
  last();
  // One that has more to ask stays open, and keeps an entry to be closed by.
  setTimeout(raise, 100);
}

/** Whether the browser's way back leads to an address. Whoever keeps the places of a visit says so (`shell/usePlaces.ts`); the apps have a way back of their own. */
export const cameFrom: { there: (href: string) => boolean } = { there: () => false };

/** While `on`, the way back does this instead of leaving the page. */
export function useWayBack(on: boolean, close: () => void): void {
  const now = useRef(close);
  useEffect(() => {
    now.current = close;
    if (!isWeb || !on) return;
    // The router has written the page's address a moment after the page drew it.
    const later = requestAnimationFrame(look);
    return () => cancelAnimationFrame(later);
  });
  useEffect(() => {
    if (!isWeb || !on) return;
    const own = () => now.current();
    // Before the router, which hears of it as well.
    window.addEventListener('popstate', wentBack, true);
    open.push(own);
    raise();
    return () => {
      open.splice(open.indexOf(own), 1);
    };
  }, [on]);
}
