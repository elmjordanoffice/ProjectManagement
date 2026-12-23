import type { Shape } from '../shapes';

/**
 * Marks that go from one place to another when a change is tried (docs/ui/house-style.md section 16). A mark's two
 * places are two paths of the same make, so only their numbers differ, and the way between them is each number's own
 * straight way. The words don't travel: they go out and come in (`wordsAt`).
 */
export interface Moving {
  /** The mark in the plan as it is. */
  shape: Shape;
  /** Its path with the change on. */
  to: string;
  /** How much of it is seen in the plan as it is, and with the change on. */
  seen: readonly [number, number];
  /** Where on the way, 0 to 1, it is swapped for another: a landing that comes back before its date stops being red there. Without it, it fades. */
  turn?: number;
}

/** A path as its words and its two sets of numbers, worked out once so that the movement only has to count. */
export interface Way {
  words: string[];
  from: number[];
  to: number[];
}

const NUMBER = /-?\d*\.?\d+/g;

export function wayOf(from: string, to: string): Way {
  const words = from.split(NUMBER);
  if (words.join() !== to.split(NUMBER).join()) throw new Error('The two paths of a moving mark are not of one make');
  return { words, from: (from.match(NUMBER) ?? []).map(Number), to: (to.match(NUMBER) ?? []).map(Number) };
}

/** The path at `p`, 0 being the plan as it is and 1 the change. */
export function pathAt(way: Way, p: number): string {
  'worklet';
  let d = way.words[0] ?? '';
  for (let i = 0; i < way.from.length; i += 1) {
    const from = way.from[i]!;
    d += Math.round((from + (way.to[i]! - from) * p) * 100) / 100 + (way.words[i + 1] ?? '');
  }
  return d;
}

export function seenAt(seen: readonly [number, number], turn: number | undefined, p: number): number {
  'worklet';
  if (turn === undefined) return seen[0] + (seen[1] - seen[0]) * p;
  return p < turn ? seen[0] : seen[1];
}

/** What is drawn at `p`: at 0 and at 1 it is what stands still. */
export function shapesAt(marks: readonly Moving[], p: number): Shape[] {
  return marks.filter((m) => seenAt(m.seen, m.turn, p) > 0).map((m) => ({ ...m.shape, d: pathAt(wayOf(m.shape.d, m.to), p) }));
}
