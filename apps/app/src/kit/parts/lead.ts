/** How the large thing stands in the width it gets (docs/ui/house-style.md 7 and 15). */

export interface Lead {
  /** On one line, on the lines its form breaks into, or as words that break where the width does. */
  stands: 'one' | 'set' | 'flow';
  /** Times the size its style gives it. */
  size: number;
}

/** Two lines of this many characters or fewer stand on one, off a phone: at a page's largest, and over tiles, where they are a good deal smaller. */
export const ONE = { large: 23, tiles: 60 } as const;
/** Past this the words may take a third line rather than stay small. */
const GROWN = 1.3;
/** A phone narrower than this may make them smaller than their style. */
const NARROW = 360;
const LEAST = 0.8;
/** Of the room, for words that are made smaller to fit it: their letters don't come out exactly in proportion. */
const SPARE = 0.98;

/**
 * `lines` is how wide each line comes out at the size its style gives it, and `space` a space between two of them.
 * Larger text makes it larger only as far as its longest line still fits; past that its set breaks go and it wraps as
 * one heading, so no word is left alone. Never cut, never past the edge.
 */
export function fitLead({ lines, word, characters, one = ONE.large, space, room, phone, window, scale }: {
  lines: readonly number[];
  /** Its longest word, which never breaks: where even that doesn't fit, all of them are smaller. */
  word: number;
  characters: number;
  one?: number;
  space: number;
  room: number;
  phone: boolean;
  window: number;
  scale: number;
}): Lead {
  const longest = Math.max(...lines);
  if (!phone && lines.length > 1 && characters <= one && lines.reduce((sum, w) => sum + w, 0) + space * (lines.length - 1) <= room) return { stands: 'one', size: 1 };
  if (longest <= room) return { stands: 'set', size: 1 };
  const whole = word <= room ? 1 : (room / word) * SPARE;
  if (!phone || scale > GROWN) return { stands: 'flow', size: whole };
  const least = (window < NARROW ? LEAST : 1) / scale;
  const size = Math.max((room / longest) * SPARE, least);
  return longest * size <= room ? { stands: 'set', size } : { stands: 'flow', size: Math.min(size, whole) };
}
