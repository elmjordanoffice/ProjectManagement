import { createContext, useContext, useEffect, useState } from 'react';

/** Nothing is drawn for a wait shorter than this: it would only blink. */
const LONG = 300;

/** From here on a wait is a slow one: it is said in words, or a page stands without what is still on its way. */
export const SLOW = 8000;

/** Whoever drew this has waited already, so that what is in it is seen at once. */
export const Waited = createContext(false);

/** A page that was waited for on the one before it (`shell/fetched.ts`) has this long to open. */
const OPENS = 1000;
let before = -OPENS;

/** Somebody has waited for a page that opens now without all it needs: what is still to come there is drawn at once. */
export const waitedBefore = (): void => {
  before = performance.now();
};

/** Whether whoever asks has been there for this long. */
export function useWaited(ms: number): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const wait = setTimeout(() => setOver(true), ms);
    return () => clearTimeout(wait);
  }, [ms]);
  return over;
}

/** Whether whoever asks has been there for longer than a short wait. What is drawn for a wait is drawn only then, and has its room from the start. */
export function useLongWait(): boolean {
  const [since] = useState(() => performance.now() - before < OPENS);
  const already = useContext(Waited) || since;
  const long = useWaited(LONG);
  return already || long;
}
