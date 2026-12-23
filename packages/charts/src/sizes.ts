/**
 * The shared visual language (docs/design-system.md section 14.2): drawings by the width a visual
 * is given, stroke weights, mark sizes and the sizes each visual aims for. The sizes are targets:
 * cells and rings are sized from the width they get, up to the target and never below a fingertip.
 */
import { radius } from '@almodeer/tokens';

/** Each visual has three drawings, chosen by the width the visual itself is given (section 14.3). */
export type Drawing = 'phone' | 'tablet' | 'desktop';

export function drawingFor(width: number): Drawing {
  if (width < 600) return 'phone';
  if (width < 900) return 'tablet';
  return 'desktop';
}

/** Reading direction. Time, progress and order run with it; upward stays upward. */
export type Dir = 'ltr' | 'rtl';

/** Stroke weights by what a mark means. */
export const STROKE = {
  grid: 0.5,
  baseline: 1,
  reference: 1.5,
  today: 1.5,
  connector: 1,
  connectorLongest: 1.5,
  selected: 2,
  attention: 2,
  /** Planned or forecast values, drawn dashed in FORECAST_DASH. */
  forecast: 2,
} as const;

/** The dash of planned or forecast values (docs/design-system.md section 14.2). */
export const FORECAST_DASH = '4 3';

/** A ring's stroke is its diameter divided by 12, rounded: 96 gives 8, 64 gives 5. */
export function ringStroke(diameter: number): number {
  return Math.max(1, Math.round(diameter / 12));
}

/** Bar ends are rounded to half the bar's thickness, at most 6. */
export function barRadius(thickness: number): number {
  return Math.min(thickness / 2, 6);
}

/** The colour role of a mark; the renderer maps it to the theme's colour for the appearance. */
export type Role = 'ink' | 'inkMuted' | 'fill' | 'line' | 'link' | 'red' | 'amber';

export const MARK = {
  /** The gap between the parts of a stacked bar and between grid cells, in the card's colour. */
  gap: 2,
  /** A milestone is a 13 px square turned 45 degrees. */
  diamond: 13,
  /** The smallest a cell or ring may get, and the smallest touch target. */
  minTarget: 44,
  /** Rows and cells by input: a fingertip or a pointer. */
  rowTouch: 44,
  rowPointer: 36,
  /** A label sits 4 from its mark, with 8 between lines of labels. */
  labelGap: 4,
  labelLine: 8,
  /** Grid cells: the smallest step of the radius scale. */
  cellRadius: radius.xs,
  /** Items in a chain. */
  boxRadius: radius.s,
  /** A path between named steps shows order, not an amount, so it is 8 thick at every size. */
  path: 8,
} as const;

/** The row or cell height for the input in use. */
export function rowHeight(touch: boolean): number {
  return touch ? MARK.rowTouch : MARK.rowPointer;
}

/** The sizes each visual aims for, by drawing (section 14.4). */
export const SIZES = {
  todayRing: { phone: 64, tablet: 80, desktop: 96 },
  /** A single bar that is a page's main visual. */
  mainBar: { phone: 12, tablet: 16, desktop: 16 },
  riskCell: { phone: 88, tablet: 64, desktop: 72 },
  /** Items in a chain across; on a phone they take the full width. */
  chainItem: { tablet: 160, desktop: 180 },
  /** People who need the reader are drawn larger than the rest. */
  personRing: {
    attention: { phone: 64, tablet: 72, desktop: 80 },
    other: { phone: 48, tablet: 52, desktop: 56 },
  },
  /** The narrowest a document thumbnail gets before the grid drops a column. */
  thumbnail: { phone: 140, tablet: 160, desktop: 180 },
} as const;

/** A word in a cell narrower than this moves to the list below. */
export const CELL_WORD_MIN = 64;
