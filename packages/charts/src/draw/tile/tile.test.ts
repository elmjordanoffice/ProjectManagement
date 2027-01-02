import { describe, expect, it } from 'vitest';
import { layMoveBars, layMoveHead, lateTicks, MOST_MOVES, moveBarsHeight, MOST_STONES, countRows, partWidths, stonesAcross, trackWidth, waitStones, type MoveBarInput } from '.';
import { layPins } from './pins';

/** The figures are the sample project's, on 10 March 2027. */

const SIZES: Record<string, { width: number; height: number }> = { contract: { width: 128, height: 26 }, pace: { width: 60, height: 26 }, today: { width: 38, height: 18 } };
const sizeOf = (id: string) => SIZES[id];
const GO_LIVE = { today: '2027-03-10', pins: [{ id: 'contract', on: '2027-08-31' }, { id: 'pace', on: '2027-12-08' }], late: ['2027-08-31', '2027-12-08'] as const };

describe('counting stones', () => {
  it('stand fourteen to a row, and twenty once there are more than four rows of them', () => {
    expect([1, 14, 28, 56, 57, MOST_STONES].map((count) => stonesAcross(count, 250))).toEqual([14, 14, 14, 14, 20, 20]);
  });

  it('stand two rows in one where the tile has the room', () => {
    expect([250, 560, 600, 1100].map((width) => stonesAcross(28, width))).toEqual([14, 14, 28, 28]);
    expect([600, 1100].map((width) => stonesAcross(80, width))).toEqual([20, 40]);
  });

  it('never leave their tile, and are as large in a wide one as in the next', () => {
    const all = (n: number) => Array.from({ length: n }, () => 'open' as const);
    for (const width of [150, 250, 500, 1100]) for (const n of [1, 5, 14, 28, 57, 100]) expect(countRows(all(n), width).width, `${n} in ${width}`).toBeLessThanOrEqual(width);
    expect(countRows(all(5), 500).height).toBe(countRows(all(5), 1100).height);
    expect(countRows(all(28), 250).height).toBeGreaterThan(countRows(all(14), 250).height);
  });
});

describe('the stones of what waits', () => {
  it('are one a task, on one scale, so that the longer row is the one more waits for', () => {
    const rows = [19, 17, 8].map((count) => waitStones(count, 19, 209));
    expect(rows.map((r) => r.xs.length)).toEqual([19, 17, 8]);
    expect(rows.map((r) => r.length)).toEqual([206, 184, 85]);
    expect(new Set(rows.map((r) => r.stone)).size).toBe(1);
  });

  it('stand closer where there are more, and are one bar past what can be told apart', () => {
    const many = waitStones(40, 40, 190);
    expect(many.bar).toBe(false);
    expect(many.length).toBeLessThanOrEqual(190);
    expect(waitStones(150, 150, 190)).toEqual({ xs: [], stone: 0, length: 190, bar: true });
    expect(waitStones(1, 150, 190).length).toBeGreaterThan(5);
    expect(waitStones(0, 19, 190)).toMatchObject({ xs: [], length: 0 });
  });
});

describe('the ticks of a late task', () => {
  it('are one a day, end at the far edge so that rows compare, and grow stronger to today', () => {
    for (const days of [1, 24, 28]) {
      const { ticks, bar } = lateTicks(days, 140);
      expect(bar).toBe(false);
      expect(ticks).toHaveLength(days);
      expect(ticks.at(-1)).toEqual({ x: 137.5, opacity: 1 });
      expect(ticks.map((tick) => tick.opacity)).toEqual([...ticks.map((tick) => tick.opacity)].sort((a, b) => a - b));
    }
    expect(lateTicks(28, 140).ticks[0]!.x).toBeLessThan(lateTicks(24, 140).ticks[0]!.x);
  });

  it('stand closer when there are more, and are one bar once they can’t be told apart', () => {
    const { ticks } = lateTicks(36, 140);
    expect(ticks).toHaveLength(36);
    expect(ticks[0]!.x).toBeGreaterThanOrEqual(0);
    expect(lateTicks(90, 140)).toMatchObject({ ticks: [], bar: true });
    expect(lateTicks(0, 140)).toMatchObject({ ticks: [], bar: false });
  });
});

describe('a bar in parts', () => {
  it('is as long as it is wide, each part by its share', () => {
    // Spent, still in the budget, over it.
    const widths = partWidths([406_500, 3_193_500, 308_654], 318, 3);
    expect(widths.reduce((a, b) => a + b, 0) + 6).toBeCloseTo(318, 1);
    expect(widths[0]! / widths[2]!).toBeCloseTo(406_500 / 308_654, 1);
  });

  it('shows every part there is, however small, and nothing where there is nothing', () => {
    const widths = partWidths([1, 9999, 0], 300, 3);
    expect(widths[0]).toBe(6);
    expect(widths[2]).toBe(0);
    expect(widths[0]! + widths[1]! + 3).toBeCloseTo(300, 1);
    expect(partWidths([0, 0], 300, 3)).toEqual([0, 0]);
  });

  it('fills a track by its share, never past its end', () => {
    expect([trackWidth(0, 200), trackWidth(0.001, 200), trackWidth(0.5, 200), trackWidth(1.4, 200), trackWidth(0.5, 0)]).toEqual([0, 6, 100, 200, 0]);
  });
});

describe('a day that is near', () => {
  it('never runs its line through today’s word, whichever side of its line that stands on', () => {
    for (const width of [300, 364, 540, 760]) {
      for (const today of ['2027-04-02', '2027-04-18', '2027-04-29']) {
        const laid = layPins({ today, pins: [{ id: 'pace', on: '2027-04-30' }, { id: 'contract', on: '2027-05-04' }] }, { width, sizeOf });
        const [from, to] = [laid.today.s, laid.today.s + SIZES.today!.width];
        expect(from).toBeGreaterThanOrEqual(0);
        expect(laid.pins.filter(({ x }) => x > from && x < to)).toEqual([]);
      }
    }
  });
});

describe('pins on a grid of months', () => {
  const laid = layPins(GO_LIVE, { width: 364, sizeOf });

  it('puts every day at its own place, from the first of its month', () => {
    const span = 306;
    expect(laid.today.x).toBeCloseTo((9 / span) * 364, 0);
    const at = Object.fromEntries(laid.pins.map((pin) => [pin.id, pin.x]));
    expect(at.contract).toBeCloseTo((183 / span) * 364, 0);
    expect(at.pace).toBeCloseTo((282 / span) * 364, 0);
    expect(laid.months).toHaveLength(9);
  });

  it('keeps every word inside the drawing, and off the others, at every width and with long words', () => {
    for (const width of [260, 300, 364, 520, 1072])
      for (const k of [1, 1.3, 2]) {
        const size = (id: string) => ({ width: SIZES[id]!.width * k, height: SIZES[id]!.height * k });
        const { pins, today, height } = layPins(GO_LIVE, { width, sizeOf: size });
        const boxes = [...pins.map((pin) => ({ s: pin.s, y: pin.y, ...size(pin.id) })), { ...today, ...size('today') }];
        for (const [i, a] of boxes.entries()) {
          if (a.width <= width - 16) {
            expect(a.s).toBeGreaterThanOrEqual(0);
            expect(a.s + a.width).toBeLessThanOrEqual(width);
          }
          expect(a.y + a.height).toBeLessThanOrEqual(height);
          for (const b of boxes.slice(i + 1)) expect(a.s + a.width <= b.s || b.s + b.width <= a.s || a.y + a.height <= b.y || b.y + b.height <= a.y, `${width} ${k}`).toBe(true);
        }
      }
  });

  it('keeps every day’s line clear of round corners, and no further out than that', () => {
    const lastOfMonth = { today: '2027-03-10', pins: [{ id: 'contract', on: '2027-08-31' }, { id: 'pace', on: '2027-08-25' }] };
    const firstOfMonth = { today: '2027-04-01', pins: [{ id: 'contract', on: '2027-08-31' }] };
    for (const width of [260, 320, 364, 553, 1072])
      for (const input of [lastOfMonth, firstOfMonth, GO_LIVE]) {
        const { today, pins } = layPins(input, { width, sizeOf, corner: 28 });
        const lines = [today.x, ...pins.map((pin) => pin.x)];
        expect(Math.min(...lines), `${width}`).toBeGreaterThanOrEqual(28);
        expect(Math.max(...lines), `${width}`).toBeLessThanOrEqual(width - 28);
      }
    expect(layPins(lastOfMonth, { width: 553, sizeOf, corner: 28 }).pins[0]!.x).toBeGreaterThan(553 - 28 - 6);
    expect(layPins(lastOfMonth, { width: 0, sizeOf, corner: 28 }).pins).toHaveLength(2);
  });

  it('draws nothing through today’s word, on whichever day of the late ones it is, at every width and with long words', () => {
    const on = (today: string, contract: string, pace: string) => ({ today, pins: [{ id: 'contract', on: contract }, { id: 'pace', on: pace }], late: [contract, pace] as const });
    const days = [GO_LIVE, on('2027-03-10', '2027-03-10', '2027-05-20'), on('2027-03-10', '2027-03-04', '2027-05-20'), on('2027-03-10', '2027-01-05', '2027-06-30'), on('2027-03-10', '2026-08-31', '2027-03-14'), on('2027-03-10', '2027-03-08', '2027-03-12'), on('2027-03-10', '2027-01-10', '2027-03-10')];
    for (const input of days)
      for (const width of [260, 300, 364, 520, 1072])
        for (const [k, wide] of [[1, 38], [1, 28], [1.3, 38], [2, 38]] as const) {
          const size = (id: string) => ({ width: (id === 'today' ? wide : SIZES[id]!.width) * k, height: SIZES[id]!.height * k });
          const { pins, today, hatch, hatchTop, foot, height } = layPins(input, { width, sizeOf: size, corner: 28 });
          const [s, e, over] = [today.s, today.s + size('today').width, today.y];
          const says = `${input.today} ${input.late[0]} ${width} ${k}`;
          const through = [...pins, ...hatch.map(({ x }) => ({ x, from: hatchTop }))].filter(({ x, from }) => x > s - 3 && x < e + 3 && from < height && foot > over);
          expect(through, says).toEqual([]);
          expect(s, says).toBeGreaterThanOrEqual(0);
          expect(e, says).toBeLessThanOrEqual(width);
          expect(over + size('today').height, says).toBeLessThanOrEqual(height);
          // The late days are still seen between the pins and the foot.
          expect(foot - hatchTop, says).toBeGreaterThan(20);
        }
  });

  it('hatches the late days alone, darker the later they are', () => {
    const [contract, pace] = ['contract', 'pace'].map((id) => laid.pins.find((pin) => pin.id === id)!.x);
    expect(laid.hatch.length).toBeGreaterThan(20);
    for (const line of laid.hatch) {
      expect(line.x).toBeGreaterThan(contract!);
      expect(line.x).toBeLessThan(pace!);
    }
    expect(laid.hatch.at(-1)!.opacity).toBeGreaterThan(laid.hatch[0]!.opacity);
    expect(layPins({ ...GO_LIVE, late: null }, { width: 364, sizeOf }).hatch).toEqual([]);
  });

  it('draws a date that is near as near: at least half a year is shown', () => {
    const near = layPins({ today: '2027-03-10', pins: [{ id: 'contract', on: '2027-03-21' }] }, { width: 364, sizeOf });
    expect(near.pins[0]!.x).toBeLessThan(364 * 0.2);
  });

  it('draws a month that is over, and a day in December', () => {
    const over = layPins({ today: '2027-12-31', pins: [{ id: 'contract', on: '2027-10-05' }] }, { width: 364, sizeOf });
    expect(over.today.x).toBeGreaterThan(over.pins[0]!.x);
    expect(over.today.x).toBeLessThanOrEqual(364);
    expect(over.today.s + SIZES.today!.width).toBeLessThanOrEqual(364);
  });
});

describe('tasks before and after they are moved', () => {
  const rows: MoveBarInput[] = [
    { id: 'prototype', was: ['2027-01-21', '2027-02-10'], now: ['2027-03-10', '2027-03-21'] },
    { id: 'document', was: ['2027-01-25', '2027-02-14'], now: ['2027-03-10', '2027-03-17'] },
    { id: 'accepted', was: ['2027-02-28', '2027-02-28'], now: ['2027-04-04', '2027-04-04'] },
  ];

  it('stand on one scale, none past the edges, a milestone still seen', () => {
    const { rows: laid, today } = layMoveBars(rows, '2027-03-10', 188);
    for (const { was, now } of laid)
      for (const bar of [was, now]) {
        expect(bar.x).toBeGreaterThanOrEqual(0);
        expect(bar.x + bar.w).toBeLessThanOrEqual(188.1);
        expect(bar.w).toBeGreaterThanOrEqual(5);
      }
    // What starts again starts today.
    expect(laid[0]!.now.x).toBeCloseTo(today, 1);
    expect(laid[0]!.was.x).toBe(0);
    expect(laid[0]!.was.w).toBeCloseTo((21 / 74) * 188, -1);
  });

  it('show eight at the most', () => {
    const many = Array.from({ length: 24 }, (_, i) => ({ ...rows[0]!, id: String(i) }));
    expect(layMoveBars(many, '2027-03-10', 188).rows).toHaveLength(MOST_MOVES);
    expect(layMoveBars([], '2027-03-10', 188)).toMatchObject({ height: 0, rows: [] });
  });

  it('share the height there is, within it, and stand in its middle where a few would be too far apart', () => {
    const least = layMoveBars(rows, '2027-03-10', 400);
    expect(least.height).toBe(moveBarsHeight(rows.length));
    const tall = layMoveBars(rows, '2027-03-10', 400, 90);
    expect(tall.height).toBe(90);
    expect(tall.bar).toBeGreaterThan(least.bar);
    expect(tall.rows[1]!.y - tall.rows[0]!.y).toBeCloseTo(30, 1);
    const far = layMoveBars(rows, '2027-03-10', 400, 400);
    for (const { rows: laid, bar, height } of [least, tall, far]) {
      const [over, under] = [laid[0]!.y, height - laid.at(-1)!.y - bar];
      expect(over).toBeGreaterThanOrEqual(0);
      expect(over).toBeCloseTo(under, 0);
    }
    expect(far.rows[2]!.y - far.rows[0]!.y).toBeLessThan(100);
  });

  it('are no thin line where there are only one or two', () => {
    expect(layMoveBars(rows.slice(0, 1), '2027-03-10', 400).bar).toBeGreaterThan(12);
    expect([0, 1, 2, 3, 24].map(moveBarsHeight)).toEqual([0, 22, 22, 30, 80]);
  });

  it('have their names in the line of today’s word, at the side it leaves free, and under them where it leaves none', () => {
    const line = { width: 500, word: 40, names: 240 };
    expect(layMoveHead({ ...line, today: 186 })).toEqual({ word: 166, names: 'end' });
    expect(layMoveHead({ ...line, today: 0 })).toEqual({ word: 0, names: 'end' });
    expect(layMoveHead({ ...line, today: 320 })).toEqual({ word: 300, names: 'start' });
    expect(layMoveHead({ ...line, today: 500 })).toEqual({ word: 460, names: 'start' });
    expect(layMoveHead({ ...line, today: 250 }).names).toBe('under');
    expect(layMoveHead({ ...line, width: 290, today: 120 }).names).toBe('under');
  });
});
