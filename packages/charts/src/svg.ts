/**
 * The register visuals as SVG documents (docs/design-system.md sections 14.3 and 14.6), drawn from
 * the same layouts the app draws, so a register's visual in its Word and PDF export looks as it does
 * in the app. Exports use the light appearance and the drawing their page width gives: an A4
 * portrait page gets the tablet drawing. Labels are text in the bundled faces; the words come from
 * the caller in the export's language.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { estimateTextWidth, round } from './geometry';
import { layoutBenefitLinks, type BenefitInput } from './benefitLinks';
import { DOT, layoutDateDots, layoutLanes, type DateMark, type LaneInput } from './dateDots';
import { layoutPartsBars, type BarInput } from './partsBars';
import { layoutRiskMap, type RiskInput } from './riskMap';
import { MARK, STROKE, type Dir, type Role } from './sizes';
import { layoutStakeholderMap, type StakeholderInput } from './stakeholderMap';
import { layoutStepTracks, STEP_DOT, type StepTrackInput } from './stepTracks';

export interface SvgVisual {
  svg: string;
  width: number;
  height: number;
}

const FONT = "'Plex Arabic', 'IBM Plex Sans Arabic', 'Inter', sans-serif";
/** Type sizes and the line height of labels in exported visuals; shared with the report visuals (svgReport.ts). */
export const CAPTION = 11;
export const FOOTNOTE = 12;
export const LINE = 16;

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function colour(c: ColorRoles, role: Role): string {
  return { ink: c.ink, inkMuted: c.inkMuted, fill: c.fill, line: c.line, link: c.link, red: c.red, amber: c.amber }[role];
}

/**
 * A label at (x, y), its baseline set from the top of its line. `anchor` is physical: start is the
 * label's left edge at x, end its right edge, as the layouts place marks in physical coordinates
 * already mirrored for Arabic. The words themselves still run in their own direction.
 */
export function text(x: number, y: number, words: string, opts: { size?: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; weight?: number; halo?: string }): string {
  const size = opts.size ?? CAPTION;
  // A halo in the card's colour, where a reference line passes behind the words.
  const halo = opts.halo ? ` stroke="${opts.halo}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"` : '';
  return `<text x="${round(x)}" y="${round(y + size)}" font-size="${size}" font-weight="${opts.weight ?? 500}" fill="${opts.fill ?? light.inkMuted}"${halo} text-anchor="${opts.anchor ?? 'start'}" direction="ltr" unicode-bidi="plaintext">${esc(words)}</text>`;
}

/** `c` is what the drawing was drawn in: its ground is that one's card. */
export function doc(width: number, height: number, body: string, title: string, c: ColorRoles = light): SvgVisual {
  const w = Math.ceil(width);
  const h = Math.ceil(height);
  return {
    width: w,
    height: h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" font-family="${esc(FONT)}"><title>${esc(title)}</title><rect width="${w}" height="${h}" fill="${c.card}"/>${body}</svg>`,
  };
}

/** The 5 by 5 risk map (3 by 3 for a register rated on three levels), cells counting their risks, the attention edges and their words. */
export function riskMapSvg(o: {
  risks: readonly RiskInput[];
  scale: 3 | 5;
  width: number;
  /** Each scale's steps from the lowest, as words. */
  likelihoodSteps: readonly string[];
  impactSteps: readonly string[];
  words: { likelihood: string; impact: string; incomplete: string; overdue: string };
  title: string;
  dir: Dir;
  c?: ColorRoles;
}): SvgVisual {
  const c = o.c ?? light;
  const axis = Math.max(...o.likelihoodSteps.map((s) => estimateTextWidth(s, CAPTION))) + MARK.labelLine + 4;
  const layout = layoutRiskMap({ risks: o.risks, scale: o.scale, grid: 5, width: Math.min(o.width, axis + 5 * 72 + 8), cellMax: 72, axis, dir: o.dir });
  const top = LINE + MARK.labelGap;
  const parts: string[] = [];
  parts.push(text(o.dir === 'rtl' ? layout.x + layout.width + axis : 0, 0, o.words.likelihood, { anchor: o.dir === 'rtl' ? 'end' : 'start', fill: c.inkMuted }));
  for (const cell of layout.cells) {
    const y = top + cell.y;
    parts.push(`<rect x="${cell.x}" y="${y}" width="${cell.size}" height="${cell.size}" rx="${MARK.cellRadius}" fill="${c.fill}"/>`);
    if (cell.attention === 'overdue') parts.push(`<rect x="${cell.x + 1}" y="${y + 1}" width="${cell.size - 2}" height="${cell.size - 2}" rx="${MARK.cellRadius - 1}" fill="none" stroke="${c.red}" stroke-width="${STROKE.attention}"/>`);
    else if (cell.attention === 'incomplete') {
      parts.push(`<rect x="${cell.x + 0.5}" y="${y + 0.5}" width="${cell.size - 1}" height="${cell.size - 1}" rx="${MARK.cellRadius}" fill="none" stroke="${c.amberEdge}" stroke-width="1"/>`);
      parts.push(`<rect x="${cell.x + 2}" y="${y + 2}" width="${cell.size - 4}" height="${cell.size - 4}" rx="${MARK.cellRadius - 2}" fill="none" stroke="${c.amber}" stroke-width="${STROKE.attention}"/>`);
    }
    if (cell.riskIds.length > 0) {
      const word = cell.attention ? o.words[cell.attention] : null;
      const cy = y + cell.size / 2 - (word ? LINE / 2 + 2 : FOOTNOTE / 2 + 2);
      parts.push(text(cell.x + cell.size / 2, cy, String(cell.riskIds.length), { size: FOOTNOTE, weight: 600, fill: c.ink, anchor: 'middle' }));
      if (word && cell.wordFits) parts.push(text(cell.x + cell.size / 2, cy + LINE, word, { anchor: 'middle', fill: c.inkMuted }));
    }
  }
  for (let row = 0; row < layout.grid; row++) {
    const y = top + row * (layout.size + layout.gap) + layout.size / 2 - CAPTION / 2 - 2;
    const label = o.likelihoodSteps[layout.grid - 1 - row] ?? '';
    parts.push(o.dir === 'rtl' ? text(layout.x + layout.width + MARK.labelLine, y, label, { anchor: 'start', fill: c.inkMuted }) : text(layout.x - MARK.labelLine, y, label, { anchor: 'end', fill: c.inkMuted }));
  }
  const below = top + layout.height + MARK.labelGap;
  for (let col = 0; col < layout.grid; col++) {
    const cell = layout.cells.find((x) => x.impact === col + 1)!;
    parts.push(text(cell.x + cell.size / 2, below, o.impactSteps[col] ?? '', { anchor: 'middle', fill: c.inkMuted }));
  }
  parts.push(text(layout.x + layout.width / 2, below + LINE + MARK.labelGap, o.words.impact, { anchor: 'middle', fill: c.inkMuted }));
  return doc(o.width, below + 2 * LINE + 2 * MARK.labelGap, parts.join(''), o.title, c);
}

/** One bar in parts per subject, each with its line of words above it. */
export function partsBarsSvg(o: { bars: readonly (Omit<BarInput, 'notes'> & { label: string; note?: readonly string[] })[]; width: number; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const layout = layoutPartsBars({ bars: o.bars.map((b) => ({ ...b, notes: b.note?.length ?? 0 })), width: o.width, thickness: 16, label: LINE, dir: o.dir });
  const parts: string[] = [];
  layout.bars.forEach((bar, i) => {
    parts.push(text(o.dir === 'rtl' ? o.width : 0, bar.y, o.bars[i]!.label, { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'end' : 'start' }));
    if (bar.noteY !== null) o.bars[i]!.note!.forEach((words, k) => parts.push(text(o.dir === 'rtl' ? o.width : 0, bar.noteY! + k * LINE, words, { anchor: o.dir === 'rtl' ? 'end' : 'start' })));
    const y = bar.y + layout.barOffset;
    // A subject with nothing in it draws no bar, as in the app: its words say "0".
    if (bar.total === 0) return;
    const clip = `pb${i}`;
    parts.push(`<clipPath id="${clip}"><rect x="${bar.outline.x}" y="${y}" width="${bar.outline.width}" height="${layout.thickness}" rx="${bar.outline.radius}"/></clipPath>`);
    parts.push(`<g clip-path="url(#${clip})">${bar.parts.map((p) => `<rect x="${p.x}" y="${y}" width="${p.width}" height="${layout.thickness}" fill="${colour(c, p.role)}"/>`).join('')}</g>`);
  });
  return doc(o.width, layout.height, parts.join(''), o.title);
}

/** A date line: dots on their dates, filled when done, a ring when open, red when late; today marked; months named. */
export function dateDotsSvg(o: {
  marks: readonly DateMark[];
  from: string;
  to: string;
  today: string;
  width: number;
  month: (day: number) => string;
  words: { today: string };
  title: string;
  dir: Dir;
  c?: ColorRoles;
}): SvgVisual {
  const c = o.c ?? light;
  const layout = layoutDateDots({ marks: o.marks, from: o.from, to: o.to, today: o.today, width: o.width, label: LINE, dir: o.dir });
  const parts: string[] = [];
  parts.push(`<line x1="0" x2="${o.width}" y1="${layout.axisY}" y2="${layout.axisY}" stroke="${c.line}" stroke-width="${STROKE.baseline}"/>`);
  for (const t of layout.ticks) {
    parts.push(`<line x1="${t.x}" x2="${t.x}" y1="${layout.axisY - 3}" y2="${layout.axisY + 3}" stroke="${c.line}" stroke-width="${STROKE.grid}"/>`);
    parts.push(text(t.x, layout.axisY + DOT / 2 + 4, o.month(t.day), { anchor: 'middle' }));
  }
  if (layout.today !== null) {
    parts.push(`<line x1="${layout.today}" x2="${layout.today}" y1="${LINE}" y2="${layout.axisY + DOT}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
    parts.push(text(layout.today, 0, o.words.today, { anchor: 'middle', fill: c.link }));
  }
  for (const d of layout.dots) {
    const stroke = d.late ? c.red : c.ink;
    parts.push(d.filled ? `<circle cx="${d.cx}" cy="${d.cy}" r="${DOT / 2}" fill="${stroke}"/>` : `<circle cx="${d.cx}" cy="${d.cy}" r="${DOT / 2 - 0.75}" fill="${c.card}" stroke="${stroke}" stroke-width="1.5"/>`);
  }
  return doc(o.width, layout.height, parts.join(''), o.title);
}

/** The communication plan's lanes: one row per audience, named on the start side, each dated message a dot; today marked. */
export function lanesSvg(o: { lanes: readonly (LaneInput & { label: string })[]; today: string; width: number; week: (day: number) => string; words: { today: string }; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const nameWidth = Math.min(o.width / 3, Math.max(60, ...o.lanes.map((l) => estimateTextWidth(l.label, FOOTNOTE) + 12)));
  const row = 36;
  const layout = layoutLanes({ lanes: o.lanes, today: o.today, width: o.width, row, nameWidth, dir: o.dir });
  const top = LINE + MARK.labelGap;
  const parts: string[] = [];
  layout.lanes.forEach((lane, i) => {
    const y = top + lane.y;
    parts.push(`<line x1="${layout.plotX}" x2="${layout.plotX + layout.plotWidth}" y1="${y + row}" y2="${y + row}" stroke="${c.line}" stroke-width="${STROKE.grid}"/>`);
    parts.push(text(o.dir === 'rtl' ? o.width : 0, y + row / 2 - FOOTNOTE / 2 - 2, o.lanes[i]!.label, { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'end' : 'start' }));
    for (const m of lane.marks) parts.push(`<circle cx="${m.cx}" cy="${top + m.cy}" r="${DOT / 2}" fill="${c.ink}"/>`);
  });
  for (const w of layout.weeks) parts.push(text(w.x, top + layout.height + MARK.labelGap, o.week(w.day), { anchor: 'middle' }));
  parts.push(`<line x1="${layout.today}" x2="${layout.today}" y1="${LINE}" y2="${top + layout.height}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
  parts.push(text(layout.today, 0, o.words.today, { anchor: 'middle', fill: c.link }));
  return doc(o.width, top + layout.height + MARK.labelGap + LINE, parts.join(''), o.title);
}

/** The stakeholder map: four named quarters, people as dots with their initials, "+n" where they would overlap. */
export function stakeholderMapSvg(o: {
  people: readonly (StakeholderInput & { initials: string })[];
  width: number;
  quarters: Record<'manage_closely' | 'keep_satisfied' | 'keep_informed' | 'watch', string>;
  words: { influence: string; interest: string };
  title: string;
  dir: Dir;
  c?: ColorRoles;
}): SvgVisual {
  const c = o.c ?? light;
  // Small enough to sit on the first page under the register's header, as the tablet drawing would.
  const size = Math.min(320, o.width - LINE - 8);
  const dot = 28;
  const layout = layoutStakeholderMap({ people: o.people, size, dot, dir: o.dir });
  const x0 = o.dir === 'rtl' ? 0 : LINE + 8;
  const top = LINE + MARK.labelGap;
  const parts: string[] = [];
  for (const q of layout.quarters) {
    parts.push(`<rect x="${x0 + q.x + 1}" y="${top + q.y + 1}" width="${q.width - 2}" height="${q.height - 2}" rx="${MARK.cellRadius}" fill="${c.fill}"/>`);
    const inner = 8;
    const atStart = o.dir === 'rtl' ? x0 + q.x + q.width - inner : x0 + q.x + inner;
    parts.push(text(atStart, top + q.y + inner, o.quarters[q.key], { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'end' : 'start', weight: 600 }));
  }
  parts.push(`<line x1="${x0 + layout.mid}" x2="${x0 + layout.mid}" y1="${top}" y2="${top + size}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  parts.push(`<line x1="${x0}" x2="${x0 + size}" y1="${top + layout.mid}" y2="${top + layout.mid}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  const initials = new Map(o.people.map((p) => [p.id, p.initials]));
  for (const p of layout.people) {
    parts.push(`<circle cx="${x0 + p.cx}" cy="${top + p.cy}" r="${dot / 2}" fill="${c.card}" stroke="${c.ink}" stroke-width="1.5"/>`);
    parts.push(text(x0 + p.cx, top + p.cy - CAPTION / 2 - 2, initials.get(p.id) ?? '', { anchor: 'middle', fill: c.ink, weight: 600 }));
  }
  for (const m of layout.more) {
    parts.push(`<circle cx="${x0 + m.cx}" cy="${top + m.cy}" r="${dot / 2}" fill="${c.ink}"/>`);
    parts.push(text(x0 + m.cx, top + m.cy - CAPTION / 2 - 2, `+${m.ids.length}`, { anchor: 'middle', fill: c.card, weight: 600 }));
  }
  parts.push(text(x0 + size / 2, 0, o.words.influence, { anchor: 'middle' }));
  parts.push(text(x0 + size / 2, top + size + MARK.labelGap, o.words.interest, { anchor: 'middle' }));
  return doc(Math.max(o.width, size + LINE + 8), top + size + MARK.labelGap + LINE, parts.join(''), o.title);
}

/** A step track per deliverable: names beside, the steps as columns named above them. */
export function stepTracksSvg(o: { tracks: readonly (StepTrackInput & { label: string })[]; steps: readonly string[]; width: number; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const nameWidth = Math.min(o.width * 0.4, Math.max(80, ...o.tracks.map((t) => estimateTextWidth(t.label, FOOTNOTE) + 12)));
  // The first and last steps sit half a step's name inside the plot, so every name is centred on its own step.
  const inset = Math.max(...o.steps.map((s) => estimateTextWidth(s, CAPTION) / 2)) + 4;
  const layout = layoutStepTracks({ tracks: o.tracks, width: o.width, steps: o.steps.length, stacked: false, nameWidth, label: LINE, row: 36, dir: o.dir, inset });
  const top = LINE + MARK.labelGap;
  const parts: string[] = [];
  layout.columns.forEach((x, i) => parts.push(text(x, 0, o.steps[i] ?? '', { anchor: 'middle' })));
  layout.tracks.forEach((t, i) => {
    const y = top + t.y;
    parts.push(text(o.dir === 'rtl' ? o.width : 0, y + layout.row / 2 - FOOTNOTE / 2 - 2, o.tracks[i]!.label, { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'end' : 'start' }));
    parts.push(`<rect x="${t.path.x}" y="${top + t.path.y - MARK.path / 2}" width="${t.path.width}" height="${MARK.path}" rx="${MARK.path / 2}" fill="${c.fill}"/>`);
    if (t.inked) parts.push(`<rect x="${t.inked.x}" y="${top + t.path.y - MARK.path / 2}" width="${t.inked.width}" height="${MARK.path}" rx="${MARK.path / 2}" fill="${c.ink}"/>`);
    for (const s of t.steps) {
      parts.push(
        s.done
          ? `<circle cx="${s.cx}" cy="${top + s.cy}" r="${STEP_DOT / 2}" fill="${c.ink}"/>`
          : `<circle cx="${s.cx}" cy="${top + s.cy}" r="${STEP_DOT / 2 - 0.5}" fill="${c.fill}" stroke="${c.inkMuted}" stroke-width="1"/>`,
      );
    }
  });
  return doc(o.width, top + layout.height, parts.join(''), o.title);
}

/** Benefits on the start side, the deliverables they rest on on the end side, joined by connectors. */
export function benefitLinksSvg(o: {
  benefits: readonly (BenefitInput & { label: string })[];
  deliverables: readonly { key: string; label: string }[];
  width: number;
  title: string;
  dir: Dir;
  c?: ColorRoles;
}): SvgVisual {
  const c = o.c ?? light;
  const layout = layoutBenefitLinks({ benefits: o.benefits, deliverables: o.deliverables.map((d) => d.key), width: o.width, row: 44, dir: o.dir });
  const parts: string[] = layout.links.map((l) => `<path d="${l.path}" fill="none" stroke="${c.inkMuted}" stroke-width="${STROKE.connector}"/>`);
  const box = (b: { x: number; y: number; width: number; height: number }, label: string) => {
    const inner = 10;
    const maxChars = Math.max(8, Math.floor((b.width - 2 * inner) / (FOOTNOTE * 0.55)));
    const words = label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label;
    return (
      `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${MARK.boxRadius}" fill="${c.fill}"/>` +
      text(o.dir === 'rtl' ? b.x + b.width - inner : b.x + inner, b.y + b.height / 2 - FOOTNOTE / 2 - 2, words, { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'end' : 'start' })
    );
  };
  const labels = new Map([...o.benefits.map((b) => [b.id, b.label] as const), ...o.deliverables.map((d) => [d.key, d.label] as const)]);
  for (const b of [...layout.benefits, ...layout.deliverables]) parts.push(box(b, labels.get(b.key) ?? ''));
  return doc(o.width, layout.height, parts.join(''), o.title);
}
