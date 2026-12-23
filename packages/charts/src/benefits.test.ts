import { describe, expect, it } from 'vitest';
import { labelAt, layoutBenefitTrack, layoutBenefitValues, placeLabel, trackPosition, VALUE_DOT } from './benefits';

describe('benefit progress', () => {
  it('places the latest value along the track from the starting value to the target, whichever way is better', () => {
    // B1: 4,200 down to a target of 1,500, at 2,350.
    expect(trackPosition({ from: 4200, latest: 2350, to: 1500, met: false })).toBeCloseTo(0.685, 3);
    // Higher is better: 40 up to 60, at 50.
    expect(trackPosition({ from: 40, latest: 50, to: 60, met: false })).toBe(0.5);
    // Moved away from the target: at the start; past it: met, at the end.
    expect(trackPosition({ from: 40, latest: 30, to: 60, met: false })).toBe(0);
    expect(trackPosition({ from: 4, latest: 1.8, to: 2, met: true })).toBe(1);
    expect(trackPosition({ from: null, latest: 7400, to: 2000, met: false })).toBeNull();
  });

  it('draws 8 thick on a phone and 12 wider, from the start side to the end side, mirrored in Arabic', () => {
    const input = { from: 4200, latest: 2350, to: 1500, met: false };
    const phone = layoutBenefitTrack({ input, width: 300, drawing: 'phone' });
    const desk = layoutBenefitTrack({ input, width: 600, drawing: 'desktop', dir: 'rtl' });
    expect([phone.thickness, desk.thickness]).toEqual([8, 12]);
    expect(phone.startX).toBeLessThan(phone.endX);
    expect(desk.startX).toBeGreaterThan(desk.endX);
    expect(phone.dot!.cx).toBeGreaterThan(phone.startX);
    expect(desk.dot!.cx).toBeLessThan(desk.startX);
    expect(phone.inked).toEqual({ x: phone.startX, width: phone.dot!.cx - phone.startX });
  });

  it('draws the dot alone on an un-inked track while it is too early to say which way it is moving', () => {
    // B3: 9,000 down to a target of 2,000, at 7,400 from one value.
    const t = layoutBenefitTrack({ input: { from: 9000, latest: 7400, to: 2000, met: false, run: false }, width: 300, drawing: 'phone' });
    expect(t.track).not.toBeNull();
    expect(t.dot!.cx).toBeGreaterThan(t.startX);
    expect(t.inked).toBeNull();
  });

  it('draws no track without a starting value or a target, so nothing misleading is drawn', () => {
    const t = layoutBenefitTrack({ input: { from: null, latest: 7400, to: 2000, met: false }, width: 300, drawing: 'phone' });
    expect([t.track, t.dot, t.inked]).toEqual([null, null, null]);
  });

  it('keeps a label inside the drawing', () => {
    expect([labelAt(5, 40, 300), labelAt(150, 40, 300), labelAt(295, 40, 300)]).toEqual([0, 130, 260]);
  });
});

describe('a benefit’s values over time', () => {
  const B1 = {
    starting: { id: 's', on: '2026-09-30', value: 4200 },
    values: [
      { id: 'n', on: '2026-11-30', value: 3900 },
      { id: 'd', on: '2026-12-31', value: 3100 },
      { id: 'j', on: '2027-01-31', value: 2600 },
      { id: 'f', on: '2027-02-28', value: 2350 },
    ],
    target: 1500,
    targetDate: '2027-04-30',
    startedOn: '2026-11-03',
    today: '2027-03-10',
  };

  it('runs from the starting value’s period to the later of the target date and today, upward staying upward', () => {
    const l = layoutBenefitValues({ input: B1, width: 800, drawing: 'desktop' });
    expect(l.height).toBe(160);
    expect(l.starting!.cx).toBeLessThan(l.points[0]!.cx);
    expect(l.points.map((p) => p.cy)).toEqual([...l.points.map((p) => p.cy)].sort((a, b) => a - b));
    expect(l.target!.y).toBeGreaterThan(l.points.at(-1)!.cy);
    expect(l.target!.x2).toBe(l.plot.right);
    expect(l.today.x).toBeLessThan(l.target!.x2);
    expect(l.points.at(-1)!.latest).toBe(true);
    expect(l.line).toMatch(/^M/);
    expect(l.ticks.length).toBeGreaterThan(3);
  });

  it('joins the values only from three: B3’s one value is a dot with no line', () => {
    const l = layoutBenefitValues({ input: { starting: { id: 's', on: '2027-01-31', value: 9000 }, values: [{ id: 'f', on: '2027-02-28', value: 7400 }], target: 2000, targetDate: '2027-06-30', startedOn: '2027-02-01', today: '2027-03-10' }, width: 360, drawing: 'phone' });
    expect([l.points.length, l.line, l.height]).toEqual([1, null, 120]);
    expect(l.target!.x2).toBe(l.plot.right);
  });

  it('names its months with their year at each January and at both ends, as the axis runs past a year', () => {
    const named = (day: number, withYear: boolean) => (withYear ? 56 : 24);
    const l = layoutBenefitValues({ input: B1, width: 1000, drawing: 'desktop', monthWidth: named });
    const month = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 7);
    const withYear = l.ticks.filter((t) => t.year).map((t) => month(t.day));
    expect(withYear).toContain('2027-01');
    expect(withYear[0]).toBe(month(l.ticks.find((t) => t.label)!.day));
    expect(withYear.at(-1)).toBe(month(l.ticks.filter((t) => t.label).at(-1)!.day));
    expect(l.ticks.filter((t) => t.label && !t.year).length).toBeGreaterThan(0);
    // Every name sits inside the drawing, beside its gridline on the side time runs toward.
    for (const t of l.ticks.filter((x) => x.label)) expect(t.label!.x).toBeGreaterThan(t.x);
    const rtl = layoutBenefitValues({ input: B1, width: 1000, drawing: 'desktop', dir: 'rtl', monthWidth: named });
    for (const t of rtl.ticks.filter((x) => x.label)) expect(t.label!.x + t.label!.width).toBeLessThan(t.x);
  });

  it('runs right to left in Arabic', () => {
    const ltr = layoutBenefitValues({ input: B1, width: 600, drawing: 'tablet' });
    const rtl = layoutBenefitValues({ input: B1, width: 600, drawing: 'tablet', dir: 'rtl' });
    rtl.points.forEach((p, i) => expect(p.cx).toBeCloseTo(600 - ltr.points[i]!.cx, 1));
    expect(rtl.points.map((p) => p.cy)).toEqual(ltr.points.map((p) => p.cy));
    expect(rtl.target!.x1).toBe(VALUE_DOT);
  });
});

describe('a label among the marks', () => {
  const within = { top: 20, bottom: 120, width: 200 };
  const dot = { x: 96, y: 56, width: 8, height: 8 };
  const above = { x: 70, y: 36, width: 60, height: 16 };
  const below = { x: 70, y: 68, width: 60, height: 16 };
  const beside = { x: 108, y: 52, width: 60, height: 16 };

  it('takes the first place that covers no mark or label, and stays inside', () => {
    expect(placeLabel([above, below], [dot], within)).toEqual({ ...above, at: 0 });
    expect(placeLabel([above, below], [dot, { x: 60, y: 30, width: 80, height: 16 }], within)).toEqual({ ...below, at: 1 });
    expect(placeLabel([{ ...above, y: 10 }, beside], [dot], within)).toEqual({ ...beside, at: 1 });
  });

  it('takes the place that covers least when each covers something, and holds a label with no place inside', () => {
    const wide = { x: 0, y: 40, width: 200, height: 40 };
    expect(placeLabel([above, { ...beside, y: 40 }], [wide, { x: 60, y: 30, width: 80, height: 16 }], within)).toEqual({ ...beside, y: 40, at: 1 });
    expect(placeLabel([{ x: 180, y: 0, width: 60, height: 16 }], [], within)).toEqual({ x: 140, y: 20, width: 60, height: 16, at: 0 });
  });
});
