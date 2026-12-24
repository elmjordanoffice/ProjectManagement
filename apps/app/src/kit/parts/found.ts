import { useEffect, useRef } from 'react';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../look';
import { useTell } from './tell';

/** Whoever types has stopped. */
const STOPPED = 500;

/**
 * What a search says to someone who can't see its list change: how much it found, once, when typing stops. The list itself
 * is never a live region, for then every letter would have all of it read out. `found` is a number, or the page's own
 * sentence, and null while the answer is on its way. What was asked `from` the start is there already and isn't told.
 */
export function useFound(asked: string, found: number | string | null, from: string = asked): void {
  const { locale } = useLook();
  const tell = useTell();
  const was = useRef<string | null>(from);
  const says = typeof found === 'number' ? partsWords(locale).results(found) : found;
  useEffect(() => {
    if (was.current === asked) return;
    was.current = null;
    if (!asked || says === null) return;
    const stopped = setTimeout(() => tell(says), STOPPED);
    return () => clearTimeout(stopped);
  }, [asked, says, tell]);
}
