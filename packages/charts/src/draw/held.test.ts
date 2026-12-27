import { describe, expect, it } from 'vitest';
import { heldOf, layHeld, type HeldPiece } from './held';

/** The demo's five: two that are late by themselves, two that wait for them, and one behind those. */
const five: HeldPiece[] = [
  { id: 'design', before: ['brief'] },
  { id: 'prototype', before: [] },
  { id: 'environments', before: ['design'] },
  { id: 'review', before: ['prototype', 'design'] },
  { id: 'accepted', before: ['review', 'design'] },
];

describe('late work and what is late behind it, as one chain', () => {
  it('puts each piece one step behind the last thing it waits for', () => {
    const { columns, links } = heldOf(five);
    expect(columns).toEqual([['design', 'prototype'], ['environments', 'review'], ['accepted']]);
    // The acceptance waits for the design through its review, so it is tied to the review alone.
    expect(links).toEqual([
      { first: 'design', then: 'environments' },
      { first: 'prototype', then: 'review' },
      { first: 'design', then: 'review' },
      { first: 'review', then: 'accepted' },
    ]);
  });

  it('reads as a tree where there is no room, each under what it waits for, with what else it waits for', () => {
    expect(heldOf(five).rows).toEqual([
      { id: 'design', depth: 0, also: [], goes: [], holds: true },
      { id: 'environments', depth: 1, also: [], goes: [false], holds: false },
      { id: 'prototype', depth: 0, also: [], goes: [], holds: true },
      { id: 'review', depth: 1, also: ['design'], goes: [false], holds: true },
      { id: 'accepted', depth: 2, also: [], goes: [false, false], holds: false },
    ]);
  });

  it('shows the first few, those that hold something up before the rest, and nothing whose cause it leaves out', () => {
    const many = Array.from({ length: 5 }, (_, i): HeldPiece[] => [{ id: `alone${i}`, before: [] }, { id: `first${i}`, before: [] }, { id: `then${i}`, before: [`first${i}`] }]).flat();
    const { columns, rows } = heldOf(many);
    expect(columns).toEqual([['first0', 'first1', 'first2'], ['then0', 'then1', 'then2']]);
    expect(rows.map((r) => r.id)).toEqual(['first0', 'then0', 'first1', 'then1', 'first2', 'then2']);
  });

  it('is nothing where nothing is late, and one column where nothing waits for another', () => {
    expect(heldOf([])).toEqual({ columns: [], links: [], rows: [] });
    expect(heldOf([{ id: 'a', before: ['gone'] }, { id: 'b', before: [] }]).columns).toEqual([['a', 'b']]);
  });

  it('says of a step that goes on that the line does, for whatever else stands under the same piece', () => {
    const { rows } = heldOf([{ id: 'a', before: [] }, { id: 'b', before: ['a'] }, { id: 'c', before: ['b'] }, { id: 'd', before: ['a'] }]);
    expect(rows.map((r) => [r.id, r.goes])).toEqual([['a', []], ['b', [true]], ['c', [true, false]], ['d', [false]]]);
  });

  it('fills the room from the reading side, every column in the middle of the height', () => {
    const { cards, lines, height } = layHeld(heldOf(five), { width: 1000, tall: 80, gap: 50, apart: 20, widest: 400 });
    expect(height).toBe(180);
    expect(cards.map((c) => [c.id, c.x, c.y])).toEqual([['design', 0, 0], ['prototype', 0, 100], ['environments', 350, 0], ['review', 350, 100], ['accepted', 700, 50]]);
    expect(cards.every((c) => c.width === 300)).toBe(true);
    expect(lines[0]!.d).toBe('M300 40C325 40 325 40 350 40');
    expect(lines.every((l) => l.line === 'late')).toBe(true);
    expect(layHeld(heldOf(five.slice(0, 3)), { width: 1000, tall: 80, gap: 50, apart: 20, widest: 400 }).cards[0]!.width).toBe(400);
  });

  it('leads a line past a column through the room between its pieces, never across one', () => {
    const held = heldOf([{ id: 'a', before: [] }, { id: 'x', before: [] }, { id: 'b', before: ['a'] }, { id: 'c', before: ['a'] }, { id: 'd', before: ['b', 'x'] }]);
    const { cards, lines } = layHeld(held, { width: 1000, tall: 80, gap: 50, apart: 20, widest: 400 });
    const long = lines[held.links.findIndex((l) => l.first === 'x' && l.then === 'd')]!.d;
    const [, y] = /C\S+ \S+ \S+ \S+ 350 (\S+)H650/.exec(long)!;
    const middle = cards.filter((c) => c.x === 350);
    expect(middle).toHaveLength(2);
    for (const c of middle) expect(Number(y) < c.y || Number(y) > c.y + 80).toBe(true);
  });
});
