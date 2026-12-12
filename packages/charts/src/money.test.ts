import { describe, expect, it } from 'vitest';
import { layoutBudgetChart, layoutLineBars } from './budget';
import { layoutDateLine } from './dateLine';
import { CHANGE_PART_ROLE, layoutPartsBar } from './partsBar';
import { drawingFor, type Dir } from './sizes';
import { dateLineSvg, lineBarsSvg, partsBarSvg } from './svgMoney';
import { budgetForecastSvg } from './svgReport';

/** The bars of budget against work done as the app and the exports lay them out, in the drawing their width gives. */
const budgetBars = (o: { plannedMinor: bigint; spentMinor: bigint; earnedMinor: bigint; width: number; dir?: Dir }) =>
  layoutBudgetChart({ ...o, drawing: drawingFor(o.width), line: 16, widths: { spent: 0, earned: 0, budget: 0, forecast: null, over: null } }).bars;

describe('budget against work done', () => {
  it('draws spent and work done on the budget scale, the demo SAR 406,500.00 and SAR 374,400.00 of SAR 3,600,000.00', () => {
    const l = budgetBars({ plannedMinor: 360_000_000n, spentMinor: 40_650_000n, earnedMinor: 37_440_000n, width: 360 });
    expect(l.thickness).toBe(12);
    expect(l.track).toEqual({ x: 0, width: 360 });
    expect(l.bars.map((b) => [b.kind, b.role, b.width, b.overWidth])).toEqual([
      ['spent', 'ink', 40.65, 0],
      ['earned', 'inkMuted', 37.44, 0],
    ]);
  });

  it('runs right to left in Arabic and shows spending beyond the budget as its own part', () => {
    const l = budgetBars({ plannedMinor: 100n, spentMinor: 150n, earnedMinor: 50n, width: 300, dir: 'rtl' });
    expect(l.track).toEqual({ x: 100, width: 200 });
    expect(l.bars[0]).toMatchObject({ x: 100, width: 200, overX: 0, overWidth: 100 });
    expect(l.bars[1]).toMatchObject({ x: 200, width: 100, overWidth: 0 });
  });

  it('places each line on one scale, with its budget mark, its work-done tick and only the part over its budget red', () => {
    const l = layoutLineBars({
      lines: [
        { id: 'a', plannedMinor: 200n, spentMinor: 100n, earnedMinor: 50n },
        { id: 'b', plannedMinor: 100n, spentMinor: 150n, earnedMinor: 100n },
      ],
      width: 200,
      thickness: 8,
    });
    expect(l.bars.map((b) => [b.spent.width, b.over.width, b.budgetX, b.earnedX])).toEqual([
      [100, 0, 200, 50],
      [100, 50, 100, 100],
    ]);
  });
});

describe('the date line', () => {
  it('puts open decisions as rings and decided ones filled, stacking dots too close to share a row, with today marked', () => {
    const l = layoutDateLine({
      marks: [
        { id: 'a', on: '2027-03-08', filled: false, late: true },
        { id: 'b', on: '2027-03-08', filled: true, late: false },
        { id: 'c', on: '2027-04-20', filled: false, late: false },
      ],
      today: '2027-03-10',
      width: 400,
    });
    expect(l.marks.map((m) => [m.id, m.row])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 0],
    ]);
    expect(l.rows).toBe(2);
    expect(l.marks[0]!.x).toBeLessThan(l.today.x);
    const rtl = layoutDateLine({ marks: [{ id: 'a', on: '2027-03-08', filled: false, late: true }], today: '2027-03-10', width: 400, dir: 'rtl' });
    expect(rtl.marks[0]!.x).toBeGreaterThan(rtl.today.x);
  });
});

describe('a bar in parts', () => {
  it('leaves out empty parts and keeps 2 px between the others, in the reading direction', () => {
    const l = layoutPartsBar({
      parts: [
        { key: 'in_scope', count: 1, role: 'ink' },
        { key: 'waiting', count: 1, role: 'inkMuted' },
        { key: 'drafted', count: 0, role: 'inkMuted' },
        { key: 'signed', count: 1, role: 'ink' },
      ],
      width: 302,
      thickness: 12,
    });
    expect(l.parts.map((p) => [p.key, p.x, p.width])).toEqual([
      ['in_scope', 0, 99.33],
      ['waiting', 101.33, 99.33],
      ['signed', 202.67, 99.33],
    ]);
    expect(layoutPartsBar({ parts: [{ key: 'a', count: 1, role: 'ink' }], width: 100, thickness: 12, dir: 'rtl' }).parts[0]).toMatchObject({ x: 0, width: 100 });
  });

  it('draws each change status in the role of what it did to the contract, so in scope and a signed change never share a fill', () => {
    expect(CHANGE_PART_ROLE).toEqual({ assessing: 'fill', in_scope: 'inkMuted', waiting: 'fill', drafted: 'fill', sent: 'fill', signed: 'ink', declined: 'inkMuted', withdrawn: 'inkMuted' });
    // After journey R6: 1 in scope, 1 waiting for the client, 1 change signed, each its own fill.
    expect(new Set([CHANGE_PART_ROLE.in_scope, CHANGE_PART_ROLE.waiting, CHANGE_PART_ROLE.signed]).size).toBe(3);
  });
});

describe('the SVG the exports embed', () => {
  it('names itself, escapes its words and uses the light colours', () => {
    const bars = budgetForecastSvg({
      plannedMinor: '100',
      spentMinor: '40',
      earnedMinor: '30',
      forecastMinor: null,
      width: 640,
      words: { spent: 'Spent <SAR 40>', earned: 'Work done', budget: 'Budget', forecast: null, over: null },
      title: 'SAR 40 spent',
      dir: 'ltr',
    }).svg;
    expect(bars).toContain('<title>SAR 40 spent</title>');
    expect(bars).toContain('Spent &lt;SAR 40&gt;');
    expect(bars).toContain('#1D1D1F');
    const lines = lineBarsSvg(layoutLineBars({ lines: [{ id: 'a', plannedMinor: 10n, spentMinor: 12n, earnedMinor: 5n }], width: 200, thickness: 12 }), [{ name: 'Design', value: '12 of 10', over: 'Over' }], 'Lines', 'rtl');
    expect(lines).toContain('direction="rtl"');
    expect(lines).toContain('12 of 10 · Over');
    expect(lines).toContain('#D92D3A');
    const line = dateLineSvg(layoutDateLine({ marks: [{ id: 'a', on: '2027-03-01', filled: false, late: true }], today: '2027-03-10', width: 300 }), { today: 'Today', late: 'Late', ticks: ['Mar'], title: 't' }, 'ltr');
    expect(line).toContain('>Late<');
    expect(partsBarSvg(layoutPartsBar({ parts: [{ key: 'x', count: 2, role: 'ink' }], width: 100, thickness: 12 }), { x: 'Signed 2' }, 'p', 'ltr')).toContain('>Signed 2<');
  });
});
