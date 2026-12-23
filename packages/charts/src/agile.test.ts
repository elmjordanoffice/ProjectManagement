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

  it('names the days by their date’s number on a tablet, with the month on the first day and today, and every day in full on a desktop', () => {
    const tablet = layoutBurndown({ ...SPRINT4, width: 628, drawing: 'tablet' });
    expect(tablet.ticks.filter((t) => t.full).map((t) => t.day)).toEqual(['2027-02-28', '2027-03-10']);
    expect(tablet.ticks).toHaveLength(10);
    expect(layoutBurndown({ ...SPRINT4, width: 1016, drawing: 'desktop' }).ticks.every((t) => t.full)).toBe(true);
  });

  it('keeps the phone’s last day where it would touch today’s, a row lower, 8 apart, and every day’s words apart', () => {
    const widths = { day: (_: string, full: boolean) => (full ? 38 : 14), today: 32, added: () => 84, value: () => 16 };
    for (const dir of ['ltr', 'rtl'] as const) {
      const l = layoutBurndown({ ...SPRINT4, width: 318, drawing: 'phone', dir, labelWidths: widths });
      expect(l.ticks.map((t) => t.day)).toEqual(['2027-02-28', '2027-03-10', '2027-03-11']);
      const [, today, last] = l.ticks;
      expect(last!.label.y - today!.label.y).toBe(16 + 8);
      expect(l.height).toBe(last!.label.y + 16);
    }
  });

  it('writes “Today” over today’s line, its line running down from under it, and the additions beside it', () => {
    const l = layoutBurndown({ ...SPRINT4, width: 628, drawing: 'tablet', labelWidths: { today: 32, added: () => 84 } });
    expect(l.today).toMatchObject({ y1: 16, label: { x: l.today!.x, y: 0, anchor: 'middle' } });
    expect(l.steps[0]!.label).toMatchObject({ y: 0 });
    // Values sit over their points, under the words over the plot.
    expect(l.values.map((v) => v.at)).toEqual(['start', 'now']);
    for (const v of l.values) expect(v.label.y).toBeCloseTo(v.y - 4 - 16, 2);
  });

  it('writes a closed sprint’s value at its close, and no today', () => {
    const closed = { ...SPRINT4, left: [...SPRINT4.left, { day: '2027-03-10', left: 9 }, { day: '2027-03-11', left: 3 }], now: null, today: null };
    const l = layoutBurndown({ ...closed, width: 628, drawing: 'tablet' });
    expect(l.today).toBeNull();
    expect(l.end).toMatchObject({ value: 3, x: l.dayX[10] });
    expect(l.values.map((v) => [v.at, v.value])).toEqual([
      ['start', 19],
      ['end', 3],
    ]);
    expect(l.values[0]!.label.y).toBeGreaterThanOrEqual(0);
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

  it('names the first sprint’s bars over them on a tablet, “Planned 16” over “Done 13”, 8 apart, and under them on a phone', () => {
    const widths = { value: (x: number, bar: 'planned' | 'done', named: boolean) => (named ? (bar === 'planned' ? 62 : 48) : 14), average: 170, key: 86 };
    const tablet = layoutVelocity({ ...v, width: 628, drawing: 'tablet', labelWidths: widths });
    expect(tablet.values.filter((x) => x.named).map((x) => [x.bar, x.value])).toEqual([
      ['planned', 16],
      ['done', 13],
    ]);
    const [planned, done] = tablet.values;
    expect(done!.label.y - planned!.label.y).toBeGreaterThanOrEqual(16 + 8);
    // "Done 13" is wider than its bar and reaches over the taller planned bar, so it sits over that bar's top too.
    expect(done!.label.y + 16).toBeLessThanOrEqual(tablet.groups[0]!.planned!.y - 4);
    expect(tablet.key).toBeNull();
    for (const dir of ['ltr', 'rtl'] as const) {
      const phone = layoutVelocity({ ...v, width: 318, drawing: 'phone', dir, labelWidths: widths });
      expect(phone.values.some((x) => x.named)).toBe(false);
      expect(phone.key).toMatchObject({ x: phone.groups[0]!.x, anchor: 'middle' });
      expect(phone.key!.y).toBe(phone.names[0]!.label.y + 16 + 8);
      expect(phone.height).toBe(phone.key!.y + 16);
      // Nothing is drawn above the top: the highest words start at nought.
      expect(Math.min(...phone.values.map((x) => x.label.y), phone.average!.label.y)).toBe(0);
    }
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

  const axis = ['2027-01-28', '2027-02-11', '2027-02-25', '2027-03-11', '2027-03-25', '2027-04-08', '2027-04-22', '2027-05-06', '2027-05-20', '2027-06-03'].map((endsOn, i) => ({ number: i + 1, endsOn }));
  const widths = { due: 140, today: 32, scope: 60, done: 16, sprint: (n: number) => (n < 10 ? 46 : 52) };

  it('marks each sprint’s end on the axis, naming the first, today’s and the likely sprint on a phone, and every sprint wider', () => {
    const phone = layoutBurnup({ ...r1, sprints: axis, width: 318, drawing: 'phone', labelWidths: widths });
    expect(phone.sprints.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(phone.sprints.filter((s) => s.label).map((s) => s.number)).toEqual([1, 4, 7]);
    expect(layoutBurnup({ ...r1, sprints: axis, width: 1016, drawing: 'desktop', labelWidths: widths }).sprints.every((s) => s.label)).toBe(true);
    // The planned date's words go a row under the sprints' names, 8 apart.
    expect(phone.planned!.label.y - phone.sprints[0]!.label!.y).toBe(16 + 8);
  });

  it('writes “Today” over today’s line, the scope at the scope line’s end and what is done at today', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const l = layoutBurnup({ ...r1, sprints: axis, width: 1016, drawing: 'desktop', dir, labelWidths: widths });
      expect(l.today).toMatchObject({ x: l.points[4]!.x, label: { x: l.points[4]!.x, y: 0, anchor: 'middle' } });
      expect(l.scopeLabel!.y).toBe(l.points[4]!.scopeY - 4 - 16);
      // The scope's words end by the likely dot, at the scope line's end, and run back along it.
      expect(Math.abs(l.scopeLabel!.x - l.likely!.x)).toBeLessThan(8);
      expect(l.scopeLabel!.anchor).toBe(dir === 'ltr' ? 'end' : 'start');
      expect(l.doneLabel!.y).toBe(l.points[4]!.doneY - 4 - 16);
      // The rows over the plot stand 8 apart: the due date's words, then the scope's.
      expect(l.scopeLabel!.y - (l.due!.label.y + 16)).toBeGreaterThanOrEqual(8);
    }
  });

  it('keeps the likely date’s words clear of the due date’s and the scope’s on a phone in Arabic, where the forecast climbs steeply', () => {
    const r2 = { ...r1, points: r1.points.map((p) => ({ ...p, scope: 60, done: 0 })), likely: '2027-06-03', planned: '2027-06-03', due: '2027-07-01', sprints: axis };
    const l = layoutBurnup({ ...r2, width: 318, drawing: 'phone', dir: 'rtl', line: 19, likelyLabel: { width: 100, height: 19 }, labelWidths: { ...widths, due: 150 } });
    const box = (at: { x: number; y: number; anchor: string }, w: number) => (at.anchor === 'start' ? [at.x, at.x + w] : at.anchor === 'end' ? [at.x - w, at.x] : [at.x - w / 2, at.x + w / 2]);
    const apart = (a: { x: number; y: number; anchor: string }, wa: number, b: { x: number; y: number; anchor: string }, wb: number) => {
      const [a1, a2] = box(a, wa);
      const [b1, b2] = box(b, wb);
      return a2! <= b1! || b2! <= a1! || a.y + 19 + 8 <= b.y || b.y + 19 + 8 <= a.y;
    };
    expect(apart(l.likely!.label, 100, l.due!.label, 150)).toBe(true);
    expect(apart(l.likely!.label, 100, l.scopeLabel!, 60)).toBe(true);
    expect(apart(l.likely!.label, 100, l.today!.label!, 32)).toBe(true);
    expect(l.sprints.filter((s) => s.label).map((s) => s.number)).toEqual([1, 4, 10]);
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
    const burnup = burnupSvg({
      points: [{ day: '2027-03-10', scope: 96, done: 60, today: true }],
      likely: '2027-07-15',
      planned: '2027-04-08',
      due: '2027-04-29',
      sprints: [{ number: 4, endsOn: '2027-03-11' }],
      width: 600,
      words: { likely: 'Likely 15 Jul', planned: 'Planned 8 Apr', due: '29 Apr 2027 · Clause 3.2', late: 'Likely after its due date', today: 'Today', scope: '96 points', done: '60', sprints: [{ number: 4, name: 'Sprint 4' }] },
      title: 'Release 1',
      dir: 'rtl',
    });
    for (const words of ['Likely after its due date', '>Today<', '>96 points<', '>60<', '>Sprint 4<']) expect(burnup.svg).toContain(words);
    // Done per sprint draws what was planned as an outline, and what was done filled.
    const velocity = velocitySvg({ sprints: [{ number: 1, planned: 16, done: 13 }], average: null, width: 600, words: { average: null, value: (n, bar, named) => (named ? `${bar === 'planned' ? 'Planned' : 'Done'} ${n}` : String(n)), sprint: (n) => `Sprint ${n}` }, title: 't', dir: 'ltr' }).svg;
    expect(velocity).toMatch(/<rect [^>]*fill="none" stroke="[^"]+" stroke-width="1.5"\/>/);
    expect(velocity).toContain('>Planned 16<');
    expect(velocity).toContain('>Done 13<');
    expect(burnup.svg.match(/<path [^>]*>/g)!.every((p) => p.includes('fill="none"'))).toBe(true);
  });
});
