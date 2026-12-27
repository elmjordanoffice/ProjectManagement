import { round } from '../geometry';
import type { Shape } from './shapes';

/**
 * Late work and the late work behind it as one chain: what holds the rest up at the reading side, what waits for it in the
 * next column, and so on, with a line from each piece to what waits for it. In a narrow place the same is a tree, each
 * piece under the one it waits for. Places are counted from the reading side, as in every drawing.
 */
export interface HeldPiece {
  id: string;
  /** What it waits for. Whatever isn't among the pieces is left out. */
  before: readonly string[];
}

export interface HeldRow {
  id: string;
  /** How many steps behind the first it is. */
  depth: number;
  /** What else it waits for, beside the one it stands under. */
  also: string[];
  /** For each step before it, whether the line there goes on to another row further down. */
  goes: boolean[];
  /** Something stands under it. */
  holds: boolean;
}

export interface Held {
  columns: string[][];
  links: { first: string; then: string }[];
  rows: HeldRow[];
}

/**
 * The chain of the pieces given, in the order they are read. A piece that waits for two, one of which waits for the
 * other, is tied to the nearer alone. At most `columns` steps and `most` pieces in each; a piece whose own cause isn't
 * shown isn't either.
 */
export function heldOf(pieces: readonly HeldPiece[], { columns = 3, most = 3 }: { columns?: number; most?: number } = {}): Held {
  const known = new Map(pieces.map((p) => [p.id, p]));
  const causes = new Map(pieces.map((p) => [p.id, p.before.filter((id) => known.has(id) && id !== p.id)]));
  const above = new Map<string, Set<string>>();
  const allAbove = (id: string): Set<string> => {
    const had = above.get(id);
    if (had) return had;
    const all = new Set<string>();
    above.set(id, all);
    for (const cause of causes.get(id)!) for (const each of [cause, ...allAbove(cause)]) all.add(each);
    return all;
  };
  const near = new Map(pieces.map((p) => [p.id, causes.get(p.id)!.filter((id) => !causes.get(p.id)!.some((other) => other !== id && allAbove(other).has(id)))]));
  const depths = new Map<string, number>();
  const depthOf = (id: string): number => {
    const had = depths.get(id);
    if (had !== undefined) return had;
    depths.set(id, 0);
    const depth = near.get(id)!.reduce((deepest, cause) => Math.max(deepest, depthOf(cause) + 1), 0);
    depths.set(id, depth);
    return depth;
  };
  const holds = new Set(pieces.flatMap((p) => near.get(p.id)!));
  const out: string[][] = [];
  const place = new Map<string, number>();
  for (let step = 0; step < columns; step++) {
    const here = pieces.filter((p) => depthOf(p.id) === step && (step === 0 || near.get(p.id)!.every((id) => place.has(id)))).map((p) => p.id);
    if (!here.length) break;
    // At the first step what holds something up comes first; after it, each beside what it waits for, so few lines cross.
    const by = (id: string) => (step === 0 ? Number(!holds.has(id)) : near.get(id)!.reduce((sum, cause) => sum + place.get(cause)!, 0) / near.get(id)!.length);
    const shown = here.map((id, i) => ({ id, i, by: by(id) })).sort((a, b) => a.by - b.by || a.i - b.i).slice(0, most).map((x) => x.id);
    shown.forEach((id, i) => place.set(id, (i + 0.5) / shown.length));
    out.push(shown);
  }
  const links = out.flatMap((column) => column.flatMap((then) => near.get(then)!.map((first) => ({ first, then }))));
  // In the tree each stands under the last thing it waits for, so what it waits for has been read by then.
  const under = new Map<string, string>();
  const order = out.flat();
  for (const id of order) {
    const last = [...near.get(id)!].sort((a, b) => depthOf(a) - depthOf(b) || order.indexOf(a) - order.indexOf(b)).pop();
    if (last !== undefined) under.set(id, last);
  }
  const rows: HeldRow[] = [];
  const add = (id: string, depth: number, goes: boolean[]) => {
    const next = order.filter((other) => under.get(other) === id);
    rows.push({ id, depth, also: near.get(id)!.filter((cause) => cause !== under.get(id)), goes, holds: next.length > 0 });
    next.forEach((other, i) => add(other, depth + 1, [...goes, i < next.length - 1]));
  };
  for (const id of out[0] ?? []) add(id, 0, []);
  return { columns: out, links, rows };
}

export interface HeldPlaces {
  cards: { id: string; x: number; y: number; width: number }[];
  lines: Shape[];
  height: number;
}

/** Where the columns stand in the room there is, each in the middle of its height, and the lines between them. */
export function layHeld({ columns, links }: Held, { width, tall, gap, apart, widest }: { width: number; /** Each piece's height. */ tall: number; /** Between two columns. */ gap: number; /** Between two pieces under each other. */ apart: number; widest: number }): HeldPlaces {
  const card = Math.min(widest, (width - gap * (columns.length - 1)) / Math.max(1, columns.length));
  const tallOf = (n: number) => n * tall + Math.max(0, n - 1) * apart;
  const height = Math.max(0, ...columns.map((column) => tallOf(column.length)));
  const top = (column: readonly string[]) => (height - tallOf(column.length)) / 2;
  const cards = columns.flatMap((column, step) => column.map((id, i) => ({ id, step, x: round(step * (card + gap)), y: round(top(column) + i * (tall + apart)), width: round(card) })));
  const of = new Map(cards.map((c) => [c.id, c]));
  const lines = links.map(({ first, then }): Shape => {
    const [a, b] = [of.get(first)!, of.get(then)!];
    let [x, y] = [a.x + card, a.y + tall / 2];
    let d = `M${round(x)} ${round(y)}`;
    const to = (nx: number, ny: number) => {
      const half = round((x + nx) / 2);
      d += `C${half} ${round(y)} ${half} ${round(ny)} ${round(nx)} ${round(ny)}`;
      [x, y] = [nx, ny];
    };
    const end = b.y + tall / 2;
    // Past a column in between, it goes through the nearest room between two pieces, or over or under them all.
    for (let step = a.step + 1; step < b.step; step++) {
      const between = columns[step]!;
      const lanes = [...Array(between.length + 1).keys()].map((i) => top(between) + i * (tall + apart) - apart / 2);
      const wish = y + (end - y) / (b.step - step + 1);
      const lane = lanes.reduce((best, at) => (Math.abs(at - wish) < Math.abs(best - wish) ? at : best));
      to(step * (card + gap), lane);
      d += `H${round(step * (card + gap) + card)}`;
      x += card;
    }
    to(b.x, end);
    return { d, line: 'late', width: 2.5 };
  });
  return { cards: cards.map(({ id, x, y, width: w }) => ({ id, x, y, width: w })), lines, height };
}
