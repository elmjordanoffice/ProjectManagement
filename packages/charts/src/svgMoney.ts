/**
 * The budget, the decision log's date line and the change log's bar written as SVG for their exports
 * (docs/design-system.md section 14.6): the app draws the same layouts with react-native-svg, and
 * Word and PDF files embed this markup, so each looks the same in both. Exports use the light appearance. Labels are text in the page's fonts, laid out in
 * the reading direction; dates and amounts inside them stay left to right.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { round } from './geometry';
import type { BudgetBarsLayout, LineBarsLayout } from './budget';
import { DATE_DOT, type DateLineLayout } from './dateLine';
import type { PartsBarLayout } from './partsBar';
import { MARK, STROKE, type Dir, type Role } from './sizes';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESCAPES[c]!);

export function roleHex(role: Role, c: ColorRoles = light): string {
  return { ink: c.ink, inkMuted: c.inkMuted, fill: c.fill, line: c.line, link: c.link, red: c.red, amber: c.amber }[role];
}

const FONT = "font-family=\"'Plex Arabic', 'IBM Plex Sans Arabic', sans-serif\"";

/** A label at a point, anchored at its reading start or end. */
function label(text: string, x: number, y: number, dir: Dir, opts: { anchor?: 'start' | 'end' | 'middle'; size?: number; weight?: number; fill?: string } = {}): string {
  const anchor = opts.anchor ?? 'start';
  // SVG text-anchor is physical in a left-to-right box: the reading start is the right edge in Arabic.
  const physical = anchor === 'middle' ? 'middle' : (anchor === 'start') === (dir === 'ltr') ? 'start' : 'end';
  return `<text x="${round(x)}" y="${round(y)}" ${FONT} font-size="${opts.size ?? 11}" font-weight="${opts.weight ?? 500}" fill="${opts.fill ?? light.ink}" text-anchor="${physical}" direction="${dir}">${esc(text)}</text>`;
}

const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0) =>
  w > 0 ? `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${rx}" fill="${fill}"/>` : '';

const wrap = (width: number, height: number, title: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${round(width)}" height="${round(height)}" viewBox="0 0 ${round(width)} ${round(height)}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${body}</svg>`;

/** Budget against work done: two labelled bars on the budget's track. */
export function budgetBarsSvg(layout: BudgetBarsLayout, words: { spent: string; earned: string; budget: string; over: string | null; title: string }, dir: Dir): string {
  const row = layout.thickness + 30;
  const parts: string[] = [];
  layout.bars.forEach((bar, i) => {
    const top = 18 + i * row;
    parts.push(label(i === 0 ? words.spent : words.earned, dir === 'rtl' ? layout.width : 0, top - 5, dir, { weight: 500 }));
    parts.push(rect(layout.track.x, top, layout.track.width, layout.thickness, light.fill, layout.radius));
    parts.push(rect(bar.x, top, bar.width, layout.thickness, roleHex(bar.role), layout.radius));
    if (bar.overWidth > 0) parts.push(rect(bar.overX, top, bar.overWidth, layout.thickness, light.red));
  });
  const end = layout.track.x + (dir === 'rtl' ? 0 : layout.track.width);
  const bottom = 18 + 2 * row - 8;
  parts.push(`<line x1="${round(end)}" y1="14" x2="${round(end)}" y2="${round(bottom)}" stroke="${light.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  parts.push(label(words.budget, end, bottom + 14, dir, { anchor: 'end', size: 10, fill: light.inkMuted }));
  if (words.over) parts.push(label(words.over, dir === 'rtl' ? layout.width : 0, bottom + 14, dir, { size: 10, fill: light.red }));
  return wrap(layout.width, bottom + 20, words.title, parts.join(''));
}

/** The budget lines: one row per line with its name and "{spent} of {budget}" above its bar. */
export function lineBarsSvg(layout: LineBarsLayout, rows: { name: string; value: string; over: string | null }[], title: string, dir: Dir): string {
  const step = layout.thickness + 30;
  const parts: string[] = [];
  layout.bars.forEach((bar, i) => {
    const top = 18 + i * step;
    const words = rows[i]!;
    parts.push(label(words.name, dir === 'rtl' ? layout.width : 0, top - 5, dir, { weight: 500 }));
    parts.push(label(words.over ? `${words.value} · ${words.over}` : words.value, dir === 'rtl' ? 0 : layout.width, top - 5, dir, { anchor: 'end', size: 10, fill: words.over ? light.red : light.inkMuted }));
    parts.push(rect(bar.track.x, top, bar.track.width, layout.thickness, light.fill, layout.radius));
    parts.push(rect(bar.spent.x, top, bar.spent.width, layout.thickness, light.ink, layout.radius));
    if (bar.over.width > 0) parts.push(rect(bar.over.x, top, bar.over.width, layout.thickness, light.red));
    parts.push(`<line x1="${bar.budgetX}" y1="${top - 3}" x2="${bar.budgetX}" y2="${top + layout.thickness + 3}" stroke="${light.inkMuted}" stroke-width="${STROKE.reference}"/>`);
    parts.push(`<line x1="${bar.earnedX}" y1="${top - 2}" x2="${bar.earnedX}" y2="${top + layout.thickness + 2}" stroke="${light.inkMuted}" stroke-width="2"/>`);
  });
  return wrap(layout.width, 18 + layout.bars.length * step - 8, title, parts.join(''));
}

/** A date line: dots on their dates, today marked, month ticks and each dot's short label beneath it in the list. */
export function dateLineSvg(layout: DateLineLayout, words: { today: string; late: string; ticks: string[]; title: string }, dir: Dir): string {
  const rowGap = 18;
  const axisY = 26 + layout.rows * rowGap;
  const parts: string[] = [];
  layout.ticks.forEach((tick, i) => {
    parts.push(`<line x1="${tick.x}" y1="20" x2="${tick.x}" y2="${axisY}" stroke="${light.line}" stroke-width="${STROKE.grid}"/>`);
    parts.push(label(words.ticks[i] ?? '', tick.x, axisY + 14, dir, { anchor: 'middle', size: 10, fill: light.inkMuted }));
  });
  parts.push(`<line x1="0" y1="${axisY}" x2="${layout.width}" y2="${axisY}" stroke="${light.line}" stroke-width="${STROKE.baseline}"/>`);
  parts.push(`<line x1="${layout.today.x}" y1="14" x2="${layout.today.x}" y2="${axisY}" stroke="${light.link}" stroke-width="${STROKE.today}"/>`);
  parts.push(label(words.today, layout.today.x, 10, dir, { anchor: 'middle', size: 10, fill: light.link }));
  for (const m of layout.marks) {
    const cy = 26 + m.row * rowGap;
    const colour = m.late ? light.red : light.ink;
    parts.push(
      m.filled
        ? `<circle cx="${m.x}" cy="${cy}" r="${DATE_DOT / 2}" fill="${colour}"/>`
        : `<circle cx="${m.x}" cy="${cy}" r="${DATE_DOT / 2 - 0.75}" fill="none" stroke="${colour}" stroke-width="1.5"/>`,
    );
    if (m.late) parts.push(label(words.late, m.x + (dir === 'rtl' ? -8 : 8), cy + 4, dir, { size: 10, fill: light.red }));
  }
  return wrap(layout.width, axisY + 22, words.title, parts.join(''));
}

/** A bar in parts with each part's word and count above it. */
export function partsBarSvg<K extends string>(layout: PartsBarLayout<K>, words: Record<K, string>, title: string, dir: Dir): string {
  const top = 22;
  const parts: string[] = [];
  for (const p of layout.parts) {
    parts.push(rect(p.x, top, p.width, layout.thickness, roleHex(p.role)));
    // A part not settled yet is `fill`, edged in ink-muted so it shows as a part, as the app draws it.
    if (p.role === 'fill') parts.push(`<rect x="${p.x + 0.5}" y="${top + 0.5}" width="${Math.max(0, p.width - 1)}" height="${layout.thickness - 1}" fill="none" stroke="${light.inkMuted}" stroke-width="1"/>`);
    const startX = dir === 'rtl' ? p.x + p.width : p.x;
    parts.push(label(words[p.key], startX, top - 6, dir, { size: 10 }));
  }
  return wrap(layout.width, top + layout.thickness + MARK.labelGap, title, parts.join(''));
}
