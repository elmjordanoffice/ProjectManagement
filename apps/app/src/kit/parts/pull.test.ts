import { describe, expect, it } from 'vitest';
import { letGo, pulls, takes } from './pull';

const sheet = { part: 660, whole: 844 };

describe('letGo', () => {
  it('closes a sheet that was pulled down past a quarter of itself, or thrown down', () => {
    expect(letGo({ ...sheet, from: 'part', at: 480, speed: 0 })).toBe('closed');
    expect(letGo({ ...sheet, from: 'part', at: 620, speed: 1.2 })).toBe('closed');
  });

  it('opens it to the whole screen when it was pulled up half the way there, or thrown up', () => {
    expect(letGo({ ...sheet, from: 'part', at: 760, speed: 0 })).toBe('whole');
    expect(letGo({ ...sheet, from: 'part', at: 670, speed: -1.2 })).toBe('whole');
  });

  it('goes back to where it was after a small pull', () => {
    expect(letGo({ ...sheet, from: 'part', at: 600, speed: 0.2 })).toBe('part');
    expect(letGo({ ...sheet, from: 'part', at: 700, speed: -0.2 })).toBe('part');
    expect(letGo({ ...sheet, from: 'whole', at: 820, speed: 0.1 })).toBe('whole');
  });

  it('comes down from the whole screen one step at a time, unless it is pulled far', () => {
    expect(letGo({ ...sheet, from: 'whole', at: 700, speed: 0 })).toBe('part');
    expect(letGo({ ...sheet, from: 'whole', at: 800, speed: 1.2 })).toBe('part');
    expect(letGo({ ...sheet, from: 'whole', at: 400, speed: 0 })).toBe('closed');
  });
});

describe('pulls', () => {
  it('waits until it is plain what the finger is doing', () => {
    expect(pulls({ dx: 1, dy: 6, top: true })).toBe('wait');
    expect(pulls({ dx: 0, dy: 9, top: true })).toBe('pull');
  });

  it('leaves alone a finger that scrolls, or goes along the line', () => {
    expect(pulls({ dx: 0, dy: 9, top: false })).toBe('not');
    expect(pulls({ dx: 0, dy: -3, top: true })).toBe('not');
    expect(pulls({ dx: 9, dy: 9, top: true })).toBe('not');
  });
});

describe('takes', () => {
  it('goes on as fast as the finger threw it, and no slower than it would by itself', () => {
    expect(takes(300, 2, 250)).toBe(150);
    expect(takes(300, 1, 250)).toBe(250);
    expect(takes(300, 0.2, 250)).toBe(250);
  });
});
