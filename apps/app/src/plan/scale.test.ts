import { describe, expect, it } from 'vitest';
import { arrowPath, dayNumber, isoOf, makeScale, route, ticks } from './scale';
import { joinList, linkCode, names, parseDay, parseDuration, parsePercent } from './format';

describe('timeline scale', () => {
  const base = { from: '2027-01-17', to: '2027-03-10', weekStart: 0 };

  it('starts on a week boundary a week before the earliest date', () => {
    const s = makeScale({ ...base, zoom: 'weeks', rtl: false });
    expect(isoOf(s.first)).toBe('2027-01-10');
    expect(new Date(`${isoOf(s.first)}T00:00:00Z`).getUTCDay()).toBe(0);
    expect(s.width).toBe(s.days * 28);
  });

  it('starts on the first of a month or quarter when zoomed out', () => {
    expect(isoOf(makeScale({ ...base, zoom: 'months', rtl: false }).first)).toBe('2027-01-01');
    expect(isoOf(makeScale({ ...base, from: '2027-05-20', zoom: 'quarters', rtl: false }).first)).toBe('2027-04-01');
  });

  it('places a task from its start to the end of its finish day', () => {
    const s = makeScale({ ...base, zoom: 'weeks', rtl: false });
    const span = s.span('2027-01-17', '2027-01-19');
    expect(span).toEqual({ x: 7 * 28, width: 3 * 28 });
    expect(s.dayAt(span.x + 1)).toBe(dayNumber('2027-01-17'));
  });

  it('mirrors for right-to-left: the same span, measured from the right', () => {
    const ltr = makeScale({ ...base, zoom: 'weeks', rtl: false });
    const rtl = makeScale({ ...base, zoom: 'weeks', rtl: true });
    const a = ltr.span('2027-01-17', '2027-01-19');
    const b = rtl.span('2027-01-17', '2027-01-19');
    expect(b.width).toBe(a.width);
    expect(b.x).toBe(rtl.width - a.x - a.width);
    expect(rtl.dayAt(b.x + b.width - 1)).toBe(dayNumber('2027-01-17'));
  });

  it('labels weeks over days, and the labels tile the width', () => {
    const s = makeScale({ ...base, zoom: 'weeks', rtl: false });
    const { top, bottom } = ticks(s, 'en', 0);
    expect(top[0]!.label).toBe('10 January 2027');
    expect(top[0]!.width).toBe(7 * 28);
    expect(bottom).toHaveLength(s.days);
    expect(top.reduce((sum, t) => sum + t.width, 0)).toBeCloseTo(s.width);
  });

  it('labels years over months when zoomed to quarters', () => {
    const s = makeScale({ ...base, zoom: 'quarters', rtl: false });
    const { top, bottom } = ticks(s, 'en', 0);
    expect(top[0]!.label).toBe('2027');
    expect(bottom[0]!.label).toBe('Jan');
  });
});

describe('link arrows', () => {
  const pred = { start: 0, end: 100, y: 18 };

  it('runs finish to start straight down when there is room', () => {
    expect(route('FS', pred, { start: 140, end: 200, y: 54 }, 36)).toEqual([
      [100, 18],
      [108, 18],
      [108, 54],
      [140, 54],
    ]);
  });

  it('steps between the rows when the next task starts before the first ends', () => {
    const points = route('FS', pred, { start: 60, end: 200, y: 54 }, 36);
    expect(points).toHaveLength(6);
    expect(points[2]).toEqual([108, 36]);
    expect(points[points.length - 1]).toEqual([60, 54]);
    expect(points[points.length - 2]![0]).toBeLessThan(60);
  });

  it('enters a finish from after it for finish to finish', () => {
    const points = route('FF', pred, { start: 20, end: 80, y: 54 }, 36);
    expect(points[points.length - 1]).toEqual([80, 54]);
    expect(points[1]![0]).toBe(108);
  });

  it('draws the arrowhead pointing along the last segment', () => {
    const { head } = arrowPath([
      [0, 0],
      [10, 0],
    ]);
    expect(head.startsWith('M10 0 L5')).toBe(true);
  });
});

describe('typed values', () => {
  it('reads dates written several ways', () => {
    expect(parseDay('2027-02-21')).toBe('2027-02-21');
    expect(parseDay('21 Feb 2027')).toBe('2027-02-21');
    expect(parseDay('Feb 21, 2027')).toBe('2027-02-21');
    expect(parseDay('21/2/2027')).toBe('2027-02-21');
    expect(parseDay('٢١ فبراير ٢٠٢٧')).toBe('2027-02-21');
    expect(parseDay('31 Feb 2027')).toBeNull();
    expect(parseDay('soon')).toBeNull();
  });

  it('reads lengths and percents', () => {
    expect(parseDuration('12')).toBe(12);
    expect(parseDuration('12d')).toBe(12);
    expect(parseDuration('3 days')).toBe(3);
    expect(parseDuration('-1')).toBeNull();
    expect(parsePercent('40%')).toBe(40);
    expect(parsePercent('140')).toBeNull();
  });

  it('writes links as the predecessors column does', () => {
    expect(linkCode(3, { type: 'FS', lag: 0, lagUnit: 'd' })).toBe('3');
    expect(linkCode(5, { type: 'SS', lag: 2, lagUnit: 'd' })).toBe('5SS+2d');
    expect(linkCode(7, { type: 'FF', lag: -1, lagUnit: 'd' })).toBe('7FF-1d');
    expect(linkCode(2, { type: 'FS', lag: 50, lagUnit: '%' })).toBe('2FS+50%');
  });
});

describe('lists of names', () => {
  it('joins names in each language', () => {
    expect(names('en', ['Design', 'Build'])).toBe('Design and Build');
    expect(names('ar', ['التصميم', 'البناء'])).toBe('التصميم والبناء');
  });

  it('keeps a space after the Arabic "and" before a name in Latin letters', () => {
    expect(joinList('ar', ['Design', 'UX prototype'])).toBe('Design و UX prototype');
  });
});
