/** Which part of a tile's one look is which of the other (`passing.ts`). */
import type { At, Item, Leaf } from './looks';
import { high, startOf, wide, type Box } from './ways';

/**
 * Where each part of the one stands in the other, both ways. The same words are the same part; what is left goes by its place.
 * `hand`: the first of them is the thing in hand, whose number and sentence are the other's number, or its name.
 */
export function twinsOf(a: Item, b: Item, rtl: boolean, hand = false): Map<Leaf, At> {
  const start = (box: Box) => startOf(box, rtl);
  const pairs = new Map<Leaf, At>();
  const free = (of: Item, test: (leaf: Leaf) => boolean) => of.leaves.filter((leaf) => !pairs.has(leaf) && test(leaf));
  const pair = (one: Leaf, other: Leaf) => {
    const k = (from: Leaf, to: Leaf): [number, number] => (from.kind === 'text' ? [to.font / from.font, to.font / from.font] : from.kind === 'art' ? [wide(to.box) / wide(from.box), high(to.box) / high(from.box)] : [1, 1]);
    const at = (from: Leaf, to: Leaf): At => ({ x: start(to.box), y: to.box.t, kx: k(from, to)[0], ky: k(from, to)[1], twin: to });
    pairs.set(one, at(one, other)).set(other, at(other, one));
  };
  // What there is to do about it comes last, so its buttons aren't those of the tile it was.
  const may = (leaf: Leaf) => !(hand && leaf.act);
  if (hand) {
    const digits = (leaf: Leaf) => leaf.kind === 'text' && /^\d+$/.test(leaf.key.slice(5)) && leaf.font >= 28;
    const [big, small] = [a.leaves.find(digits), b.leaves.find(digits)];
    if (big && small && big.key === small.key) {
      pair(big, small);
      const beside = (of: Item, figure: Leaf) => of.leaves[of.leaves.indexOf(figure) + 1];
      const [said, less] = [beside(a, big), beside(b, small)];
      if (said && less) {
        pair(said, less);
        if (said.key !== less.key) {
          pairs.get(said)!.says = 'more';
          pairs.get(less)!.says = 'less';
        }
      }
    }
  }
  for (const leaf of a.leaves.filter(may)) {
    if (pairs.has(leaf) || (leaf.kind === 'art' && leaf.key === 'art:')) continue;
    // A sentence with its clause after it is the same sentence.
    const same = (one: Leaf) => one.key === leaf.key || (one.kind === leaf.kind && Math.min(one.key.length, leaf.key.length) > 20 && (one.key.startsWith(leaf.key) || leaf.key.startsWith(one.key)));
    const twin = free(b, (one) => may(one) && same(one))[0];
    if (twin) pair(leaf, twin);
  }
  straight(a, pairs);
  if (hand) {
    const first = free(a, (leaf) => leaf.kind === 'text' && leaf.heading);
    const lead = first.filter((leaf) => leaf.box.t < first[0]!.box.t + 60).slice(0, 2);
    const name = free(b, (leaf) => leaf.kind === 'text' && !leaf.act && (leaf.heading || b.kind === 'line'))[0] ?? free(b, (leaf) => leaf.kind === 'text' && !leaf.act)[0];
    const taken = a.leaves.find((leaf) => pairs.has(leaf) && leaf.kind === 'text');
    if (lead.length && name && !(b.kind === 'line' && taken)) named(pairs, lead, name, start);
    else if (lead.length && taken) {
      // The line had no number: it comes with the words that it stands over.
      const at = pairs.get(taken)!;
      for (const leaf of lead) pairs.set(leaf, { x: start(leaf.box) + at.x - start(taken.box), y: leaf.box.t + at.y - taken.box.t, kx: 1, ky: 1 });
    }
    return pairs;
  }
  for (const leaf of free(a, () => true)) {
    const twin = free(b, (one) => one.kind === leaf.kind && one.path === leaf.path && one.scope === leaf.scope)[0];
    if (twin) pair(leaf, twin);
  }
  const [ours, theirs] = [free(a, (one) => one.kind === 'art'), free(b, (one) => one.kind === 'art')];
  if (ours.length === theirs.length) ours.forEach((leaf, i) => pair(leaf, theirs[i]!));
  return pairs;
}

/** Two that stand the other way round in the other look would go through each other: the name goes, or the longer of them, and the other comes by itself. */
function straight(a: Item, pairs: Map<Leaf, At>): void {
  const words = a.leaves.filter((leaf) => pairs.get(leaf)?.twin && !pairs.get(leaf)!.says);
  for (const one of words)
    for (const other of words) {
      const [x, y] = [pairs.get(one)?.twin, pairs.get(other)?.twin];
      if (!x || !y || one.kind !== 'text' || (one.heading === other.heading ? one.key.length <= other.key.length : !one.heading) || (one.box.t < other.box.b - 2 && other.box.t < one.box.b - 2)) continue;
      if (one.box.t < other.box.t !== x.box.t < y.box.t) for (const leaf of [other, y]) pairs.delete(leaf);
    }
}

/** The number and its sentence, together as large as the name is that says the same: "8" and its words, from "8 tasks are still planned". */
function named(pairs: Map<Leaf, At>, lead: Leaf[], name: Leaf, start: (box: Box) => number): void {
  const all: Box = { l: Math.min(...lead.map((l) => l.box.l)), r: Math.max(...lead.map((l) => l.box.r)), t: Math.min(...lead.map((l) => l.box.t)), b: Math.max(...lead.map((l) => l.box.b)) };
  const k = Math.min(1, (name.font * 0.97) / lead.at(-1)!.font);
  const middle = (name.box.t + name.box.b) / 2;
  const t = middle - (high(all) * k) / 2;
  for (const leaf of lead) pairs.set(leaf, { x: start(name.box) + (start(leaf.box) - start(all)) * k, y: t + (leaf.box.t - all.t) * k, kx: k, ky: k, says: 'more' });
  const back = Math.min(1 / k, 1.5);
  pairs.set(name, { x: start(all), y: (all.t + all.b) / 2 - (high(name.box) * back) / 2, kx: back, ky: back, says: 'less' });
}