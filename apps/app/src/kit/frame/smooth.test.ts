import { describe, expect, it } from 'vitest';
import { answers, countOf, framesOf, isMeant, lasts, moves, springAt, strengthAt, towards, type Growth } from './smooth';

const KINDS = Object.keys(moves) as Growth[];
const steps = (all: number[]) => all.slice(1).map((way, i) => Math.abs(way - all[i]!));

describe('the way a box takes', () => {
  it('starts where it is, ends where it goes and never passes it', () => {
    for (const how of KINDS) {
      const opening = framesOf({ way: 0, speed: 0 }, 1, moves[how].opens);
      expect(opening[0]).toBe(0);
      expect(opening.at(-1)).toBe(1);
      expect(Math.max(...opening)).toBeLessThanOrEqual(1);
      const closing = framesOf({ way: 1, speed: 0 }, 0, moves[how].closes);
      expect(closing.at(-1)).toBe(0);
      expect(Math.min(...closing)).toBeGreaterThanOrEqual(0);
      // The way out is the quicker one.
      expect(closing.length).toBeLessThan(opening.length);
    }
  });

  it('is turned round from where it is with the speed it has, so no frame jumps', () => {
    for (const how of KINDS) {
      const { opens, closes } = moves[how];
      for (const at of [0.03, 0.08, 0.15, 0.25]) {
        const now = springAt({ way: 0, speed: 0 }, 1, opens, at);
        const before = springAt({ way: 0, speed: 0 }, 1, opens, at - 1 / 60);
        const back = framesOf(now, 0, closes);
        expect(back[0]).toBeCloseTo(now.way, 10);
        // The first step back differs from the last step in by what a spring can do in one frame.
        expect(Math.abs(back[1]! - now.way - (now.way - before.way))).toBeLessThan(0.17);
        expect(back.at(-1)).toBe(0);
      }
    }
  });

  it('knows its own speed, with weight or without', () => {
    const [from, soon] = [{ way: 1, speed: -3 }, 0.36];
    for (const damping of [1, 0.9, 0.8]) {
      for (const t of [0.01, 0.1, 0.3]) {
        const measured = (springAt(from, 0, soon, t + 1e-5, damping).way - springAt(from, 0, soon, t - 1e-5, damping).way) / 2e-5;
        expect(springAt(from, 0, soon, t, damping).speed).toBeCloseTo(measured, 3);
      }
      const { way, speed } = springAt(from, 0, soon, 0, damping);
      expect([way, speed]).toEqual([expect.closeTo(1, 10), expect.closeTo(-3, 10)]);
    }
  });

  it('goes a little past its place with weight, comes back to it, and is turned round there as anywhere', () => {
    const past = (damping: number) => Math.max(...framesOf({ way: 0, speed: 0 }, 1, 0.23, damping)) - 1;
    expect(past(0.8)).toBeGreaterThan(0.005);
    expect(past(0.8)).toBeLessThan(0.02);
    expect(past(0.9)).toBeLessThan(0.002);
    expect(framesOf({ way: 0, speed: 0 }, 1, 0.23, 0.8).at(-1)).toBe(1);
    // Halfway, taken up again from there: the same way as if nothing had come between.
    const half = springAt({ way: 0, speed: 0 }, 1, 0.23, 0.08, 0.8);
    expect(springAt(half, 1, 0.23, 0.07, 0.8).way).toBeCloseTo(springAt({ way: 0, speed: 0 }, 1, 0.23, 0.15, 0.8).way, 10);
    // A damping close to 1 and 1 itself are one movement.
    expect(springAt({ way: 0, speed: 2 }, 1, 0.23, 0.1, 0.99999).way).toBeCloseTo(springAt({ way: 0, speed: 2 }, 1, 0.23, 0.1).way, 3);
  });

  it('takes a sheet no further than 64 points in a frame, however tall it is', () => {
    for (const points of [430, 660, 743, 844, 932]) {
      for (const soon of [moves.sheet.opens, moves.sheet.closes]) {
        const all = framesOf({ way: 1, speed: 0 }, 0, answers(soon, points));
        expect(Math.max(...steps(all)) * points).toBeLessThanOrEqual(64);
      }
    }
  });

  it('leaves with the speed a finger gave it', () => {
    const thrown = framesOf({ way: 0.8, speed: -4 }, 0, moves.sheet.closes);
    expect(steps(thrown)[0]).toBeGreaterThan(4 / 60 - 0.01);
    expect(thrown.length).toBeLessThan(framesOf({ way: 0.8, speed: 0 }, 0, moves.sheet.closes).length + 1);
  });

  it('is over within three quarters of a second', () => {
    for (const how of KINDS) {
      expect(lasts(framesOf({ way: 0, speed: 0 }, 1, moves[how].opens).length)).toBeLessThan(720);
      expect(lasts(framesOf({ way: 1, speed: 0 }, 0, moves[how].closes).length)).toBeLessThan(600);
    }
  });
});

describe('how strong it is', () => {
  it('is all there early on the way in, and gone before the way out ends', () => {
    expect(strengthAt('panel', 1, { way: 0, strength: 0 }, 0)).toBe(0);
    expect(strengthAt('panel', 1, { way: 0, strength: 0 }, 0.36)).toBeCloseTo(1);
    expect(strengthAt('panel', 0, { way: 1, strength: 1 }, 1)).toBe(1);
    expect(strengthAt('panel', 0, { way: 1, strength: 1 }, 0.3)).toBeCloseTo(0);
  });

  it('goes on from where it was when it is turned round', () => {
    for (const how of KINDS) {
      const in_ = strengthAt(how, 1, { way: 0, strength: 0 }, 0.2);
      expect(strengthAt(how, 0, { way: 0.2, strength: in_ }, 0.2)).toBeCloseTo(in_);
      const out = strengthAt(how, 0, { way: 1, strength: 1 }, 0.6);
      expect(strengthAt(how, 1, { way: 0.6, strength: out }, 0.6)).toBeCloseTo(out);
      expect(strengthAt(how, 1, { way: 0.6, strength: out }, 1)).toBeCloseTo(1);
    }
  });

  it('never leaves a sheet half clear', () => {
    for (const way of [0, 0.3, 0.7, 1]) {
      expect(strengthAt('sheet', 1, { way: 0, strength: 1 }, way)).toBe(1);
      expect(strengthAt('sheet', 0, { way: 1, strength: 1 }, way)).toBe(1);
    }
  });
});

describe('a press on what is in it', () => {
  const asked = { x: 200, y: 450, time: 1000 };
  const drawn = 1020;
  const finger = countOf({ pointerType: 'touch', detail: 1 });
  const [first, half] = [1, 2].map((detail) => countOf({ pointerType: 'mouse', detail }));
  const by = (count = finger, seen: number | null = drawn) => (x: number, time: number) => isMeant(asked, seen, { x, y: 450, time }, count);

  it('isn’t meant for it before it has been on the screen, whatever pressed and wherever', () => {
    for (const count of [finger, first!, half!])
      for (const x of [200, 900]) {
        expect(by(count, null)(x, 5000)).toBe(false);
        expect(by(count, 1400)(x, 1399)).toBe(false);
        expect(by(count, 1400)(x, 1540)).toBe(true);
      }
    expect(isMeant(null, null, asked, null)).toBe(false);
    expect(isMeant(null, 990, asked, null)).toBe(true);
  });

  it('by a finger, is only the second half of a double press where it comes soon after there was something to see, near what opened it', () => {
    expect(by()(203, 1100)).toBe(false);
    expect(by()(203, 1150)).toBe(true);
    expect(by()(900, 1100)).toBe(true);
    // A slow page: the finger is as late as the page was.
    expect(by(finger, 1400)(203, 1500)).toBe(false);
    expect(by(finger, 1400)(203, 1530)).toBe(true);
  });

  it('by the mouse, is told by the count that the browser keeps, however soon it comes', () => {
    expect(by(first!)(212, 1030)).toBe(true);
    expect(by(half!)(212, 1030)).toBe(false);
    expect(by(half!)(212, 1130)).toBe(true);
    // A hand that shakes: the browser counts two that are further apart than its few points as one each.
    expect(by(first!)(204, 1030)).toBe(false);
  });

  it('is taken as a finger’s where the browser does not say what pressed', () => {
    expect([countOf({ detail: 1 }), countOf({ pointerType: '', detail: 0 }), countOf({ pointerType: 'touch', detail: 2 })]).toEqual([null, null, null]);
  });
});

describe('where it comes from', () => {
  it('is a short way towards what was pressed', () => {
    const from = towards('panel', { x: 200, y: 450 }, { x: 1200, y: 450 }, false);
    expect(from).toEqual({ x: -28, y: 0 });
    expect(Math.hypot(...Object.values(towards('panel', { x: 200, y: 90 }, { x: 1200, y: 450 }, false)))).toBeCloseTo(28);
  });

  it('is the page’s side where nothing was pressed', () => {
    expect(towards('panel', null, { x: 1200, y: 450 }, false)).toEqual({ x: -28, y: 0 });
    expect(towards('panel', null, { x: 240, y: 450 }, true)).toEqual({ x: 28, y: 0 });
  });
});
