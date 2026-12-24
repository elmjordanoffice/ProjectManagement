import { usePathname } from 'expo-router';
import { useMemo } from 'react';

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
