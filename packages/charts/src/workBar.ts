/**
 * The work bar (docs/design-system.md section 14.4): one stacked bar of the commitments that have
 * started, done in ink, on track in muted ink, then red for the late and amber for those at risk, in that order from the start side. Parts meet square with a 2 px gap; only the
 * bar's two outer ends are rounded, which a renderer draws by clipping the parts to `outline`.
 */
import { round } from './geometry';
import { barRadius, MARK, type Dir, type Role } from './sizes';

export type WorkPartKind = 'done' | 'onTrack' | 'late' | 'atRisk';
/** The labels: the late and the at-risk parts share one, `trouble`. `later` sits beside the bar as text, not as a part. */
export type WorkLabelGroup = 'done' | 'onTrack' | 'trouble' | 'later';

export interface WorkCounts {
  done: number;
  onTrack: number;
  late: number;
  atRisk: number;
  /** Commitments that start later. */
  later?: number;
}

export const WORK_PART_ROLE: Record<WorkPartKind, Role> = { done: 'ink', onTrack: 'inkMuted', late: 'red', atRisk: 'amber' };

export const WORK_PARTS: readonly WorkPartKind[] = ['done', 'onTrack', 'late', 'atRisk'];
const ORDER = WORK_PARTS;

export interface WorkPart {
  kind: WorkPartKind;
  count: number;
  role: Role;
  /** Physical position, already mirrored for right to left. */
  x: number;
  width: number;
}

export interface WorkLabel {
  group: WorkLabelGroup;
  count: number;
  /** Physical start of the label's box. */
  x: number;
  width: number;
  /** On its part, or on a line of its own beside the bar (0 is the first such line). */
  line: 'part' | number;
}

export interface WorkBarLayout {
  width: number;
  thickness: number;
  /** The rounded outline every part is clipped to. */
  outline: { x: number; width: number; radius: number };
  parts: WorkPart[];
  labels: WorkLabel[];
  started: number;
  /** Late and at risk together. */
  trouble: number;
  /** Lines of labels beside the bar. */
  besideLines: number;
}

/**
 * Widths in proportion to the counts, with every part that holds something at least `min` wide so
 * one late commitment among a hundred still shows. When even the minimums do not fit, parts share
 * the width equally.
 */
export function proportionalWidths(counts: readonly number[], available: number, min: number): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0 || available <= 0) return counts.map(() => 0);
  const live = counts.map((c) => c > 0);
  const n = live.filter(Boolean).length;
  if (min * n >= available) return counts.map((c) => (c > 0 ? available / n : 0));
  const fixed = new Set<number>();
  for (;;) {
    const rest = available - fixed.size * min;
    const restTotal = counts.reduce((sum, c, i) => (live[i] && !fixed.has(i) ? sum + c : sum), 0);
    const widths = counts.map((c, i) => (!live[i] ? 0 : fixed.has(i) ? min : (rest * c) / restTotal));
    const short = widths.findIndex((w, i) => live[i] && !fixed.has(i) && w < min);
    if (short < 0) return widths;
    fixed.add(short);
  }
}

export function layoutWorkBar({
  counts,
  width,
  thickness,
  labelWidths = {},
  min = thickness,
  besideGap = 12,
  dir = 'ltr',
}: {
  counts: WorkCounts;
  width: number;
  thickness: number;
  /** How wide each label is. */
  labelWidths?: Partial<Record<WorkLabelGroup, number>>;
  /** The narrowest a part that holds something may be. */
  min?: number;
  besideGap?: number;
  dir?: Dir;
}): WorkBarLayout {
  const values = ORDER.map((k) => Math.max(0, Math.floor(counts[k])));
  const live = values.filter((v) => v > 0).length;
  const available = Math.max(0, width - MARK.gap * Math.max(0, live - 1));
  const widths = proportionalWidths(values, available, min);
  const parts: WorkPart[] = [];
  let cursor = 0;
  ORDER.forEach((kind, i) => {
    const w = widths[i] ?? 0;
    if (w <= 0) return;
    const x = cursor;
    cursor += w + MARK.gap;
    parts.push({ kind, count: values[i] ?? 0, role: WORK_PART_ROLE[kind], x: round(dir === 'rtl' ? width - x - w : x), width: round(w) });
  });
  const [done = 0, onTrack = 0, late = 0, atRisk = 0] = values;
  const trouble = late + atRisk;
  const span = (kinds: WorkPartKind[]) => {
    const ps = parts.filter((p) => kinds.includes(p.kind));
    if (ps.length === 0) return null;
    const start = Math.min(...ps.map((p) => p.x));
    const end = Math.max(...ps.map((p) => p.x + p.width));
    return { start, end };
  };
  const groups: { group: WorkLabelGroup; count: number; span: { start: number; end: number } | null }[] = [
    { group: 'done', count: done, span: span(['done']) },
    { group: 'onTrack', count: onTrack, span: span(['onTrack']) },
    { group: 'trouble', count: trouble, span: span(['late', 'atRisk']) },
  ];
  const labels: WorkLabel[] = [];
  const beside: { group: WorkLabelGroup; count: number; width: number }[] = [];
  for (const g of groups) {
    const w = labelWidths[g.group] ?? 0;
    if (g.span && w <= g.span.end - g.span.start) {
      labels.push({ group: g.group, count: g.count, x: round(dir === 'rtl' ? g.span.end - w : g.span.start), width: w, line: 'part' });
    } else {
      beside.push({ group: g.group, count: g.count, width: w });
    }
  }
  const later = Math.max(0, Math.floor(counts.later ?? 0));
  if (later > 0) beside.push({ group: 'later', count: later, width: labelWidths.later ?? 0 });
  // Labels that do not fit their part follow the bar in the same order, wrapping onto more lines.
  let line = 0;
  let at = 0;
  for (const b of beside) {
    if (at > 0 && at + b.width > width) {
      line += 1;
      at = 0;
    }
    labels.push({ group: b.group, count: b.count, x: round(dir === 'rtl' ? width - at - b.width : at), width: b.width, line });
    at += b.width + besideGap;
  }
  return {
    width,
    thickness,
    outline: { x: 0, width, radius: barRadius(thickness) },
    parts,
    labels,
    started: done + onTrack + trouble,
    trouble,
    besideLines: beside.length > 0 ? line + 1 : 0,
  };
}

/**
 * Each part's start and width in a fixed order, so a renderer can move the bar between two sets of
 * counts. A part with nothing in it sits at the end of the part before it, with no width.
 */
export function workPartVector(layout: WorkBarLayout, dir: Dir = 'ltr'): number[] {
  let edge = dir === 'rtl' ? layout.width : 0;
  return ORDER.flatMap((kind) => {
    const part = layout.parts.find((p) => p.kind === kind);
    if (!part) return [edge, 0];
    edge = dir === 'rtl' ? part.x : part.x + part.width;
    return [part.x, part.width];
  });
}
