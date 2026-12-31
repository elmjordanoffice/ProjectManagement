import { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import type { Press } from './hand';
import { addressOf, stacked } from './stacked.native';
import { ways } from './ways';

/** The first page of all, that every space's own tab goes back to. */
const TODAY = '/today';

/**
 * Follows a `Press` in the apps, where the pages lie on each other: one that is opened comes to lie on the page it was opened
 * from. The way back takes it off again, and a space's own tab takes off all of them, down to the first.
 */
export function useFollow(): (to: Press) => void {
  const router = useRouter();
  return useCallback(
    (to) => {
      if (to.href === undefined) return to.onPress();
      to.before?.();
      if (to.href.startsWith('#')) return;
      const href = to.href as Href;
      const address = addressOf(to.href);
      if (to.tab) {
        stacked.byTab = address;
        if (router.canDismiss()) router.dismissAll();
        // The first page itself is laid bare, or takes the place of the page the app was opened on.
        return address === TODAY ? router.dismissTo(href) : router.navigate(href);
      }
      // The page above it lies under it, or further down, or it was opened by a link of its own and there is none yet.
      if (to.back) return address === stacked.under ? router.back() : router.dismissTo(href);
      // Another task, or the same page asked something else, is a page of its own too: the router alone would change the one that is open.
      router[address !== stacked.open || ways.beside(to.href) ? 'push' : 'navigate'](href);
    },
    [router],
  );
}
