import { describe, expect, it } from 'vitest';
import { asideFor } from './aside';

describe('how far a page slides for the keyboard while a panel lies over its end', () => {
  // The bar's side and the panel's, in a window of 1440.
  const room = { start: 280, end: 996 };
  const name = 312;
  const confirm = { start: 1100, end: 1200 };

  it('stays where it is for a stop that is seen', () => {
    expect(asideFor({ start: 600, end: 700 }, name, room, 0)).toBe(0);
  });
  it('goes just as far as shows a stop the panel covers', () => {
    expect(asideFor(confirm, name, room, 0)).toBe(204);
    expect(asideFor({ start: 960, end: 1010 }, name, room, 0)).toBe(14);
  });
  it('stays there while the next stops are seen', () => {
    expect(asideFor({ start: 1000, end: 1080 }, null, room, 204)).toBe(204);
    expect(asideFor({ start: 1210, end: 1250 }, name, room, 204)).toBe(254);
  });
  it('slides back for a stop that would be under the bar', () => {
    expect(asideFor({ start: 312, end: 500 }, null, room, 204)).toBe(0);
  });
  it('slides back where the room holds the stop and what its row is about', () => {
    expect(asideFor({ start: 700, end: 800 }, name, room, 204)).toBe(0);
    expect(asideFor({ start: 900, end: 1020 }, name, room, 204)).toBe(24);
  });
  it('keeps still for a row wider than the room, whose first words are in sight', () => {
    expect(asideFor({ start: 312, end: 1376 }, null, room, 0)).toBe(0);
    expect(asideFor({ start: 312, end: 1376 }, null, room, 204)).toBe(0);
  });
  it('shows the first words of a wide field that starts under the panel', () => {
    expect(asideFor({ start: 1000, end: 1900 }, null, room, 0)).toBe(164);
  });
});
