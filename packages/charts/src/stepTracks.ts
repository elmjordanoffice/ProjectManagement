/**
 * Step tracks (docs/design-system.md section 14.4): the lifecycle track's path, one per deliverable,
 * with its steps in the reading direction. Done steps are ink dots joined in ink; the rest are `fill`
 * with a 1 px muted edge. A path shows order, not an amount, so it is 8 thick at every size. On a
 * phone each track sits under its deliverable's name; wider, the steps are columns beside the names.
 */
import { round } from './geometry';
import { MARK, type Dir } from './sizes';

export interface StepTrackInput {
  key: string;
  /** One entry per step, in order: whether it is done. */
  done: readonly boolean[];
}

export interface PlacedStep {
  index: number;
  cx: number;
  cy: number;
  done: boolean;
}

export interface PlacedTrack {
  key: string;
  /** The top of the deliverable's row. */
  y: number;
  /** The path between the first and last step, and the inked run from the first step to the last done one in a row. */
  path: { x: number; width: number; y: number };
  inked: { x: number; width: number } | null;
  steps: PlacedStep[];
}

export interface StepTracksLayout {
  width: number;
  height: number;
  row: number;
  /** Where the names sit: above the track on a phone (`stacked`), beside it otherwise. */
  stacked: boolean;
  nameX: number;
  nameWidth: number;
  /** The centre of each step's column, for its name above the columns when not stacked. */
  columns: number[];
  tracks: PlacedTrack[];
}

export const STEP_DOT = 14;

export function layoutStepTracks({
  tracks,
  width,
  steps,
  stacked,
  nameWidth,
  label,
  row,
  dir = 'ltr',
  inset = STEP_DOT / 2,
}: {
  tracks: readonly StepTrackInput[];
  width: number;
  steps: number;
  stacked: boolean;
  /** The width kept for names beside the tracks; ignored when stacked. */
  nameWidth: number;
  /** The height of a line of words (a name above its track, when stacked). */
  label: number;
  row: number;
  dir?: Dir;
  /**
   * How far the first and last steps sit inside the plot's ends: half the width of a step's name, so
   * each name is centred on its own step and the names keep clear of the deliverables' column.
   */
  inset?: number;
}): StepTracksLayout {
  const names = stacked ? 0 : nameWidth;
  const plotStart = dir === 'rtl' ? 0 : names;
  const plotWidth = Math.max(STEP_DOT * steps, width - names);
  const edge = Math.min(Math.max(STEP_DOT / 2, inset), plotWidth / 2);
  const span = (plotWidth - edge * 2) / Math.max(1, steps - 1);
  const columnX = (i: number) => round(dir === 'rtl' ? plotStart + plotWidth - edge - i * span : plotStart + edge + i * span);
  const rowHeight = stacked ? label + MARK.labelGap + row : row;
  const placed = tracks.map((t, k) => {
    const y = k * rowHeight;
    const cy = round(y + (stacked ? label + MARK.labelGap : 0) + row / 2);
    const xs = t.done.map((_, i) => columnX(i));
    const lastDone = t.done.reduce((at, d, i) => (d && t.done.slice(0, i + 1).every(Boolean) ? i : at), -1);
    const left = Math.min(xs[0]!, xs[xs.length - 1]!);
    const right = Math.max(xs[0]!, xs[xs.length - 1]!);
    const inkedEnd = lastDone > 0 ? xs[lastDone]! : null;
    return {
      key: t.key,
      y,
      path: { x: left, width: round(right - left), y: cy },
      inked: inkedEnd === null ? null : { x: round(Math.min(xs[0]!, inkedEnd)), width: round(Math.abs(inkedEnd - xs[0]!)) },
      steps: t.done.map((done, i) => ({ index: i, cx: xs[i]!, cy, done })),
    };
  });
  return {
    width,
    height: round(tracks.length * rowHeight),
    row: rowHeight,
    stacked,
    nameX: dir === 'rtl' ? width - names : 0,
    nameWidth: names,
    columns: Array.from({ length: steps }, (_, i) => columnX(i)),
    tracks: placed,
  };
}
