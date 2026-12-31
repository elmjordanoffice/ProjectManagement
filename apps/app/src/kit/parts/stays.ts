import { useMemo } from 'react';
import { usePathname } from '../../lib/here';
import { isWeb } from '../../ui/web';

/**
 * What the open page keeps of itself for the way back. Whoever keeps the places of a visit says where
 * (`shell/usePlaces.ts`); by itself nothing outlives the page.
 */
export const stays: { of: (path: string) => Map<string, unknown> | null } = { of: () => null };

/** What this page kept when it was left, or an empty place to keep it in. */
export function useStays(): Map<string, unknown> {
  const kept = stays.of(usePathname());
  const own = useMemo(() => new Map<string, unknown>(), []);
  return kept ?? own;
}

/** After this long what comes back stays where it is, so that it can't move under a finger. */
export const COMES = 500;
/** And after this long at the latest, where a slow device hasn't drawn yet what it comes back to. */
export const AT_LAST = 3000;
/** That many frames are drawn in `COMES` where nothing is slow. */
export const FRAMES = 30;

const HAND = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Says that the person has a hand on the page: from then on what is put back where it was stays where it is. Gives back the way to stop listening. */
export function onHand(then: () => void): () => void {
  if (!isWeb) return () => undefined;
  for (const what of HAND) window.addEventListener(what, then, { capture: true, passive: true });
  return () => {
    for (const what of HAND) window.removeEventListener(what, then, true);
  };
}
