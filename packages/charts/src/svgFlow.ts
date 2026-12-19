/**
 * The charts of continuous flow as SVG documents (docs/delivery-and-agile.md sections 14.2 and 14.3):
 * flow over time and item age, each drawn from the same layout the app's component uses, with the
 * drawing its width calls for, in the light appearance, so an exported chart can be compared with the
 * app's. Bars and a reference line only: no filled area. The words come from the caller in the
 * export's language.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { FLOW_WEEKS, layoutFlowOverTime, layoutItemAge, type FlowOverTimeInput, type ItemAgeInput } from './flow';
import { estimateTextWidth, round } from './geometry';
import { drawingFor, STROKE, type Dir } from './sizes';
import { CAPTION, colour, doc, FOOTNOTE, LINE, text, type SvgVisual } from './svg';

export interface FlowOverTimeWords {
  /** "In review 4", beside each column's part of the last bar. */
  column: (columnId: string, count: number) => string;
  /** A day's name under the axis. */
  day: (day: string) => string;
  /** "Today", under today's bar in the blue of the today line. */
  today: string;
}

/**
 * The days a width shows: the last two weeks on a phone, four on a tablet, eight on a desktop, from the
 * first day of continuous flow at the earliest, so no stretch before it reads as a time with no work.
 */
export function flowDaysShown<T extends { day: string }>(days: readonly T[], today: string, width: number, since: string | null = null): T[] {
  const window = new Date(Date.parse(`${today}T00:00:00Z`) - (7 * FLOW_WEEKS[drawingFor(width)] - 1) * 86_400_000).toISOString().slice(0, 10);
  const from = since !== null && since > window ? since : window;
  return days.filter((d) => d.day >= from);
}

/** Flow over time: a stacked bar per working day, done at the base, the column the title names in ink, each column's name and count beside the last bar, today marked. */
export function flowOverTimeSvg(o: FlowOverTimeInput & { today: string; width: number; words: FlowOverTimeWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const days = flowDaysShown(o.days, o.today, o.width, o.since ?? null);
  const last = days.at(-1);
  const labelWidth = Math.max(0, ...(last ? o.columns.map((col, i) => estimateTextWidth(o.words.column(col.id, last.counts[i] ?? 0), CAPTION)) : []));
  const layout = layoutFlowOverTime({ columns: o.columns, days, emphasis: o.emphasis, since: o.since, today: o.today, width: o.width, drawing: drawingFor(o.width), dir: o.dir, labelWidth, labelHeight: LINE });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [`<line x1="${round(plot.x)}" y1="${floor}" x2="${round(o.dir === 'rtl' ? o.width - plot.x : plot.x + plot.width)}" y2="${floor}" stroke="${c.line}" stroke-width="${STROKE.baseline}"/>`];
  if (layout.today) parts.push(`<line x1="${layout.today.x}" y1="${layout.today.y1}" x2="${layout.today.x}" y2="${layout.today.y2}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
  for (const bar of layout.bars) {
    for (const p of bar.parts) parts.push(`<rect x="${bar.x}" y="${p.y}" width="${layout.barWidth}" height="${p.height}" fill="${colour(c, p.role)}"/>`);
  }
  for (const l of layout.labels) parts.push(text(l.x, l.y - CAPTION / 2 - 2, o.words.column(l.columnId, l.count), { anchor: l.anchor, fill: c.ink }));
  for (const t of layout.ticks) parts.push(text(t.x, floor + 4, t.today ? o.words.today : o.words.day(t.day), { anchor: 'middle', ...(t.today ? { fill: c.link } : {}) }));
  return doc(o.width, layout.height, parts.join(''), o.title);
}

export interface ItemAgeWords {
  /** The item's name, above its bar. */
  name: (id: string) => string;
  /** "6 working days · In progress", at the bar's end. */
  value: (id: string) => string;
  /** "Older than most", beside an amber part. */
  older: string;
  /** "85 of 100: 6 working days or less", at the reference line. */
  line: string | null;
}

/** Item age: a bar per item in progress, oldest first, its working days at its end, the reference line once ten items have finished. */
export function itemAgeSvg(o: ItemAgeInput & { width: number; words: ItemAgeWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const valueWidth = Math.max(0, ...o.items.map((i) => estimateTextWidth(`${o.words.value(i.id)}${i.olderThanMost ? ` · ${o.words.older}` : ''}`, CAPTION)));
  const layout = layoutItemAge({ ...o, drawing: drawingFor(o.width), valueWidth, nameHeight: LINE + 2, lineLabelHeight: LINE, lineLabelWidth: o.words.line ? estimateTextWidth(o.words.line, CAPTION) : 0 });
  // The reference line first, so the words it passes behind sit over it on a halo of the card's colour.
  const parts: string[] = layout.line ? [`<line x1="${layout.line.x}" y1="${layout.line.y1}" x2="${layout.line.x}" y2="${layout.line.y2}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`] : [];
  for (const r of layout.rows) {
    const item = o.items.find((i) => i.id === r.id)!;
    parts.push(text(o.dir === 'rtl' ? o.width : 0, r.nameY, o.words.name(r.id), { anchor: o.dir === 'rtl' ? 'end' : 'start', fill: c.ink, size: FOOTNOTE, halo: c.card }));
    parts.push(`<rect x="${r.ink.x}" y="${r.barY}" width="${r.ink.width}" height="${layout.thickness}" fill="${c.ink}"/>`);
    if (r.amber) parts.push(`<rect x="${r.amber.x}" y="${r.barY}" width="${r.amber.width}" height="${layout.thickness}" fill="${c.amber}"/>`);
    const value = `${o.words.value(r.id)}${item.olderThanMost ? ` · ${o.words.older}` : ''}`;
    parts.push(text(r.label.x, r.barY + (layout.thickness - CAPTION) / 2 - 1, value, { anchor: r.label.anchor, fill: item.olderThanMost ? c.ink : c.inkMuted, halo: c.card }));
  }
  if (layout.line && o.words.line) parts.push(text(layout.line.x, layout.line.labelY, o.words.line, { anchor: layout.line.anchor }));
  return doc(o.width, layout.height, parts.join(''), o.title);
}
