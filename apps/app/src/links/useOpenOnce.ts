import { createContext, useContext, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';

/** Whether the letters are here. A link's page is drawn before they are, and asks for its paper meanwhile. */
export const LettersHere = createContext(true);
/** The pages that a link opens for whoever holds it. */
export const opensPaper = (address: string): boolean => /^\/[pr]\/[^/]/.test(address);

/**
 * What a link opens, asked for once in one visit whatever renders the page again: every opening is counted. It `waits` for
 * its letters too, so that no word of the paper is drawn in one face and then in another.
 */
export function useOpenOnce<T>(ask: () => Promise<T>) {
  const { data, isError, isPending, isIdle, mutate } = useMutation({ mutationFn: ask });
  const letters = useContext(LettersHere);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    mutate();
  }, [mutate]);
  return { data, failed: isError, waits: isIdle || isPending || !letters, again: () => mutate() };
}
