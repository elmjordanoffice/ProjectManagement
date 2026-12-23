import { describe, expect, it } from 'vitest';
import { arcPath, curve, estimateTextWidth, mirrorSpan, mirrorX, polar, polyline, round, wrappedLines } from './geometry';
import { barRadius, drawingFor, ringStroke } from './sizes';
import { dayNumber, isoOfDay, minutesOf, monthStarts } from './time';

describe('drawings and sizes', () => {
  it('picks the drawing by the width the visual is given, not the window', () => {
    expect([drawingFor(318), drawingFor(599), drawingFor(600), drawingFor(628), drawingFor(899), drawingFor(900), drawingFor(1016)]).toEqual([
      'phone',
      'phone',
      'tablet',
      'tablet',
      'tablet',
      'desktop',
      'desktop',
    ]);
  });

  it('gives a ring a twelfth of its diameter as its stroke, and rounds bar ends to half the bar, at most 6', () => {
    expect([ringStroke(96), ringStroke(80), ringStroke(64)]).toEqual([8, 7, 5]);
    expect([barRadius(8), barRadius(12), barRadius(16)]).toEqual([4, 6, 6]);
  });
});

describe('geometry', () => {
  it('mirrors positions and spans for right to left', () => {
    expect(mirrorX(10, 100, 'ltr')).toBe(10);
    expect(mirrorX(10, 100, 'rtl')).toBe(90);
    expect(mirrorSpan(10, 20, 100, 'rtl')).toBe(70);
    expect(round(-0.001)).toBe(0);
    expect(Object.is(round(-0.001), 0)).toBe(true);
  });

  it('measures angles from the top, clockwise in English and anticlockwise in Arabic', () => {
    expect(polar(50, 50, 10, 0)).toEqual({ x: 50, y: 40 });
    expect(polar(50, 50, 10, 90)).toEqual({ x: 60, y: 50 });
    expect(polar(50, 50, 10, 90, 'rtl')).toEqual({ x: 40, y: 50 });
  });

  it('draws arcs in the reading direction, and a full turn as two halves', () => {
    expect(arcPath(50, 50, 10, 0, 90)).toBe('M 50 40 A 10 10 0 0 1 60 50');
    expect(arcPath(50, 50, 10, 0, 90, 'rtl')).toBe('M 50 40 A 10 10 0 0 0 40 50');
    expect(arcPath(50, 50, 10, 0, 270)).toContain('0 1 1');
    expect(arcPath(50, 50, 10, 0, 360)).toBe('M 50 40 A 10 10 0 1 1 50 60 A 10 10 0 1 1 50 40');
  });

  it('mirrors lines and connectors', () => {
    expect(polyline([{ x: 0, y: 0 }, { x: 10, y: 5 }], 100, 'rtl')).toBe('M 100 0 L 90 5');
    expect(curve({ x: 0, y: 0 }, { x: 20, y: 10 }, 100, 'ltr')).toBe('M 0 0 C 10 0 10 10 20 10');
    expect(curve({ x: 0, y: 0 }, { x: 20, y: 10 }, 100, 'rtl')).toBe('M 100 0 C 90 0 90 10 80 10');
  });

  it('estimates label widths in both scripts, ignoring direction marks', () => {
    expect(estimateTextWidth('', 13)).toBe(0);
    expect(estimateTextWidth('Done 4', 13)).toBeGreaterThan(estimateTextWidth('Done', 13));
    expect(estimateTextWidth('⁨Go-live⁩', 13)).toBe(estimateTextWidth('Go-live', 13));
    expect(estimateTextWidth('متعثّر 8', 14)).toBeGreaterThan(30);
  });
});

describe('wrapped labels', () => {
  it('counts the lines a label takes at its spaces, a word too wide for the width on a line of its own', () => {
    expect(wrappedLines('', 12, 76)).toBe(1);
    expect(wrappedLines('All fine', 12, 76)).toBe(1);
    const state = '4 need attention · 2 without data';
    expect(wrappedLines(state, 12, 1000)).toBe(1);
    expect(wrappedLines(state, 12, 76)).toBeGreaterThan(2);
    expect(wrappedLines('Stakeholders', 12, 10)).toBe(1);
    expect(wrappedLines('a b', 12, 1)).toBe(2);
    // As wide as the estimate says it is, it fits on one line.
    expect(wrappedLines(state, 12, estimateTextWidth(state, 12))).toBe(1);
  });
});

describe('dates', () => {
  it('turns dates into day numbers and back', () => {
    expect(dayNumber('2027-08-31') - dayNumber('2027-08-01')).toBe(30);
    expect(isoOfDay(dayNumber('2027-02-28') + 1)).toBe('2027-03-01');
    expect(dayNumber('2027-08-31T10:00:00Z')).toBe(dayNumber('2027-08-31'));
  });

  it('lists the month starts after a date, across a year end', () => {
    expect(monthStarts(dayNumber('2026-11-15'), dayNumber('2027-02-01')).map(isoOfDay)).toEqual(['2026-12-01', '2027-01-01', '2027-02-01']);
    expect(monthStarts(dayNumber('2027-01-01'), dayNumber('2027-01-20'))).toEqual([]);
  });

  it('reads times of day', () => {
    expect(minutesOf('09:30')).toBe(570);
    expect(minutesOf('00:00')).toBe(0);
  });
});
