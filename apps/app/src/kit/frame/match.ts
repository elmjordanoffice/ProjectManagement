import { heldIn } from '@almodeer/domain';

/** Part of a name or a passage, and whether it is what was searched. */
export interface Piece {
  words: string;
  on: boolean;
}

/** How far ahead of the first match a cut passage starts. */
const AHEAD = 32;

/**
 * A text parted at what was searched, in every place and form it stands in. One longer than `room` letters is cut round
 * the first, between words, so that a result shows why it is there.
 */
export function parted(text: string, words: string, room = Infinity): Piece[] {
  const held = heldIn(text, words);
  const first = held[0] ?? { start: 0, end: 0 };
  const from = text.length <= room || first.start <= AHEAD ? 0 : text.indexOf(' ', first.start - AHEAD) + 1;
  const last = text.lastIndexOf(' ', Math.max(from + room, first.end));
  const to = text.length <= from + room || last < first.end ? text.length : last;
  const pieces: Piece[] = [];
  const add = (piece: string, on: boolean) => {
    if (piece) pieces.push({ words: piece, on });
  };
  let at = from;
  if (from) add('…', false);
  for (const { start, end } of held.filter((span) => span.end <= to)) {
    add(text.slice(at, start), false);
    add(text.slice(start, end), true);
    at = end;
  }
  add(text.slice(at, to), false);
  if (to < text.length) add('…', false);
  return pieces;
}
