import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { usePathname } from 'expo-router';
import { useLook } from '../kit/look';
import { useSaid } from '../plan/said';
import { useToast } from '../ui';

/** The part of the app that a press is made in: what it stands on, and whether it is still drawn. */
export interface Place {
  at: string;
  open: boolean;
}

/**
 * Goes on, for somebody who still waits where they pressed. For anybody else it only says these words, where there are any:
 * that it is done, or that it wasn't. `way` leads to what was made, where that has a page of its own; of what failed, it tries again.
 */
export type GoOn = (go: () => void, words?: string, tone?: 'success' | 'error', way?: () => void) => void;

/** Asked for as the press is made: it remembers what the page stood on then. */
export function goOnFrom(place: Readonly<Place>, say: Readonly<Record<'success' | 'error', (words: string, way?: () => void) => void>>): GoOn {
  const from = place.at;
  return (go, words, tone = 'success', way) => {
    if (place.open && place.at === from) go();
    else if (words) say[tone](words, way);
  };
}

/**
 * For whatever takes a person somewhere, or shuts what is open, once the server has answered. By then they may have closed
 * the panel, gone to another page or begun something else there, and nothing takes them away from that: they are told that
 * it is done, or that it couldn't be. Call what it gives in the press itself (a mutation's `onMutate` is one), and what that gives after the answer.
 * `about` is what the page stands on, where its address alone doesn't tell.
 */
export function useGoOn(about = ''): () => GoOn {
  const { m } = useLook();
  const toast = useToast();
  const { success, error } = useSaid();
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
  // The page they are on now may say what was changed on it, with an Undo; a way to something else stands over any page.
  return () => goOnFrom(place.current, { success: (words, way) => (way ? toast.success(words, { label: m.plan.open, run: way }) : success(words)), error: (words, way) => (way ? toast.error(words, { label: m.common.retry, run: way }) : error(words)) });
}

/** One opening of a panel beside a page: the same panel opened again is another one. */
export interface Opening<T> {
  of: T;
}

/** What stands open beside a page, one at a time, and whether the page is still drawn. */
export interface Beside<T> {
  now: Opening<T>;
  drawn: boolean;
}

/** Puts something else in the place of what was open as this was drawn, or nothing. Whatever was opened since stays; it says whether it was still that one. */
export const turnFrom =
  <T>(own: Opening<T>, beside: Readonly<Beside<T>>, set: (to: T) => void) =>
  (to: T): boolean => {
    if (!beside.drawn || beside.now !== own) return false;
    set(to);
    return true;
  };

/**
 * For a page that holds one panel at a time: an answer shuts only the panel it was sent from, if that one is still open.
 * The same goes for the panel it puts in its place, so nobody who has gone on is brought back. What it says of itself
 * tells the page whether the keyboard is its to move; the words of what was saved are said either way, with their Undo.
 */
export function useTurn<T>(open: T, set: (to: T) => void): (to: T) => boolean {
  const own = useMemo<Opening<T>>(() => ({ of: open }), [open]);
  const beside = useRef<Beside<T>>({ now: own, drawn: true });
  useLayoutEffect(() => {
    beside.current.now = own;
  }, [own]);
  useEffect(() => {
    const here = beside.current;
    here.drawn = true;
    return () => {
      here.drawn = false;
    };
  }, []);
  return useMemo(() => turnFrom(own, beside.current, set), [own, set]);
}

/** Shuts the panel that it was drawn with, by hand or once the server has answered, and never one that was opened since. */
export function useShut<T>(open: T | null, set: (to: T | null) => void): () => boolean {
  const turn = useTurn(open, set);
  return useCallback(() => turn(null), [turn]);
}
