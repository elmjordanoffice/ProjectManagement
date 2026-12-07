import { describe, expect, it } from 'vitest';
import { chainLevels, layoutChain, longestChain } from './chain';

// Two starting points (a, x) that meet at c, which d waits on.
const ids = ['a', 'b', 'x', 'c', 'd'];
const links = [
  { from: 'a', to: 'b' },
  { from: 'b', to: 'c' },
  { from: 'x', to: 'c', late: true },
  { from: 'c', to: 'd' },
];

describe('chain levels', () => {
  it('levels items by the longest way from a starting point', () => {
    const { level } = chainLevels(ids, links);
    expect(Object.fromEntries(level)).toEqual({ a: 0, b: 1, x: 0, c: 2, d: 3 });
  });

  it('leaves out a link that would make a loop, and links to unknown items', () => {
    const { level, kept } = chainLevels(['a', 'b'], [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'a' },
      { from: 'a', to: 'z' },
    ]);
    expect(kept).toEqual([{ from: 'a', to: 'b' }]);
    expect(Object.fromEntries(level)).toEqual({ a: 0, b: 1 });
  });

  it('finds the longest chain', () => {
    const { level, kept } = chainLevels(ids, links);
    const longest = longestChain(ids, kept, level);
    expect([...longest.nodes]).toEqual(['a', 'b', 'c', 'd']);
    expect(longest.links.size).toBe(3);
    expect(longestChain(['solo'], [], new Map([['solo', 0]])).nodes.size).toBe(0);
  });
});

describe('the chain drawn across', () => {
  it('draws nothing for no items, and one item alone', () => {
    expect(layoutChain({ ids: [], links: [], width: 628, drawing: 'across', itemWidth: 160, itemHeight: 64 }).nodes).toEqual([]);
    const one = layoutChain({ ids: ['a'], links: [], width: 628, drawing: 'across', itemWidth: 160, itemHeight: 64 });
    expect(one.nodes).toEqual([{ id: 'a', level: 0, x: 0, y: 0, width: 160, height: 64, late: false, longest: false }]);
    expect(one.height).toBe(64);
  });

  it('puts each level in a column with the starting points on top, and marks what a late link delays', () => {
    const layout = layoutChain({ ids, links, width: 1016, drawing: 'across', itemWidth: 180, itemHeight: 64 });
    const at = Object.fromEntries(layout.nodes.map((n) => [n.id, n]));
    expect([at.a!.x, at.b!.x, at.c!.x, at.d!.x]).toEqual([0, 212, 424, 636]);
    expect(at.x!.x).toBe(0);
    expect(at.x!.y).toBe(64 + 16);
    expect(at.c!.late).toBe(true);
    expect(at.d!.late).toBe(false);
    expect(layout.links.find((l) => l.from === 'x')!.late).toBe(true);
    expect(layout.links.filter((l) => l.longest)).toHaveLength(3);
  });

  it('wraps to a new row with the connector turning down', () => {
    const layout = layoutChain({ ids, links, width: 400, drawing: 'across', itemWidth: 160, itemHeight: 64 });
    const at = Object.fromEntries(layout.nodes.map((n) => [n.id, n]));
    // Two columns fit, so c and d start a new row beneath a, b and x.
    expect(at.c!.x).toBe(0);
    expect(at.c!.y).toBeGreaterThan(at.x!.y);
    const wrap = layout.links.find((l) => l.from === 'b' && l.to === 'c')!;
    expect(wrap.path.startsWith('M 352 ')).toBe(true);
    expect(wrap.path.endsWith(`${at.c!.y}`)).toBe(true);
    for (const n of layout.nodes) expect(n.x + n.width).toBeLessThanOrEqual(400);
  });

  it('mirrors in Arabic: the chain runs right to left', () => {
    const ltr = layoutChain({ ids, links, width: 1016, drawing: 'across', itemWidth: 180, itemHeight: 64 });
    const rtl = layoutChain({ ids, links, width: 1016, drawing: 'across', itemWidth: 180, itemHeight: 64, dir: 'rtl' });
    rtl.nodes.forEach((n, i) => expect(n.x).toBe(1016 - ltr.nodes[i]!.x - 180));
    expect(rtl.links[0]!.path.startsWith(`M ${1016 - 180} `)).toBe(true);
  });
});

describe('the chain drawn down on a phone', () => {
  it('stacks items full width with connectors in the start-side rail', () => {
    const layout = layoutChain({ ids, links, width: 318, drawing: 'down', itemHeight: 56, rowGap: 12, rail: 24 });
    const at = Object.fromEntries(layout.nodes.map((n) => [n.id, n]));
    expect([at.a!.y, at.x!.y, at.b!.y, at.c!.y, at.d!.y]).toEqual([0, 68, 136, 204, 272]);
    expect(at.a!.x).toBe(24);
    expect(at.a!.width).toBe(294);
    expect(layout.height).toBe(5 * 68 - 12);
    const ab = layout.links.find((l) => l.from === 'a' && l.to === 'b')!;
    expect(ab.path).toBe('M 24 28 L 12 28 L 12 164 L 24 164');
  });

  it('puts the rail on the right in Arabic', () => {
    const layout = layoutChain({ ids, links, width: 318, drawing: 'down', itemHeight: 56, rowGap: 12, rail: 24, dir: 'rtl' });
    expect(layout.nodes[0]!.x).toBe(0);
    expect(layout.links.find((l) => l.from === 'a')!.path.startsWith('M 294 ')).toBe(true);
  });
});
