/**
 * Android's way back, the button or a swipe from the edge: it closes what is open over a page, or goes a step back in it, before
 * it leaves the page. An iPhone has no such button: there a sheet is pulled down, and a page is pulled aside.
 */
import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { usePageOpen } from '../../lib/here.native';

/** What the way back closes now, the latest last, and when each was opened. */
const open: { since: number; close: () => void }[] = [];
let turns = 0;

/** While `on`, the way back does this instead of leaving the page. */
export function useWayBack(on: boolean, close: () => void): void {
  const now = useRef(close);
  useEffect(() => {
    now.current = close;
  });
  const shown = usePageOpen();
  useEffect(() => {
    if (!on || !shown) return;
    const own = { since: ++turns, close: () => now.current() };
    open.push(own);
    // The one that came last is asked first, and the router, which would leave the page, came before all of them.
    const heard = BackHandler.addEventListener('hardwareBackPress', () => {
      own.close();
      return true;
    });
    return () => {
      heard.remove();
      open.splice(open.indexOf(own), 1);
    };
  }, [on, shown]);
}

/** The way back in a window that stands over the page: the system tells that window alone. What was opened in it since goes first. */
export function useWindowBack(onClose: () => void): () => void {
  const [since] = useState(() => ++turns);
  return () => {
    const last = open.at(-1);
    if (last && last.since > since) last.close();
    else onClose();
  };
}
