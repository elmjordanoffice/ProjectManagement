import { growthOf, typeStyles, type StyleName, type StyleWeight } from '@almodeer/tokens';
import { useLettersCame } from './lettersCame';
import { useLook } from './look';
import { wideIn } from './wide';
import { held, scriptOf } from './Words';

export interface Said {
  words: string;
  as: StyleName;
  weight?: StyleWeight;
}

/**
 * How many times their size words are drawn where they have `room` on a line: as many as the reader asks for, or fewer where
 * the longest of them would be broken in the middle, and never less than their own size. Words that stand together grow as one.
 */
export function useGrowth(room: number, said: readonly Said[]): number {
  const look = useLook();
  const came = useLettersCame();
  const asked = Math.min(...said.map(({ as }) => growthOf(as, look.scale)));
  if (asked <= 1) return asked;
  const longest = said.flatMap(({ words, as, weight }) => {
    const face = look.letters(as, { weight: weight ?? typeStyles[as].weight, script: scriptOf(words, look), grows: 1 });
    return held(look, words).split(' ').map((word) => wideIn(word, face, came));
  });
  // The room was rounded on its way here.
  return Math.min(asked, Math.max(1, (room - 2) / Math.max(1, ...longest)));
}
