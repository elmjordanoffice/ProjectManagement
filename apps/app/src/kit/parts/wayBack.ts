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
/** How many things stood over each page on the entry it was last seen on. */
const seen = new Map<string | undefined, number>();

const entry = (): Entry => (window.history.state as Entry | null) ?? {};
const address = () => window.location.pathname + window.location.search + window.location.hash;

/**
 * Where the browser is, by its own entry or by what it says of the one it went to. The router writes its own over what the
 * browser remembers of an entry whenever the page's address changes, as when a filter is chosen in a sheet, so an entry that
 * says nothing is the one its page was last seen on.
 */
function look(of: Entry = entry()): { id: string | undefined; over: number; address: string } {
  const { id, over = seen.get(id) ?? 0 } = of;
  seen.set(id, over);
  at = { id, over, address: address() };
  return at;
}

/** An entry for what is open and has none yet. */
function raise(): void {
  const now = look();
  if (now.over >= open.length) return;
  // The page's own entry says how it stands as well, to be told from the one that is laid over it.
  window.history.replaceState({ ...entry(), over: now.over }, '');
  window.history.pushState({ ...entry(), over: open.length }, '');
  look();
}

function wentBack({ state }: PopStateEvent): void {
  const from = at;
  // By the time this hears of it the entry may have been written over.
  const now = look((state as Entry | null) ?? {});
  // Another page, the way forward, or back from another page to where this one was left.
  if (!from || now.id !== from.id || now.over >= from.over) return;
  if (now.address !== from.address) {
    // What was chosen in the sheet, such as a filter, is in the page's address, and stays chosen. The router reads it after this.
    now.address = from.address;
    window.history.replaceState(entry(), '', from.address);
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

// From the start, and not once something opens: the window tells whoever asked first, whatever they asked for, and the router
// writes over the entry it goes to. Heard after it, the way back would be one to nowhere, and what is open would stay.
if (typeof window !== 'undefined') window.addEventListener('popstate', wentBack, true);

/** Whether the browser's way back leads to an address. Whoever keeps the places of a visit says so (`shell/usePlaces.ts`); the apps have a way back of their own. */
export const cameFrom: { there: (href: string) => boolean } = { there: () => false };

/** While `on`, the way back does this instead of leaving the page. */
export function useWayBack(on: boolean, close: () => void): void {
  const now = useRef(close);
  useEffect(() => {
    now.current = close;
    if (!isWeb || !on) return;
    // The router has written the page's address a moment after the page drew it.
    const later = requestAnimationFrame(() => look());
    return () => cancelAnimationFrame(later);
  });
  useEffect(() => {
    if (!isWeb || !on) return;
    const own = () => now.current();
    open.push(own);
    raise();
    return () => {
      open.splice(open.indexOf(own), 1);
    };
  }, [on]);
}
