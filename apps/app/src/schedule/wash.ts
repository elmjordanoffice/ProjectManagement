import { useMemo } from 'react';
import { colors, over } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import type { Wash } from '../plan/todayState';

export interface Washes {
  /** The colour itself, which lets what lies under it through. */
  tint: (wash: Wash) => string;
  /** A ground as it comes out under a wash, for what hides the lines behind it. */
  on: (ground: string, wash: Wash | null) => string;
}

/** The two washes in the reader's appearance. */
export function useWashes(): Washes {
  const { appearance } = useLook();
  return useMemo(() => {
    const { todayWash, notStartedWash } = colors(appearance);
    const tint = (wash: Wash) => (wash === 'now' ? todayWash : notStartedWash);
    return { tint, on: (ground, wash) => (wash ? over(tint(wash), ground) : ground) };
  }, [appearance]);
}
