/**
 * The words of dates that stand on one line of time, close together or far apart: each date over its name, beside its own stem,
 * in at most two rows. The stems of the upper row run down through the lower one, so words there end before the next of them,
 * and no word ever lies on a stem. A name breaks between its words, and one that has no room leaves its date alone. Everything
 * is worked out from the widths of the words, so nothing is set twice to find out.
 */
export interface Flag {
  /** Where its stem stands. */
  x: number;
  /** How wide its first line is, which is never broken. */
  head: number;
  /** What follows it, each on a line of its own: how wide each of its words is. */
  after: readonly (readonly number[])[];
  /** It has its words before any other. */
  first?: boolean;
  /** Of two that can't both have theirs, this one. */
  rather?: boolean;
}

export interface FlagRoom {
  width: number;
  /** The reader's text size. */
  scale: number;
  /** How tall a line of words is, and how wide the gap between two words. */
  line: number;
  space: number;
  /** At most this many have their words. */
  most?: number;
}

export interface Flown {
  /** Which of them it is, by its place among those given. */
  i: number;
  /** Where its words begin, or with `end` where they end, how far over the line of time they start, and how wide and tall they are. */
  s: number;
  up: number;
  w: number;
  h: number;
  end: boolean;
  /** For each thing that follows its date, the words of each of its lines, from one to the one after the last. Nothing where it has its date alone. */
  lines: [from: number, to: number][][];
}

/** From a stem to its words, and from words to whatever stands after them in the same row. */
const BESIDE = 9;
const APART = 12;
/** What words keep from the stem of another, and from the line of time. */
const CLEAR = 6;
const OVER = 15;
/** Between the two rows. */
const BETWEEN = 12;
/** No column of words is wider than this, and no name takes more lines. */
const COLUMN = 176;
const LINES = 3;
/** How many ways of setting them are carried on at once. */
const KEPT = 80;

interface Form {
  w: number;
  lines: [number, number][][];
}

/** A name on as many lines as it needs in a column, each as full as it goes. Null where a word is wider. */
function broken(words: readonly number[], space: number, column: number): [number, number][] | null {
  const lines: [number, number][] = [];
  let from = 0;
  let run = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i]! > column) return null;
    if (i > from && run + space + words[i]! > column) {
      lines.push([from, i]);
      from = i;
      run = words[i]!;
    } else run += (i > from ? space : 0) + words[i]!;
  }
  if (words.length) lines.push([from, words.length]);
  return lines;
}

/** The columns its words can be set in, the fewest lines first, each as narrow as so many lines allow. */
function formsOf({ head, after }: Flag, { scale, space }: FlagRoom): Form[] {
  const runs = after.flatMap((words) => words.flatMap((_, from) => words.slice(from).map((_w, n) => words.slice(from, from + n + 1).reduce((sum, w) => sum + w, 0) + space * n)));
  const columns = [...new Set([head, ...runs].filter((w) => w >= head && w <= Math.max(head, COLUMN * scale)))].sort((a, b) => a - b);
  const narrowest = new Map<number, Form>();
  for (const column of columns) {
    const lines = after.map((words) => broken(words, space, column + 0.01));
    if (lines.some((l) => l === null || l.length > LINES)) continue;
    const tall = lines.reduce((sum, l) => sum + l!.length, 0);
    if (!narrowest.has(tall)) narrowest.set(tall, { w: column, lines: lines as [number, number][][] });
  }
  return [...narrowest.entries()].sort(([a], [b]) => a - b).map(([, form]) => form);
}

interface Way {
  worth: number;
  /** How far the words of each row reach, and where the last stem of the upper one stands. */
  ends: [low: number, high: number];
  stem: number;
  count: number;
  set: { i: number; row: 0 | 1; end: boolean; form: Form } | null;
  before: Way | null;
}

const WORTH = { date: 40, name: 30, first: 1000, rather: 6, line: 1, upper: 2, turned: 3 };

const isWorse = (a: Way, than: Way) => than.worth >= a.worth && than.ends[0] <= a.ends[0] && than.ends[1] <= a.ends[1] && than.stem <= a.stem && than.count <= a.count;

/** They come in the order of their stems. */
export function flags(all: readonly Flag[], room: FlagRoom): { of: Flown[]; /** What they take over the line of time. */ tall: number } {
  const { width, line, most = Infinity } = room;
  let ways: Way[] = [{ worth: 0, ends: [-Infinity, -Infinity], stem: -Infinity, count: 0, set: null, before: null }];
  all.forEach((flag, i) => {
    const { x, first, rather } = flag;
    const named = flag.after.some((words) => words.length) ? formsOf(flag, room) : [];
    const forms = [...named, { w: flag.head, lines: [] }];
    const next: Way[] = ways.map((way) => ({ ...way }));
    // Those that come first keep their place among the most there can be.
    const held = all.reduce((sum, later, j) => sum + (later.first && j >= i ? 1 : 0), 0);
    for (const way of ways) {
      if (!first && way.count >= most - held) continue;
      for (const form of forms) {
        // Words go on from their stem. Only where the drawing ends first do they stand before it.
        const end = x + BESIDE + form.w > width;
        const start = end ? x - BESIDE - form.w : x;
        if (start < 0) continue;
        for (const row of [0, 1] as const) {
          // Another of its own row ends before it starts; the words of the lower row end before a stem of the upper, on either side.
          if (way.ends[row] + APART > start || (row === 1 ? way.ends[0] + CLEAR > x : way.stem + CLEAR > start)) continue;
          const ends: Way['ends'] = [...way.ends];
          ends[row] = end ? x : x + BESIDE + form.w;
          next.push({
            worth: way.worth + WORTH.date + (form.lines.length ? WORTH.name : 0) + (rather ? WORTH.rather : 0) + (first ? WORTH.first * (form.lines.length ? 2 : 1) : 0) - form.lines.reduce((sum, l) => sum + l.length, 0) * WORTH.line - row * WORTH.upper - (end ? WORTH.turned : 0),
            ends,
            stem: row === 1 ? x : way.stem,
            count: way.count + 1,
            set: { i, row, end, form },
            before: way,
          });
        }
      }
    }
    next.sort((a, b) => b.worth - a.worth);
    ways = [];
    for (const way of next) if (ways.length < KEPT && !ways.some((better) => isWorse(way, better))) ways.push(way);
  });

  const chosen: NonNullable<Way['set']>[] = [];
  for (let way: Way | null = ways[0]!; way; way = way.before) if (way.set) chosen.unshift(way.set);
  const linesOf = ({ form }: { form: Form }) => 1 + form.lines.reduce((sum, l) => sum + l.length, 0);
  const tallest = (row: 0 | 1) => Math.max(0, ...chosen.filter((c) => c.row === row).map(linesOf)) * line;
  const lower = OVER + tallest(0);
  const upper = lower + (tallest(0) ? BETWEEN : 0) + tallest(1);
  return {
    of: chosen.map((c) => ({ i: c.i, s: all[c.i]!.x + (c.end ? -BESIDE : BESIDE), up: c.row ? upper : lower, w: c.form.w, h: linesOf(c) * line, end: c.end, lines: c.form.lines })),
    tall: chosen.length ? Math.max(tallest(1) ? upper : 0, lower) : 0,
  };
}
