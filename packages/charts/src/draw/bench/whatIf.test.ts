import { describe, expect, it } from 'vitest';
import type { WorkRoom } from '../work';
import { laneHead, laneLines, landingAxis, layLane, layLanding, layTry, type LaneData, type TryData } from './whatIf';

const sizes: Record<string, { width: number; height: number }> = { today: { width: 40, height: 20 }, line: { width: 60, height: 20 }, 'row:from': { width: 220, height: 40 }, 'row:task': { width: 260, height: 40 }, plan: { width: 70, height: 40 }, pace: { width: 70, height: 40 }, contract: { width: 180, height: 20 } };
const room = (width: number, over: typeof sizes = {}): WorkRoom => ({ width, small: 20, sizeOf: (key: string) => ({ ...sizes, ...over })[key] }) as unknown as WorkRoom;
const wide = () => 70;

/** Two tasks on days: the first under a handle, the second tied to it. */
const two: TryData = {
  from: 0,
  to: 120,
  today: 20,
  rows: [
    { id: 'from', bars: [{ kind: 'now', from: 5, to: 40, done: 20 }], said: 'beside' },
    { id: 'task', bars: [{ kind: 'was', from: 42, to: 90 }, { kind: 'now', from: 30, to: 78 }], said: 'under' },
  ],
  holds: [{ id: 'share', row: 'from', from: 20, to: 40, at: 30 }],
  tie: { hold: 'share', row: 'task' },
  line: null,
  nameWidth: wide,
};
const place = (laid: { places: readonly { key: string; s: number; y: number; w?: number }[] }, key: string) => laid.places.find((p) => p.key === key)!;

describe('a change as it is tried', () => {
  it('puts words after their marks where they fit, else clear of the line that leaves the handle', () => {
    const [desk, phone] = [layTry(room(900), two), layTry(room(320), two)];
    const mark = desk.holds[0]!.y;
    expect(place(desk, 'row:from').y).toBe(mark);
    expect(place(phone, 'row:from').y + sizes['row:from']!.height).toBeLessThan(phone.holds[0]!.y);
    expect(place(phone, 'row:from').y).toBeGreaterThanOrEqual(40);
    for (const laid of [desk, phone]) for (const row of ['row:from', 'row:task']) expect(place(laid, row).y).toBeLessThan(laid.height);
  });

  it('keeps every word inside its edges, at any size of text', () => {
    for (const width of [320, 700, 900])
      for (const by of [1, 2]) {
        const big = Object.fromEntries(Object.entries(sizes).map(([key, size]) => [key, { width: Math.min(size.width * by, width), height: size.height * by }]));
        const laid = layTry(room(width, big), { ...two, line: 118 });
        for (const row of ['row:from', 'row:task']) {
          expect(place(laid, row).s).toBeGreaterThanOrEqual(0);
          expect(place(laid, row).s + big[row]!.width, `${row} at ${width}, ${by}`).toBeLessThanOrEqual(width);
        }
        for (const key of ['today', 'line']) {
          expect(place(laid, key).s - big[key]!.width / 2).toBeGreaterThanOrEqual(0);
          expect(place(laid, key).s + big[key]!.width / 2).toBeLessThanOrEqual(width);
        }
      }
  });

  it('never draws a day through what a row says', () => {
    /** Where a line stands, and from where to where it goes. */
    const pieces = (d: string) => [...d.matchAll(/M([\d.]+) ([\d.]+)V([\d.]+)/g)].map(([, x, from, to]) => ({ x: Number(x), from: Number(from), to: Number(to) }));
    let across = 0;
    for (const width of [320, 700, 900])
      for (const line of [10, 40, 60, 100, 118]) {
        const laid = layTry(room(width), { ...two, today: 1, line, rows: [two.rows[0]!, { id: 'task', bars: [{ kind: 'was', from: 10, to: 30 }, { kind: 'now', from: line + 2, to: line + 20 }], said: 'under' }], tie: null });
        const days = laid.over.filter((shape) => shape.line === 'ink' && /^(M[\d.]+ [\d.]+V[\d.]+)+$/.test(shape.d));
        expect(days).toHaveLength(1);
        const drawn = pieces(days[0]!.d);
        expect(drawn[0]!.from).toBe(20);
        for (const row of ['row:from', 'row:task']) {
          const { s, y, mid } = laid.places.find(({ key }) => key === row)!;
          const { width: wide, height } = sizes[row]!;
          const [head, foot] = mid ? [y - height / 2, y + height / 2] : [y, y + height];
          const { x } = drawn[0]!;
          if (x > s && x < s + wide) across += 1;
          for (const piece of drawn) expect(piece.x > s && piece.x < s + wide && piece.from < foot && piece.to > head, `${row}, a line at ${line}, ${width} wide`).toBe(false);
        }
      }
    // Some of them would have gone through.
    expect(across).toBeGreaterThan(3);
  });

  it('keeps the words of days off under those days', () => {
    const off = layTry(room(900), { ...two, rows: [{ id: 'task', bars: [{ kind: 'off', from: 50, to: 55 }], said: 'under' }], holds: [], tie: null });
    expect(place(off, 'row:task').s).toBeCloseTo((896 * 50) / 120 + 2 + 8, 0);
  });

  it('holds the handle on its day, between the days it goes to', () => {
    const [hold] = layTry(room(900), two).holds;
    expect(hold!.at).toBeCloseTo((hold!.from + hold!.to) / 2, 5);
  });

  it('hangs the two handles of days off outside them, so neither covers the other', () => {
    const one: TryData = {
      ...two,
      rows: [{ id: 'task', bars: [{ kind: 'off', from: 50, to: 51 }], said: 'under' }],
      holds: [
        { id: 'offFrom', row: 'task', from: 20, to: 100, at: 50, aside: -1 },
        { id: 'offTo', row: 'task', from: 21, to: 101, at: 51, aside: 1 },
      ],
      tie: null,
    };
    const [first, last] = layTry(room(900), one).holds;
    expect(last!.at - first!.at).toBeGreaterThanOrEqual(28);
  });

  it('draws no days for a sum of money', () => {
    const laid = layTry(room(700), { ...two, today: null, rows: [{ id: 'task', bars: [{ kind: 'now', from: 0, to: 80, done: 50 }], said: 'under' }], holds: [], tie: null });
    expect(laid.places.map(({ key }) => key)).toEqual(['row:task']);
    expect(laid.over.some((shape) => shape.line === 'today')).toBe(false);
  });
});

describe('one contract date', () => {
  const data = { from: 0, to: 200, today: 10, dues: [100], now: 90, was: 130 };

  it('is red only once the change lands after the contract’s day', () => {
    const tones = (over: Partial<typeof data> & { delivered?: boolean }) => layLanding(500, 50, { ...data, ...over }).over.map((s) => s.line).filter((line) => line === 'late');
    expect(tones({})).toEqual([]);
    expect(tones({ now: 100 })).toEqual([]);
    expect(tones({ now: 101 }).length).toBeGreaterThan(0);
    // What was handed over waits for its party, and is not late.
    expect(tones({ now: 120, delivered: true })).toEqual([]);
  });

  it('shows no move where there is none, and both days while nobody has settled them', () => {
    const [moved, still] = [layLanding(500, 50, data).over.length, layLanding(500, 50, { ...data, was: 90 }).over.length];
    expect(moved).toBeGreaterThan(still);
    expect(layLanding(500, 50, { ...data, dues: [100, 110] }).over.length).toBe(moved + 1);
  });

  it('shares one scale with every other', () => {
    const { scale, lines } = landingAxis(500, data, wide);
    expect(scale.at(200)).toBeCloseTo(492);
    expect(lines.length).toBeGreaterThan(3);
  });
});

describe('one option’s end', () => {
  const data: LaneData = { from: 0, to: 200, contract: 80, ends: { plan: 60, pace: 120 }, was: null };
  const at = (width: number, over: Partial<LaneData> = {}) => layLane(room(width), { ...data, ...over });

  it('is ink up to the contract’s day and red after it', () => {
    const lines = at(600).shapes.filter((s) => s.line === 'late' || s.line === 'ink');
    expect(lines.some((s) => s.line === 'late')).toBe(true);
    expect(at(600, { ends: { plan: 40, pace: 70 } }).shapes.some((s) => s.line === 'late')).toBe(false);
  });

  it('never puts one date over the other, nor past an edge', () => {
    for (const width of [180, 320, 600])
      for (const [plan, pace] of [[60, 62], [2, 4], [196, 199], [120, 60]] as const) {
        const [a, b] = at(width, { ends: { plan, pace } }).places;
        expect(Math.abs(a!.s - b!.s), `${width}: ${plan}, ${pace}`).toBeGreaterThanOrEqual(70);
        for (const p of [a!, b!]) {
          expect(p.s).toBeGreaterThanOrEqual(35);
          expect(p.s).toBeLessThanOrEqual(width - 35);
        }
      }
  });

  it('has one end where no pace is known', () => {
    expect(at(600, { ends: { plan: 60, pace: null } }).places.map(({ key }) => key)).toEqual(['plan']);
  });

  it('puts no date’s words on the contract’s line, whichever side of it they are', () => {
    const line = laneLines(600, data).contract!;
    for (const plan of [70, 79, 80, 81, 90]) {
      const [a] = at(600, { ends: { plan, pace: 180 } }).places;
      expect(Math.abs(a!.s - line), String(plan)).toBeGreaterThan(35);
      expect(a!.s > line, String(plan)).toBe(plan >= 80);
    }
  });

  it('names the contract’s day over the lanes, clear of the months', () => {
    const { places, height } = laneHead(room(600), data, wide);
    expect(place({ places }, 'contract').y).toBe(0);
    for (const month of places.filter(({ key }) => key.startsWith('month:'))) expect(month.y).toBe(20);
    expect(height).toBe(44);
    expect(laneHead(room(600), { ...data, contract: null }, wide).height).toBe(24);
  });
});
