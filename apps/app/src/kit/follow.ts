import { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import type { Press } from './hand';
import { cameFrom } from './parts/wayBack';
import { ways } from './ways';

/**
 * Follows a `Press` the whole way: what is pressed does it (`Target`), and so does code that was handed a `Press` and has
 * nothing to draw it on, such as an answer in a pile of cards or the Enter key in a field.
 */
export function useFollow(): (to: Press) => void {
  const router = useRouter();
  return useCallback(
    (to) => {
      if (to.href === undefined) return to.onPress();
      to.before?.();
      if (to.back && cameFrom.there(to.href)) return window.history.back();
      // A place on this page is one the press has gone to already.
      const { href } = to;
      if (!href.startsWith('#')) ways.go(href, (ready) => router[ways.beside(href) ? 'push' : 'navigate'](href as Href, { inTransition: ready }));
    },
    [router],
  );
}
