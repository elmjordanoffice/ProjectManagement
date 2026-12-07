import { describe, expect, it } from 'vitest';
import { layoutLifecycle, stageStates } from './lifecycle';

describe('stage states', () => {
  it('marks the stages before the current one done and the rest ahead', () => {
    expect(stageStates(4, 1)).toEqual(['done', 'current', 'ahead', 'ahead']);
    expect(stageStates(4, -1)).toEqual(['ahead', 'ahead', 'ahead', 'ahead']);
    expect(stageStates(4, 4)).toEqual(['done', 'done', 'done', 'done']);
  });
});

describe('the lifecycle track across', () => {
  const band = { from: 1, to: 2 };

  it('draws nothing for no stages', () => {
    expect(layoutLifecycle({ count: 0, current: 0, width: 628, drawing: 'across' }).stages).toEqual([]);
  });

  it('spaces the stages evenly, ink up to the current stage and fill after it, as an 8-thick path', () => {
    const track = layoutLifecycle({ count: 4, current: 1, width: 800, drawing: 'across', band });
    expect(track.thickness).toBe(8);
    expect(track.stages.map((s) => s.x)).toEqual([100, 300, 500, 700]);
    expect(track.done).toEqual({ x1: 100, y1: 4, x2: 300, y2: 4 });
    expect(track.ahead).toEqual({ x1: 300, y1: 4, x2: 700, y2: 4 });
    expect(track.band).toMatchObject({ x: 200, width: 400 });
    expect(track.stages[1]!.slot).toEqual({ x: 200, y: 0, width: 200, height: 52 });
  });

  it('has no ink before the first stage starts, and no fill once every stage is done', () => {
    const before = layoutLifecycle({ count: 4, current: -1, width: 800, drawing: 'across' });
    expect(before.done).toBeNull();
    expect(before.ahead).toEqual({ x1: 100, y1: 4, x2: 700, y2: 4 });
    const after = layoutLifecycle({ count: 4, current: 9, width: 800, drawing: 'across' });
    expect(after.ahead).toBeNull();
    expect(after.done).toEqual({ x1: 100, y1: 4, x2: 700, y2: 4 });
    expect(after.band).toBeNull();
  });

  it('runs right to left in Arabic', () => {
    const track = layoutLifecycle({ count: 4, current: 1, width: 800, drawing: 'across', band, dir: 'rtl' });
    expect(track.stages.map((s) => s.x)).toEqual([700, 500, 300, 100]);
    expect(track.done).toEqual({ x1: 700, y1: 4, x2: 500, y2: 4 });
    expect(track.band).toMatchObject({ x: 200, width: 400 });
    expect(track.stages[0]!.slot.x).toBe(600);
  });

  it('draws one stage alone', () => {
    const one = layoutLifecycle({ count: 1, current: 0, width: 300, drawing: 'across' });
    expect(one.stages).toHaveLength(1);
    expect(one.done).toBeNull();
    expect(one.ahead).toBeNull();
  });
});

describe('the lifecycle track down, on a phone', () => {
  it('stacks the stages with the path on the start side and the band beside the rows it spans', () => {
    const track = layoutLifecycle({ count: 4, current: 2, width: 318, drawing: 'down', band: { from: 1, to: 2 }, slotHeight: 44 });
    expect(track.stages.map((s) => s.y)).toEqual([22, 66, 110, 154]);
    expect(track.stages[0]!.x).toBe(8 + 8 + 4);
    expect(track.done).toEqual({ x1: 20, y1: 22, x2: 20, y2: 110 });
    expect(track.band).toEqual({ x: 0, y: 44, width: 8, height: 88 });
    expect(track.height).toBe(176);
  });

  it('puts the path on the right in Arabic', () => {
    const track = layoutLifecycle({ count: 4, current: 0, width: 318, drawing: 'down', slotHeight: 44, dir: 'rtl' });
    expect(track.stages[0]!.x).toBe(314);
  });

  it('centres the path in a lane wide enough for its markers', () => {
    const track = layoutLifecycle({ count: 4, current: 0, width: 32, drawing: 'down', slotHeight: 44, lane: 32 });
    expect(track.stages[0]!.x).toBe(16);
    const rtl = layoutLifecycle({ count: 4, current: 0, width: 32, drawing: 'down', slotHeight: 44, lane: 32, dir: 'rtl' });
    expect(rtl.stages[0]!.x).toBe(16);
    const banded = layoutLifecycle({ count: 4, current: 0, width: 48, drawing: 'down', band: { from: 1, to: 2 }, slotHeight: 44, lane: 32 });
    expect(banded.stages[0]!.x).toBe(8 + 8 + 16);
  });
});
