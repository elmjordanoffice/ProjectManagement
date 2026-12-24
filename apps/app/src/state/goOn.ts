import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'expo-router';
import { useSaid } from '../plan/said';

/** The part of the app that a press is made in: what it stands on, and whether it is still drawn. */
export interface Place {
  at: string;
  open: boolean;
}

/** Goes on, for somebody who still waits where they pressed. For anybody else it only says these words, where there are any: that it is done, or that it wasn't. */
export type GoOn = (go: () => void, words?: string, tone?: 'success' | 'error') => void;

/** Asked for as the press is made: it remembers what the page stood on then. */
export function goOnFrom(place: Readonly<Place>, say: Readonly<Record<'success' | 'error', (words: string) => void>>): GoOn {
  const from = place.at;
  return (go, words, tone = 'success') => {
    if (place.open && place.at === from) go();
    else if (words) say[tone](words);
  };
}

/**
 * For whatever takes a person somewhere, or shuts what is open, once the server has answered. By then they may have closed
 * the panel, gone to another page or begun something else there, and nothing takes them away from that: they are told that
 * it is done, or that it couldn't be. Call what it gives in the press itself (a mutation's `onMutate` is one), and what that gives after the answer.
 * `about` is what the page stands on, where its address alone doesn't tell.
 */
export function useGoOn(about = ''): () => GoOn {
  const say = useSaid();
  const at = `${usePathname()} ${about}`;
  const place = useRef<Place>({ at, open: true });
  useLayoutEffect(() => {
    place.current.at = at;
  }, [at]);
  useEffect(() => {
    const here = place.current;
    here.open = true;
    return () => {
      here.open = false;
    };
  }, []);
  return () => goOnFrom(place.current, say);
}
