import { describe, expect, it } from 'vitest';
import { layoutArcRing, layoutRing, RING_SEGMENT_LIMIT, workloadRing } from './ring';

describe('the segment ring', () => {
  it('draws nothing with no items', () => {
    const ring = layoutRing({ total: 0, filled: 0, size: 64 });
    expect(ring.kind).toBe('none');
    expect(ring.segments).toEqual([]);
  });

  it('draws one full turn for one item', () => {
    const ring = layoutRing({ total: 1, filled: 1, size: 64 });
    expect(ring.kind).toBe('segments');
    expect(ring.segments).toHaveLength(1);
    expect(ring.segments[0]!.path).toContain(' A ');
    expect(ring.segments[0]!.path.match(/ A /g)).toHaveLength(2);
    expect(ring.segments[0]!.fill).toBe(1);
  });

  it('gives each item a segment, filling the handled ones, with a stroke of a twelfth of its size', () => {
    const ring = layoutRing({ total: 5, filled: 2, size: 96 });
    expect(ring.stroke).toBe(8);
    expect(ring.radius).toBe(44);
    expect(ring.segments.map((s) => s.fill)).toEqual([1, 1, 0, 0, 0]);
    // The gap leaves room for both round caps and 2 px between them.
    const circumference = 2 * Math.PI * 44;
    const total = ring.segments.reduce((sum, s) => sum + s.length, 0);
    expect(circumference - total).toBeCloseTo(5 * (8 + 2), 0);
  });

  it('fills part of a segment while it fills from its last value', () => {
    const ring = layoutRing({ total: 4, filled: 1.5, size: 64 });
    expect(ring.segments.map((s) => s.fill)).toEqual([1, 0.5, 0, 0]);
  });

  it('draws one arc past twelve items, filled by the handled share', () => {
    expect(layoutRing({ total: RING_SEGMENT_LIMIT, filled: 3, size: 64 }).kind).toBe('segments');
    const ring = layoutRing({ total: 20, filled: 5, size: 64 });
    expect(ring.kind).toBe('arc');
    expect(ring.segments).toHaveLength(1);
    expect(ring.segments[0]!.fill).toBe(0.25);
  });

  it('starts at the top and runs clockwise in English, anticlockwise in Arabic', () => {
    const ltr = layoutRing({ total: 4, filled: 0, size: 64 }).segments[0]!.path;
    const rtl = layoutRing({ total: 4, filled: 0, size: 64, dir: 'rtl' }).segments[0]!.path;
    const startX = (p: string) => Number(p.split(' ')[1]);
    const endX = (p: string) => Number(p.split(' ').at(-2));
    expect(startX(ltr)).toBeGreaterThan(32);
    expect(endX(ltr)).toBeGreaterThan(startX(ltr));
    expect(startX(rtl)).toBeLessThan(32);
    expect(endX(rtl)).toBeLessThan(startX(rtl));
    expect(startX(ltr) + startX(rtl)).toBeCloseTo(64, 1);
  });

  it('keeps fill between none and all', () => {
    expect(layoutRing({ total: 3, filled: 9, size: 64 }).segments.map((s) => s.fill)).toEqual([1, 1, 1]);
    expect(layoutArcRing({ share: -1, size: 64 }).segments[0]!.fill).toBe(0);
  });
});

describe('the workload ring', () => {
  it('fills by assigned days against capacity', () => {
    expect(workloadRing(3, 5)).toEqual({ share: 0.6, over: 0, state: 'room' });
  });

  it('is full, and neutral, at exactly the working days', () => {
    expect(workloadRing(5, 5)).toEqual({ share: 1, over: 0, state: 'full' });
  });

  it('draws the part over capacity, and no more than one more turn', () => {
    expect(workloadRing(6, 5)).toEqual({ share: 1, over: 0.2, state: 'over' });
    expect(workloadRing(20, 5).over).toBe(1);
  });

  it('draws nothing for nobody assigned, and work with no capacity as over', () => {
    expect(workloadRing(0, 5).state).toBe('none');
    expect(workloadRing(0, 0).state).toBe('none');
    expect(workloadRing(2, 0)).toEqual({ share: 1, over: 1, state: 'over' });
  });
});
