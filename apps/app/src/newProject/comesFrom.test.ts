import { describe, expect, it } from 'vitest';
import { comesFrom } from './comesFrom';

const PLACE = { top: 220, bottom: 270 };

describe('where the line of time comes from', () => {
  it('starts where it stood on the page before, while its card has room for it there', () => {
    expect(comesFrom(360, PLACE, 460)).toBe(140);
  });
  it('starts at the end of its card where it stood lower than that', () => {
    expect(comesFrom(700, PLACE, 460)).toBe(190);
  });
  it('stands in its place at once where it stood higher, and where its card has no room under it', () => {
    expect(comesFrom(100, PLACE, 460)).toBe(0);
    expect(comesFrom(360, PLACE, 260)).toBe(0);
  });
});
