import { describe, expect, it } from 'vitest';
import { foldLevel, layoutRiskMap, listBeside, riskGridFor, spreadMarkers } from './riskMap';

describe('folding a five-step scale', () => {
  it('folds 1–2 into low, 3 into medium and 4–5 into high', () => {
    expect([1, 2, 3, 4, 5].map((l) => foldLevel(l, 5, 3))).toEqual([1, 1, 2, 3, 3]);
  });

  it('keeps a step on its own scale, rounds and clamps what is out of range', () => {
    expect(foldLevel(4, 5, 5)).toBe(4);
    expect(foldLevel(2.6, 3, 3)).toBe(3);
    expect(foldLevel(9, 5, 5)).toBe(5);
    expect(foldLevel(0, 3, 3)).toBe(1);
  });
});

describe('spreading numbered markers in a cell', () => {
  it('centres one marker, and spreads several so none overlaps', () => {
    expect(spreadMarkers(0, 72, 20)).toEqual([]);
    expect(spreadMarkers(1, 72, 20)).toEqual([{ dx: 0, dy: 0 }]);
    const three = spreadMarkers(3, 72, 20);
    for (const a of three) for (const b of three) if (a !== b) expect(Math.hypot(a.dx - b.dx, a.dy - b.dy)).toBeGreaterThanOrEqual(20);
    for (const m of three) expect(Math.abs(m.dx) + 10).toBeLessThanOrEqual(36);
  });
});

describe('the form a risk map takes in the room it has', () => {
  it('is 5 by 5 while each of its cells can still be pressed, and 3 by 3 in less', () => {
    expect(riskGridFor(5 * 44 + 4 * 2 + 90, 90)).toBe(5);
    expect(riskGridFor(5 * 44 + 4 * 2 + 89, 90)).toBe(3);
  });

  it('puts the named risks beside it only where a name can be read there', () => {
    // Half a row on a desktop: the map takes 460 of 520, and the names go under it.
    expect(listBeside(520, 460, 24)).toBe(false);
    expect(listBeside(460 + 24 + 159, 460, 24)).toBe(false);
    expect(listBeside(460 + 24 + 160, 460, 24)).toBe(true);
  });
});

describe('the risk map', () => {
  const risks = [
    { id: 'r1', likelihood: 5, impact: 5 },
    { id: 'r2', likelihood: 4, impact: 5, incomplete: true },
    { id: 'r3', likelihood: 1, impact: 1, overdue: true },
    { id: 'r4', likelihood: 1, impact: 2, incomplete: true, overdue: true },
  ];

  it('draws an empty grid with no risks', () => {
    const map = layoutRiskMap({ risks: [], scale: 5, grid: 5, width: 628, cellMax: 64 });
    expect(map.cells).toHaveLength(25);
    expect(map.cells.every((c) => c.riskIds.length === 0 && c.attention === null)).toBe(true);
  });

  it('puts likelihood rising upward and impact growing in the reading direction', () => {
    const map = layoutRiskMap({ risks, scale: 5, grid: 5, width: 628, cellMax: 64 });
    const top = map.cells.find((c) => c.riskIds.includes('r1'))!;
    const bottom = map.cells.find((c) => c.riskIds.includes('r3'))!;
    expect(top.y).toBe(0);
    expect(top.x).toBeGreaterThan(bottom.x);
    expect(bottom.y).toBe(4 * 66);
    // The corner where both are highest is at the top, on the end side, and is drawn like every other cell.
    expect([top.likelihood, top.impact]).toEqual([5, 5]);
    expect(top.x).toBe(Math.max(...map.cells.map((c) => c.x)));
    expect('corner' in top).toBe(false);
  });

  it('sizes cells from the width, up to their target and never below 44', () => {
    expect(layoutRiskMap({ risks, scale: 5, grid: 5, width: 1016, cellMax: 72 }).size).toBe(72);
    expect(layoutRiskMap({ risks, scale: 5, grid: 3, width: 200, cellMax: 88, axis: 40 }).size).toBe(52);
    expect(layoutRiskMap({ risks, scale: 5, grid: 5, width: 100, cellMax: 64 }).size).toBe(44);
  });

  it('folds into 3 by 3 on a phone, and draws a three-step register 3 by 3 everywhere', () => {
    const phone = layoutRiskMap({ risks, scale: 5, grid: 3, width: 318, cellMax: 88 });
    expect(phone.grid).toBe(3);
    const high = phone.cells.find((c) => c.likelihood === 3 && c.impact === 3)!;
    expect(high.riskIds).toEqual(['r1', 'r2']);
    expect(high.attention).toBe('incomplete');
    expect(layoutRiskMap({ risks: [], scale: 3, grid: 5, width: 628, cellMax: 64 }).grid).toBe(3);
  });

  it('marks a cell overdue over incomplete, and says whether its word fits', () => {
    const phone = layoutRiskMap({ risks, scale: 5, grid: 3, width: 318, cellMax: 88 });
    const low = phone.cells.find((c) => c.likelihood === 1 && c.impact === 1)!;
    expect(low.riskIds).toEqual(['r3', 'r4']);
    expect(low.attention).toBe('overdue');
    expect(low.wordFits).toBe(true);
    expect(layoutRiskMap({ risks, scale: 5, grid: 5, width: 300, cellMax: 64 }).cells[0]!.wordFits).toBe(false);
  });

  it('numbers the top risks in their cells, spread apart', () => {
    const map = layoutRiskMap({ risks, scale: 5, grid: 3, width: 318, cellMax: 88, numbered: ['r1', 'r2', 'r3'] });
    const high = map.cells.find((c) => c.likelihood === 3 && c.impact === 3)!;
    expect(high.markers.map((m) => m.number)).toEqual([1, 2]);
    expect(high.markers[0]!.cx).not.toBe(high.markers[1]!.cx);
    for (const m of high.markers) {
      expect(m.cx).toBeGreaterThan(high.x);
      expect(m.cx).toBeLessThan(high.x + high.size);
    }
  });

  it('mirrors in Arabic: impact grows to the left, likelihood still rises', () => {
    const ltr = layoutRiskMap({ risks, scale: 5, grid: 5, width: 628, cellMax: 64, axis: 60 });
    const rtl = layoutRiskMap({ risks, scale: 5, grid: 5, width: 628, cellMax: 64, axis: 60, dir: 'rtl' });
    expect(rtl.x).toBe(628 - 60 - rtl.width);
    rtl.cells.forEach((c, i) => {
      const l = ltr.cells[i]!;
      expect(c.y).toBe(l.y);
      expect(c.x - rtl.x).toBe(ltr.width - (l.x - ltr.x) - l.size);
    });
    const highest = rtl.cells.find((c) => c.likelihood === 5 && c.impact === 5)!;
    expect(highest.x).toBe(rtl.x);
  });

  it('leaves out a risk with no rating', () => {
    const map = layoutRiskMap({ risks: [{ id: 'x', likelihood: Number.NaN, impact: 3 }], scale: 5, grid: 5, width: 628, cellMax: 64 });
    expect(map.cells.flatMap((c) => c.riskIds)).toEqual([]);
  });
});
