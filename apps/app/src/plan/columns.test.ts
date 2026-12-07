import { describe, expect, it } from 'vitest';
import { columnsFor, defaultGridWidth, GRID_MAX, NAME_MIN } from './columns';

const keys = (width: number) => columnsFor(width).map((c) => c.key);
const nameWidth = (width: number) => columnsFor(width).find((c) => c.key === 'name')!.width;

describe('columnsFor (UX-33)', () => {
  it('keeps the task name at least 320 pixels wide once the dates are shown', () => {
    for (const width of [640, 700, 796, 860, GRID_MAX]) {
      expect(keys(width)).toContain('start');
      expect(nameWidth(width)).toBeGreaterThanOrEqual(NAME_MIN);
    }
  });

  it('leaves the dates out together, rather than cut the name, when the list is narrow', () => {
    expect(keys(560)).toEqual(['row', 'name', 'duration']);
    expect(keys(640)).toEqual(['row', 'name', 'duration', 'start', 'finish']);
  });

  it('brings in People and % done before Predecessors, and shows every column at the widest', () => {
    expect(keys(796)).toEqual(['row', 'name', 'duration', 'start', 'finish', 'people', 'done']);
    expect(keys(GRID_MAX)).toEqual(['row', 'name', 'duration', 'start', 'finish', 'predecessors', 'people', 'done']);
  });

  it('fills the list exactly', () => {
    for (const width of [380, 640, 796, GRID_MAX]) expect(columnsFor(width).reduce((sum, c) => sum + c.width, 0)).toBe(width);
  });
});

describe('defaultGridWidth (UX-33)', () => {
  it('opens wide enough for the dates and uncut names on a laptop', () => {
    expect(defaultGridWidth('desktop', 1440)).toBe(640);
    expect(defaultGridWidth('desktop', 1366)).toBe(640);
  });

  it('opens at about 40% of a screen wider than 1,600 pixels, with People and % done', () => {
    expect(defaultGridWidth('desktop', 1920)).toBe(796);
    expect(keys(defaultGridWidth('desktop', 1920))).toEqual(expect.arrayContaining(['people', 'done']));
    expect(defaultGridWidth('desktop', 2560)).toBe(GRID_MAX);
  });

  it('gives the timeline its room first in a small window, and keeps a tablet’s list narrow', () => {
    expect(defaultGridWidth('desktop', 1100)).toBe(376);
    expect(defaultGridWidth('tablet', 1180)).toBe(380);
  });
});
