import { describe, expect, it } from 'vitest';
import { layoutBurndown, layoutBurnup, layoutVelocity } from './agile';
import { burndownSvg, burnupSvg, velocitySvg } from './svgAgile';

/** Sprint 4 of Wadi Ghaim refill app on 10 March 2027 (docs/delivery-and-agile.md section 12.1). */
const SPRINT4 = {
  days: ['2027-02-28', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11'],
  start: 19,
  left: [19, 19, 14, 16, 13, 13, 9, 9].map((left, i) => ({ day: ['2027-02-28', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-07', '2027-03-08', '2027-03-09'][i]!, left })),
  now: 9,
  today: '2027-03-10',
  added: [{ day: '2027-03-03', amount: 2 }],
  late: false,
};

describe('the burndown', () => {
  it('runs over the working days from the start, steps up on the day of an addition, and marks today in its slot', () => {
    const l = layoutBurndown({ ...SPRINT4, width: 600, drawing: 'tablet' });
    expect(l.max).toBe(21);
    expect(l.dayX).toHaveLength(11);
    expect(l.points.map((p) => p.value)).toEqual([19, 19, 14, 16, 13, 13, 9, 9]);
    expect(l.steps).toEqual([expect.objectContaining({ day: '2027-03-03', amount: 2, x: l.dayX[3], y1: l.points[2]!.y })]);
    expect(l.steps[0]!.y2).toBeLessThan(l.steps[0]!.y1);
    expect(l.today!.x).toBeCloseTo((l.dayX[8]! + l.dayX[9]!) / 2, 1);
    expect(l.now).toMatchObject({ value: 9, x: l.today!.x });
    expect([l.ideal.x1, l.ideal.y1, l.ideal.x2]).toEqual([l.start.x, l.start.y, l.dayX[10]]);
    expect(l.ideal.y2).toBe(l.plot.y + l.plot.height);
    expect(l.latePath).toBeNull();
    expect(l.ticks).toHaveLength(10);
  });

  it('names the first day, today and the last on a phone, and runs right to left in Arabic', () => {
    expect(layoutBurndown({ ...SPRINT4, width: 360, drawing: 'phone' }).ticks.map((t) => t.day)).toEqual(['2027-02-28', '2027-03-10', '2027-03-11']);
    const ltr = layoutBurndown({ ...SPRINT4, width: 600, drawing: 'tablet' });
    const rtl = layoutBurndown({ ...SPRINT4, width: 600, drawing: 'tablet', dir: 'rtl' });
    expect(rtl.start.x).toBeCloseTo(600 - ltr.start.x, 1);
    expect(rtl.today!.x).toBeCloseTo(600 - ltr.today!.x, 1);
    expect(rtl.start.y).toBe(ltr.start.y);
  });

  it('draws the line past the last day apart, for red, when the sprint is late', () => {
    const late = layoutBurndown({ ...SPRINT4, left: [...SPRINT4.left, { day: '2027-03-10', left: 9 }, { day: '2027-03-11', left: 9 }], after: ['2027-03-14'], today: '2027-03-14', late: true, width: 600, drawing: 'tablet' });
    expect(late.latePath).not.toBeNull();
    expect(late.dayX).toHaveLength(12);
    expect(late.lastDay.x).toBe(late.dayX[10]);
  });
});

describe('done per sprint', () => {
  const v = { sprints: [{ number: 1, planned: 16, done: 13 }, { number: 2, planned: 18, done: 18 }, { number: 3, planned: 20, done: 17 }], average: 16 };

  it('draws two bars per sprint, planned muted beside done, and the average as a reference line', () => {
    const l = layoutVelocity({ ...v, width: 600, drawing: 'tablet' });
    expect(l.thickness).toBe(16);
    expect(l.groups.map((g) => [g.number, g.planned!.value, g.done.value])).toEqual([
      [1, 16, 13],
      [2, 18, 18],
      [3, 20, 17],
    ]);
    expect(l.groups[0]!.planned!.x).toBeLessThan(l.groups[0]!.done.x);
    expect(l.groups[2]!.planned!.height).toBeGreaterThan(l.groups[2]!.done.height);
    expect(l.average!.value).toBe(16);
    expect(l.average!.y).toBeGreaterThan(l.groups[1]!.done.y);
    const rtl = layoutVelocity({ ...v, width: 600, drawing: 'tablet', dir: 'rtl' });
    expect(rtl.groups[0]!.x).toBeGreaterThan(rtl.groups[2]!.x);
  });

  it('draws the last three on a phone, 12 thick, and the last six wider', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ number: i + 1, planned: 10, done: 9 }));
    expect(layoutVelocity({ sprints: eight, average: 9, width: 360, drawing: 'phone' })).toMatchObject({ thickness: 12, groups: [{ number: 6 }, { number: 7 }, { number: 8 }] });
    expect(layoutVelocity({ sprints: eight, average: 9, width: 960, drawing: 'desktop' }).groups.map((g) => g.number)).toEqual([3, 4, 5, 6, 7, 8]);
  });
});

describe('the release’s progress', () => {
  const r1 = {
    points: [
      { day: '2027-01-17', scope: 96, done: 0, today: false },
      { day: '2027-01-28', scope: 96, done: 13, today: false },
      { day: '2027-02-11', scope: 96, done: 31, today: false },
      { day: '2027-02-25', scope: 96, done: 48, today: false },
      { day: '2027-03-10', scope: 96, done: 60, today: true },
    ],
    likely: '2027-04-22',
    planned: '2027-04-08',
    due: '2027-04-29',
  };

  it('draws the scope as a step line, the done line to today, and the forecast dashed to the scope at the likely date', () => {
    const l = layoutBurnup({ ...r1, width: 600, drawing: 'tablet' });
    expect(l.today!.x).toBe(l.points[4]!.x);
    expect(l.likely).toMatchObject({ red: false, y: l.points[4]!.scopeY });
    expect(l.planned!.x).toBeLessThan(l.likely!.x);
    expect(l.due!.x).toBeGreaterThan(l.likely!.x);
    expect(l.forecast).toMatchObject({ latePath: null });
    expect(l.forecast!.path.startsWith(`M ${l.points[4]!.x} ${l.points[4]!.doneY}`)).toBe(true);
  });

  it('turns the dot and the forecast past the due date red when the likely date is after it', () => {
    const late = layoutBurnup({ ...r1, likely: '2027-07-15', width: 600, drawing: 'tablet' });
    expect(late.likely!.red).toBe(true);
    expect(late.forecast!.path).not.toBe('');
    expect(late.forecast!.latePath).not.toBeNull();
    expect(layoutBurnup({ ...r1, likely: null, width: 600, drawing: 'tablet' }).forecast).toBeNull();
  });

  it('keeps the likely date’s words off the dashed forecast on a phone, in either direction', () => {
    const label = { width: 80, height: 16 };
    for (const dir of ['ltr', 'rtl'] as const) {
      const l = layoutBurnup({ ...r1, width: 310, drawing: 'phone', dir, likelyLabel: label });
      const today = l.points[4]!;
      const dot = l.likely!;
      // The words run back from the dot towards today, over the forecast's span: wherever they reach, the forecast passes above their top.
      const run = Math.abs(dot.x - today.x);
      const reach = Math.min(label.width, run);
      const forecastAtReach = dot.y + ((today.doneY - dot.y) * reach) / run;
      expect(dot.label.y, dir).toBeGreaterThan(forecastAtReach);
      expect(dot.label.y + label.height, dir).toBeLessThanOrEqual(l.plot.y + l.plot.height);
    }
    // Without a measured width the words hang just under the dot, as before.
    const plain = layoutBurnup({ ...r1, width: 310, drawing: 'phone' });
    expect(plain.likely!.label.y).toBe(plain.likely!.y + 8);
  });
});

describe('the exported charts', () => {
  it('give the same markup for the same input, with no filled area', () => {
    const words = { added: (n: number, d: string) => `+${n} added ${d.slice(8)} Mar`, value: (v: number) => String(v), today: 'Today', late: 'Late', day: (d: string) => d.slice(8) };
    const a = burndownSvg({ ...SPRINT4, width: 600, words, title: '9 points left with 2 working days to go.', dir: 'ltr' });
    const b = burndownSvg({ ...SPRINT4, width: 600, words, title: '9 points left with 2 working days to go.', dir: 'ltr' });
    expect(a).toEqual(b);
    expect(a.svg).toContain('<title>9 points left with 2 working days to go.</title>');
    expect(a.svg).toContain('+2 added 03 Mar');
    expect(a.svg).toContain('stroke-dasharray="4 3"');
    for (const svg of [a.svg, velocitySvg({ sprints: [{ number: 1, planned: 16, done: 13 }], average: null, width: 600, words: { average: null, value: String, sprint: (n) => `Sprint ${n}` }, title: 't', dir: 'ltr' }).svg]) {
      expect(svg.match(/<path [^>]*>/g)?.every((p) => p.includes('fill="none"')) ?? true).toBe(true);
    }
    const burnup = burnupSvg({ points: [{ day: '2027-03-10', scope: 96, done: 60, today: true }], likely: '2027-07-15', planned: '2027-04-08', due: '2027-04-29', width: 600, words: { likely: 'Likely 15 Jul', planned: 'Planned 8 Apr', due: '29 Apr 2027 · Clause 3.2', late: 'Likely after its due date', today: 'Today' }, title: 'Release 1', dir: 'rtl' });
    expect(burnup.svg).toContain('Likely after its due date');
    expect(burnup.svg.match(/<path [^>]*>/g)!.every((p) => p.includes('fill="none"'))).toBe(true);
  });
});
