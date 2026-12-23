/**
 * Bars in parts (docs/design-system.md section 14.4, "Bars in parts"): one stacked bar per subject,
 * such as each kind of the RAID log, parts in order from the start side with a 2 px gap where they
 * meet and labelled directly, as the work bar is. Bars share one scale, so a longer bar holds more.
 * Only the outer ends are rounded, which a renderer draws by clipping the parts to each `outline`.
 */
import { round } from './geometry';
import { barRadius, MARK, type Dir, type Role } from './sizes';

export interface PartInput {
  key: string;
  count: number;
  role: Role;
}

export interface BarInput {
  key: string;
  parts: readonly PartInput[];
  /** Lines of words under the bar, on its own row, such as a release's due and likely dates; none by default. */
  notes?: number;
}

export interface PlacedPart extends PartInput {
  /** Physical position, already mirrored for right to left. */
  x: number;
  width: number;
}

export interface PlacedBar {
  key: string;
  /** The top of the bar's row; the bar sits under its label line. */
  y: number;
  total: number;
  outline: { x: number; width: number; radius: number };
  parts: PlacedPart[];
  /** The top of the words under the bar, 4 under it; null for a bar with none. */
  noteY: number | null;
}

export interface PartsBarsLayout {
  width: number;
  height: number;
  thickness: number;
  /** Height of a row: its label line, then its bar (a bar with words under it takes more). */
  row: number;
  /** Where the bar sits inside its row, below the label. */
  barOffset: number;
  bars: PlacedBar[];
}

/**
 * Lays out one bar per subject on a shared scale. `label` is the height of the line of words above
 * each bar, and `note` of each line of words under a bar that has them; `min` keeps a part holding one
 * item visible beside a long one.
 */
export function layoutPartsBars({
  bars,
  width,
  thickness,
  label,
  note = label,
  gap = MARK.gap,
  rowGap = MARK.labelLine,
  min = 6,
  dir = 'ltr',
}: {
  bars: readonly BarInput[];
  width: number;
  thickness: number;
  label: number;
  note?: number;
  gap?: number;
  rowGap?: number;
  min?: number;
  dir?: Dir;
}): PartsBarsLayout {
  const totals = bars.map((b) => b.parts.reduce((n, p) => n + Math.max(0, p.count), 0));
  const most = Math.max(1, ...totals);
  const barOffset = label + MARK.labelGap;
  const row = barOffset + thickness;
  const heightOf = (bar: BarInput) => row + ((bar.notes ?? 0) > 0 ? MARK.labelGap + (bar.notes ?? 0) * note : 0);
  let top = 0;
  const placed = bars.map((bar, i) => {
    const y = top;
    top += heightOf(bar) + rowGap;
    const total = totals[i]!;
    const live = bar.parts.filter((p) => p.count > 0);
    const length = total === 0 ? 0 : Math.max(min * live.length + gap * (live.length - 1), (width * total) / most);
    const room = Math.max(0, length - gap * Math.max(0, live.length - 1));
    // Each part in proportion, at least `min`, taken from the largest part.
    const raw = live.map((p) => (room * p.count) / Math.max(1, total));
    const short = raw.reduce((n, w) => n + Math.max(0, min - w), 0);
    const largest = raw.indexOf(Math.max(...raw, 0));
    const widths = raw.map((w, k) => (w < min ? min : k === largest ? w - short : w));
    let at = 0;
    const parts: PlacedPart[] = live.map((p, k) => {
      const w = widths[k]!;
      const x = dir === 'rtl' ? width - at - w : at;
      at += w + gap;
      return { ...p, x: round(x), width: round(w) };
    });
    const outlineX = dir === 'rtl' ? width - length : 0;
    return {
      key: bar.key,
      y: round(y),
      total,
      outline: { x: round(outlineX), width: round(length), radius: barRadius(thickness) },
      parts,
      noteY: (bar.notes ?? 0) > 0 ? round(y + row + MARK.labelGap) : null,
    };
  });
  const height = bars.length === 0 ? 0 : top - rowGap;
  return { width, height: round(height), thickness, row, barOffset, bars: placed };
}
