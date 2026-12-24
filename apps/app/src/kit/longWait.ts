import { createContext, useContext, useEffect, useState } from 'react';

/** Nothing is drawn for a wait shorter than this: it would only blink. */
const LONG = 300;

/** Whoever drew this has waited already, so that what is in it is seen at once. */
export const Waited = createContext(false);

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
  const already = useContext(Waited);
  const long = useWaited(LONG);
  return already || long;
}
