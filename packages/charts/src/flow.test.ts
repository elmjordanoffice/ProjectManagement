import { describe, expect, it } from 'vitest';
import { flowRoles, layoutFlowOverTime, layoutItemAge } from './flow';
import { flowDaysShown, flowOverTimeSvg, itemAgeSvg } from './svgFlow';

const COLUMNS = [
  { id: 'todo', category: 'not_started' as const },
  { id: 'doing', category: 'in_progress' as const },
  { id: 'review', category: 'in_progress' as const },
  { id: 'done', category: 'done' as const },
];
const DAYS = [
  { day: '2027-03-07', counts: [4, 0, 0, 0] },
  { day: '2027-03-08', counts: [3, 1, 0, 0] },
  { day: '2027-03-09', counts: [2, 1, 1, 0] },
  { day: '2027-03-10', counts: [1, 2, 0, 1] },
];

describe('flow over time (section 14.2, decision E60)', () => {
  it('gives each column one tone on every bar: the column the title names in ink, the others in ink-muted, done in ink when it names none', () => {
    expect([...flowRoles(COLUMNS, 'doing')]).toEqual([
      ['todo', 'inkMuted'],
      ['doing', 'ink'],
      ['review', 'inkMuted'],
      ['done', 'inkMuted'],
    ]);
    expect([...flowRoles(COLUMNS)]).toEqual([
      ['todo', 'inkMuted'],
      ['doing', 'inkMuted'],
      ['review', 'inkMuted'],
      ['done', 'ink'],
    ]);
    const l = layoutFlowOverTime({ columns: COLUMNS, days: DAYS, emphasis: 'doing', width: 390, drawing: 'phone', labelWidth: 80 });
    for (const bar of l.bars) for (const p of bar.parts) expect(p.role).toBe(p.columnId === 'doing' ? 'ink' : 'inkMuted');
  });

  it('names the first working day of each week and the first day of flow under the axis, and marks today', () => {
    // Sunday to Thursday weeks: 7 March is the first day of flow, 14 March starts a week, 17 March is today.
    const days = ['2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-14', '2027-03-15', '2027-03-16', '2027-03-17'].map((day) => ({ day, counts: [1, 1, 0, 0] }));
    const l = layoutFlowOverTime({ columns: COLUMNS, days, since: '2027-03-07', today: '2027-03-17', width: 1000, drawing: 'desktop', labelWidth: 80 });
    expect(l.ticks.map((t) => [t.day, t.today])).toEqual([
      ['2027-03-07', false],
      ['2027-03-14', false],
      ['2027-03-17', true],
    ]);
    expect(l.today!.x).toBe(l.ticks.at(-1)!.x);
    expect(l.today!.x).toBeCloseTo(l.bars.at(-1)!.x + l.barWidth / 2, 1);
    // Without the first day of flow, the axis starts mid-week unnamed, so its ticks fall a week apart.
    const later = layoutFlowOverTime({ columns: COLUMNS, days: days.slice(2), today: '2027-03-17', width: 1000, drawing: 'desktop', labelWidth: 80 });
    expect(later.ticks.map((t) => t.day)).toEqual(['2027-03-14', '2027-03-17']);
    expect(layoutFlowOverTime({ columns: COLUMNS, days, width: 1000, drawing: 'desktop' }).today).toBeNull();
  });

  it('stacks one bar per working day from done at the base upward, with 2 px between parts and nothing for an empty column', () => {
    const l = layoutFlowOverTime({ columns: COLUMNS, days: DAYS, width: 390, drawing: 'phone', labelWidth: 80 });
    expect(l.barWidth).toBe(8);
    const last = l.bars.at(-1)!;
    expect(last.parts.map((p) => [p.columnId, p.count, p.role])).toEqual([
      ['done', 1, 'ink'],
      ['doing', 2, 'inkMuted'],
      ['todo', 1, 'inkMuted'],
    ]);
    // Each part sits 2 above the one below it.
    expect(last.parts[0]!.y - (last.parts[1]!.y + last.parts[1]!.height)).toBeCloseTo(2, 5);
    // The last bar names each of its parts, and no two labels overlap.
    expect(l.labels.map((x) => [x.columnId, x.count])).toEqual([
      ['done', 1],
      ['doing', 2],
      ['todo', 1],
    ]);
    const ys = l.labels.map((x) => x.y);
    for (let i = 1; i < ys.length; i++) expect(ys[i - 1]! - ys[i]!).toBeGreaterThanOrEqual(16 - 1e-9);
  });

  it('runs right to left in Arabic, the same marks mirrored, upward staying upward', () => {
    const ltr = layoutFlowOverTime({ columns: COLUMNS, days: DAYS, width: 820, drawing: 'tablet', labelWidth: 80 });
    const rtl = layoutFlowOverTime({ columns: COLUMNS, days: DAYS, width: 820, drawing: 'tablet', labelWidth: 80, dir: 'rtl' });
    expect(rtl.bars.map((b) => Math.round(820 - b.x - rtl.barWidth))).toEqual(ltr.bars.map((b) => Math.round(b.x)));
    expect(rtl.bars.map((b) => b.parts.map((p) => p.y))).toEqual(ltr.bars.map((b) => b.parts.map((p) => p.y)));
    expect(rtl.labels[0]!.anchor).toBe('end');
  });

  it('shows two weeks on a phone, four on a tablet and eight on a desktop, from the first day of flow at the earliest, the same marks in the app and an export', () => {
    const days = Array.from({ length: 40 }, (_, i) => ({ day: new Date(Date.UTC(2027, 0, 17 + Math.floor(i / 5) * 7 + (i % 5))).toISOString().slice(0, 10), counts: [1, 1, 1, i] }));
    const today = days.at(-1)!.day;
    expect([390, 820, 1440].map((w) => flowDaysShown(days, today, w).length)).toEqual([10, 20, 40]);
    expect(flowDaysShown(days, today, 1440, days[30]!.day).length).toBe(10);
    const words = { column: (id: string, n: number) => `${id} ${n}`, day: (d: string) => d.slice(8), today: 'Today' };
    const a = flowOverTimeSvg({ columns: COLUMNS, days, today, width: 390, words, title: 'Flow', dir: 'ltr' });
    const b = flowOverTimeSvg({ columns: COLUMNS, days, today, width: 390, words, title: 'Flow', dir: 'ltr' });
    expect(a.svg).toBe(b.svg);
    expect(a.svg).not.toMatch(/<path/);
    expect(a.svg).toContain('done 39');
    // Today: the blue today line and its word under the last bar.
    expect(a.svg).toContain('>Today</text>');
    expect(a.svg.match(/stroke="#0066CC"/g)).toHaveLength(1);
  });
});

describe('item age (section 14.3)', () => {
  it('draws one bar per item, oldest first, the part past the 85 of 100 line in amber', () => {
    const l = layoutItemAge({ items: [{ id: 'a', days: 12, olderThanMost: true }, { id: 'b', days: 4, olderThanMost: false }], line: 8, width: 400, drawing: 'desktop', valueWidth: 100 });
    expect(l.rows.map((r) => r.id)).toEqual(['a', 'b']);
    // The bars take the width less the room the widest label needs at their end: 400 − 104 = 296 for 12 working days.
    const { ink, amber } = l.rows[0]!;
    expect([ink.x, ink.width, amber!.x, amber!.width]).toEqual([0, 197.33, 197.33, 98.67]);
    expect(l.rows[1]!.amber).toBeNull();
    expect(l.line!.x).toBe(197.33);
    const rtl = layoutItemAge({ items: [{ id: 'a', days: 12, olderThanMost: true }], line: 8, width: 400, drawing: 'desktop', valueWidth: 100, dir: 'rtl' });
    expect([rtl.rows[0]!.ink.x, rtl.rows[0]!.amber!.x, rtl.line!.x]).toEqual([202.67, 104, 202.67]);
    expect(rtl.rows[0]!.label.anchor).toBe('end');
    // The line's label sits at the line, and the words it passes behind sit on a halo of the card's colour.
    const svg = itemAgeSvg({ items: [{ id: 'a', days: 12, olderThanMost: true }], line: 8, width: 400, words: { name: () => 'Check insurance cover', value: () => '12 working days · In progress', older: 'Older than most', line: '85 of 100: 8 working days or less' }, title: 'Age', dir: 'ltr' });
    expect(svg.svg).toMatch(/<line [^>]*\/><text [^>]*paint-order="stroke"[^>]*>Check insurance cover</);
    // It runs from the line in the reading direction, where it fits.
    expect(svg.svg).toMatch(/<text x="92" y="11" [^>]*text-anchor="start"[^>]*>85 of 100: 8 working days or less</);
    // Near the far end, it runs back from the line.
    const far = layoutItemAge({ items: [{ id: 'a', days: 12, olderThanMost: true }], line: 11, width: 400, drawing: 'desktop', valueWidth: 100, lineLabelWidth: 180 });
    expect(far.line!.anchor).toBe('end');
    expect(layoutItemAge({ items: [{ id: 'a', days: 12, olderThanMost: true }], line: 2, width: 400, drawing: 'desktop', valueWidth: 100, lineLabelWidth: 180, dir: 'rtl' }).line!.anchor).toBe('end');
  });

  it('draws no line before ten items have finished', () => {
    const l = layoutItemAge({ items: [{ id: 'a', days: 3, olderThanMost: false }], line: null, width: 390, drawing: 'phone' });
    expect([l.line, l.thickness]).toEqual([null, 12]);
    const svg = itemAgeSvg({ items: [{ id: 'a', days: 3, olderThanMost: false }], line: null, width: 390, words: { name: () => 'Load the clinic list', value: () => '3 working days · In progress', older: 'Older than most', line: null }, title: 'Age', dir: 'ltr' });
    expect(svg.svg).toContain('Load the clinic list');
    expect(svg.svg).not.toContain('Older than most');
  });
});
