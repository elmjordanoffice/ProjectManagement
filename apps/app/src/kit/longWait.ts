import { useEffect, useState } from 'react';

/** Nothing is drawn for a wait shorter than this: it would only blink. */
const LONG = 300;

/** Whether whoever asks has been there for longer than a short wait. What is drawn for a wait is drawn only then, and has its room from the start. */
export function useLongWait(): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const wait = setTimeout(() => setLong(true), LONG);
    return () => clearTimeout(wait);
  }, []);
  return long;
}
