/**
 * Chains of who waits on whom (docs/design-system.md section 14.4, chains): items joined by
 * connectors in the reading direction, chains that meet drawn once with their starting points on
 * top, and the longest chain emphasised. On a phone the chain runs down with connectors on the
 * start side; wider, it runs across and wraps to a new row with the connector turning down.
 */
import { polyline, round, curve, type Point } from './geometry';
import type { Dir } from './sizes';

export interface ChainLinkInput {
  /** The item waited on. */
  from: string;
  /** The item that waits. */
  to: string;
  /** This link makes `to` late: drawn red, with "Late" on `to`. */
  late?: boolean;
}

export interface PlacedChainNode {
  id: string;
  /** Steps from the nearest starting point that is furthest back. */
  level: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** A late link arrives here. */
  late: boolean;
  /** On the longest chain. */
  longest: boolean;
}

export interface PlacedChainLink {
  from: string;
  to: string;
  path: string;
  late: boolean;
  longest: boolean;
}

export interface ChainLayout {
  width: number;
  height: number;
  nodes: PlacedChainNode[];
  links: PlacedChainLink[];
}

/**
 * Levels by the longest path from a starting point, in input order. A link back to an item already
 * on the path would make a loop; it is left out, so a bad input still draws.
 */
export function chainLevels(ids: readonly string[], links: readonly ChainLinkInput[]): { level: Map<string, number>; kept: ChainLinkInput[] } {
  const known = new Set(ids);
  const out = new Map<string, ChainLinkInput[]>();
  for (const l of links) if (known.has(l.from) && known.has(l.to) && l.from !== l.to) (out.get(l.from) ?? out.set(l.from, []).get(l.from)!).push(l);
  const state = new Map<string, 'open' | 'done'>();
  const order: string[] = [];
  const kept: ChainLinkInput[] = [];
  const visit = (id: string) => {
    state.set(id, 'open');
    for (const l of out.get(id) ?? []) {
      const s = state.get(l.to);
      if (s === 'open') continue;
      kept.push(l);
      if (!s) visit(l.to);
    }
    state.set(id, 'done');
    order.push(id);
  };
  const incoming = new Set(links.map((l) => l.to));
  for (const id of ids) if (!incoming.has(id) && !state.has(id)) visit(id);
  for (const id of ids) if (!state.has(id)) visit(id);
  const level = new Map(ids.map((id) => [id, 0]));
  for (const id of order.reverse()) for (const l of kept) if (l.from === id) level.set(l.to, Math.max(level.get(l.to)!, level.get(id)! + 1));
  return { level, kept };
}

/** The longest run of links, as the set of items and links on it; ties go to the earlier item. */
export function longestChain(ids: readonly string[], links: readonly ChainLinkInput[], level: ReadonlyMap<string, number>): { nodes: Set<string>; links: Set<ChainLinkInput> } {
  const best = new Map<string, { length: number; next: ChainLinkInput | null }>();
  const byLevel = [...ids].sort((a, b) => level.get(b)! - level.get(a)!);
  for (const id of byLevel) {
    let pick: { length: number; next: ChainLinkInput | null } = { length: 1, next: null };
    for (const l of links) {
      if (l.from !== id) continue;
      const length = 1 + (best.get(l.to)?.length ?? 1);
      if (length > pick.length) pick = { length, next: l };
    }
    best.set(id, pick);
  }
  const start = ids.reduce<string | null>((top, id) => (top === null || best.get(id)!.length > best.get(top)!.length ? id : top), null);
  const nodes = new Set<string>();
  const chosen = new Set<ChainLinkInput>();
  let at = start;
  while (at !== null && (best.get(at)?.length ?? 0) > 1) {
    nodes.add(at);
    const next = best.get(at)!.next!;
    chosen.add(next);
    at = next.to;
  }
  if (at !== null && chosen.size > 0) nodes.add(at);
  return { nodes, links: chosen };
}

export function layoutChain({
  ids,
  links,
  width,
  drawing,
  itemWidth = width,
  itemHeight,
  gap = 32,
  rowGap = 16,
  rail = 24,
  dir = 'ltr',
}: {
  ids: readonly string[];
  links: readonly ChainLinkInput[];
  width: number;
  /** `down` on a phone, `across` wider. */
  drawing: 'down' | 'across';
  /** Items across are 160 on a tablet and 180 on desktop; down they take the full width. */
  itemWidth?: number;
  itemHeight: number;
  /** Between columns across; the connectors run in it. */
  gap?: number;
  rowGap?: number;
  /** The start-side lane for connectors when the chain runs down. */
  rail?: number;
  dir?: Dir;
}): ChainLayout {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return { width, height: 0, nodes: [], links: [] };
  const { level, kept } = chainLevels(unique, links);
  const longest = longestChain(unique, kept, level);
  const lateTo = new Set(kept.filter((l) => l.late).map((l) => l.to));
  const box = new Map<string, { x: number; y: number; width: number; height: number }>();
  const ordered = unique.map((id, i) => ({ id, i, level: level.get(id)! })).sort((a, b) => a.level - b.level || a.i - b.i);
  let height = 0;
  const placedLinks: PlacedChainLink[] = [];
  if (drawing === 'down') {
    ordered.forEach(({ id }, i) => box.set(id, { x: rail, y: i * (itemHeight + rowGap), width: Math.max(0, width - rail), height: itemHeight }));
    height = ordered.length * (itemHeight + rowGap) - rowGap;
    const row = new Map(ordered.map(({ id }, i) => [id, i]));
    for (const l of kept) {
      const a = box.get(l.from)!;
      const b = box.get(l.to)!;
      const span = Math.abs(row.get(l.to)! - row.get(l.from)!);
      // Longer links run further out in the rail, so links that pass each other stay apart.
      const lane = Math.max(2, rail - 6 * Math.min(span, Math.floor(rail / 6)));
      const points: Point[] = [
        { x: rail, y: a.y + itemHeight / 2 },
        { x: lane, y: a.y + itemHeight / 2 },
        { x: lane, y: b.y + itemHeight / 2 },
        { x: rail, y: b.y + itemHeight / 2 },
      ];
      placedLinks.push({ from: l.from, to: l.to, path: polyline(points, width, dir), late: l.late ?? false, longest: longest.links.has(l) });
    }
  } else {
    // Room for the connector's turn after the last column, so a wrapping link stays inside.
    const perRow = Math.max(1, Math.floor((width - gap / 2 + gap) / (itemWidth + gap)));
    const levels = Math.max(...ordered.map((o) => o.level)) + 1;
    const counts = new Map<number, number>();
    const slot = new Map<string, number>();
    for (const o of ordered) {
      slot.set(o.id, counts.get(o.level) ?? 0);
      counts.set(o.level, (counts.get(o.level) ?? 0) + 1);
    }
    const bands = Math.ceil(levels / perRow);
    const bandTop: number[] = [];
    let y = 0;
    for (let b = 0; b < bands; b++) {
      bandTop.push(y);
      let tallest = 0;
      for (let lv = b * perRow; lv < Math.min(levels, (b + 1) * perRow); lv++) tallest = Math.max(tallest, counts.get(lv) ?? 0);
      y += tallest * (itemHeight + rowGap) - rowGap + (b < bands - 1 ? rowGap * 2 : 0);
    }
    height = y;
    for (const o of ordered) {
      const band = Math.floor(o.level / perRow);
      box.set(o.id, { x: (o.level % perRow) * (itemWidth + gap), y: bandTop[band]! + slot.get(o.id)! * (itemHeight + rowGap), width: itemWidth, height: itemHeight });
    }
    for (const l of kept) {
      const a = box.get(l.from)!;
      const b = box.get(l.to)!;
      const sameBand = Math.floor(level.get(l.from)! / perRow) === Math.floor(level.get(l.to)! / perRow);
      let path: string;
      if (sameBand) {
        path = curve({ x: a.x + a.width, y: a.y + itemHeight / 2 }, { x: b.x, y: b.y + itemHeight / 2 }, width, dir);
      } else {
        // Out of the item's end, down into the gap above the next row, across, and down into the item's top.
        const turn = a.x + a.width + gap / 2;
        const above = b.y - rowGap;
        path = polyline(
          [
            { x: a.x + a.width, y: a.y + itemHeight / 2 },
            { x: turn, y: a.y + itemHeight / 2 },
            { x: turn, y: above },
            { x: b.x + b.width / 2, y: above },
            { x: b.x + b.width / 2, y: b.y },
          ],
          width,
          dir,
        );
      }
      placedLinks.push({ from: l.from, to: l.to, path, late: l.late ?? false, longest: longest.links.has(l) });
    }
  }
  const nodes = unique.map((id) => {
    const b = box.get(id)!;
    return {
      id,
      level: level.get(id)!,
      x: round(dir === 'rtl' ? width - b.x - b.width : b.x),
      y: round(b.y),
      width: round(b.width),
      height: b.height,
      late: lateTo.has(id),
      longest: longest.nodes.has(id),
    };
  });
  return { width, height: round(height), nodes, links: placedLinks };
}
