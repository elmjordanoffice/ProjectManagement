import { box, type Shape } from './shapes';

/** A fee cut into the shares it is paid in: one length, each share as long as its part. All of it is a plan, so every piece is an outline. */
export interface ShareFacts {
  key: string;
  percent: number;
  /** What it is paid on. */
  words: string;
}

export interface ShareCell {
  key: string;
  /** Where its words are held, and the room that they have. */
  s: number;
  w: number;
  /** They end where the drawing ends: the last piece is too short to start them at. */
  ends: boolean;
}

export interface SharesDrawn {
  height: number;
  over: Shape[];
  cells: ShareCell[];
}

const BAR = 10;
const GAP = 4;
/** The room that the last words need, whatever is left of their piece. */
const LAST = 96;

const piece = (x: number, y: number, width: number): Shape => ({ d: box(x + 0.75, y + 0.75, Math.max(1, width - 1.5), BAR - 1.5, 2.5), line: 'planned', width: 1.5 });

export function shares(facts: readonly ShareFacts[], width: number, scale = 1): SharesDrawn {
  const room = width - GAP * (facts.length - 1);
  const whole = facts.reduce((sum, f) => sum + f.percent, 0);
  const over: Shape[] = [];
  const cells: ShareCell[] = [];
  let x = 0;
  facts.forEach(({ key, percent }, i) => {
    const long = (room * percent) / whole;
    over.push(piece(x, 0, long));
    const last = i === facts.length - 1;
    const least = LAST * scale;
    cells.push(last && long < least ? { key, s: width, w: least, ends: true } : { key, s: x, w: last ? long : long - 6, ends: false });
    x += long + GAP;
  });
  return { height: BAR, over, cells };
}

/** A middling letter's width for its size, in either script. */
const LETTER = 0.54;
const LINES = 3;

/** Whether every share's words can stand under its own piece, none of them cut in a word or taller than three lines. */
export function sharesFit(facts: readonly ShareFacts[], width: number, size: number, scale = 1): boolean {
  const { cells } = shares(facts, width, scale);
  return facts.every(({ words }, i) => {
    const { w, ends } = cells[i]!;
    // The last words come back over the end of the piece before, where its own words must not be.
    const before = ends ? cells[i - 1] : undefined;
    if (before && before.s + before.w > width - w - 6) return false;
    const letters = LETTER * size * scale;
    const longest = Math.max(...words.split(/\s+/).map((word) => word.length));
    return longest * letters <= w && Math.ceil((words.length * letters * 1.12) / w) <= LINES;
  });
}

/** One share by itself, at the end of its own row: as long for the largest as the row can give. */
export function shareLength(percent: number, largest: number, width: number): Shape[] {
  return [piece(width - (width * percent) / largest, 0, (width * percent) / largest)];
}
