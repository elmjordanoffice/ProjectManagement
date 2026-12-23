/**
 * The risk map (docs/design-system.md section 14.4): likelihood by impact, likelihood rising upward
 * and impact growing in the reading direction, each cell counting its risks. 3 by 3 on a phone, or
 * where five cells would be too small to press, and 5 by 5 wider; a five-step scale folds into low (the first two steps), medium and high (the last
 * two). Numbered risks that share a cell are spread so their markers never overlap.
 */
import { clamp, round } from './geometry';
import { CELL_WORD_MIN, MARK, type Dir } from './sizes';

export type RiskScale = 3 | 5;

export interface RiskInput {
  id: string;
  /** 1 (lowest) to the scale's top step. */
  likelihood: number;
  impact: number;
  /** No owner or no response (the amber edge and "Incomplete"). */
  incomplete?: boolean;
  /** Past its review date (the red edge and "Overdue"); red wins in a cell that holds both. */
  overdue?: boolean;
}

export interface RiskMarker {
  id: string;
  number: number;
  cx: number;
  cy: number;
}

export interface RiskCell {
  likelihood: number;
  impact: number;
  x: number;
  y: number;
  size: number;
  riskIds: string[];
  attention: 'overdue' | 'incomplete' | null;
  /** Wide enough for "Incomplete" or "Overdue" under the count; else the word moves to the list. */
  wordFits: boolean;
  markers: RiskMarker[];
}

export interface RiskMapLayout {
  grid: RiskScale;
  size: number;
  gap: number;
  /** The grid's own box, beside the likelihood labels. */
  x: number;
  width: number;
  height: number;
  cells: RiskCell[];
}

/** A step on one scale as a step on another: 1–2 low, 3 medium, 4–5 high when folding five into three. */
export function foldLevel(level: number, from: RiskScale, to: RiskScale): number {
  const step = clamp(Math.round(level), 1, from);
  if (from === to) return step;
  if (from === 5 && to === 3) return step <= 2 ? 1 : step === 3 ? 2 : 3;
  return [1, 3, 5][step - 1]!;
}

/** Offsets from a cell's centre for `n` markers of `marker` size, in rows that fit the cell. */
export function spreadMarkers(n: number, cell: number, marker: number, gap = 4): { dx: number; dy: number }[] {
  if (n <= 0) return [];
  const perRow = Math.max(1, Math.floor((cell - gap) / (marker + gap)));
  const rows = Math.ceil(n / perRow);
  const out: { dx: number; dy: number }[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? n - row * perRow : perRow;
    const col = i % perRow;
    out.push({
      dx: round((col - (inRow - 1) / 2) * (marker + gap)),
      dy: round((row - (rows - 1) / 2) * (marker + gap)),
    });
  }
  return out;
}

/** The narrowest a risk's name can be read in beside the map: a few words a line. */
const LIST_LEAST = 160;

/** 5 by 5 while each cell keeps the least size a person can press, in the width the map is drawn in; 3 by 3 in less. */
export function riskGridFor(width: number, axis: number, gap = MARK.gap): RiskScale {
  return width - axis - 4 * gap >= 5 * MARK.minTarget ? 5 : 3;
}

/** Whether the numbered risks are named beside the map, or under it when too little would be left for their names. */
export function listBeside(width: number, mapWidth: number, gap: number): boolean {
  return width - mapWidth - gap >= LIST_LEAST;
}

export function layoutRiskMap({
  risks,
  scale,
  grid,
  width,
  cellMax,
  axis = 0,
  gap = MARK.gap,
  numbered = [],
  marker = 20,
  dir = 'ltr',
}: {
  risks: readonly RiskInput[];
  /** How many steps the register rates on. */
  scale: RiskScale;
  /** 3 on a phone or in a narrow frame, 5 wider; a three-step register draws 3 by 3 everywhere. */
  grid: RiskScale;
  width: number;
  cellMax: number;
  /** Room for the likelihood labels on the start side. */
  axis?: number;
  gap?: number;
  /** Risks numbered in their cells, most serious first. */
  numbered?: readonly string[];
  marker?: number;
  dir?: Dir;
}): RiskMapLayout {
  const n: RiskScale = scale === 3 ? 3 : grid;
  const size = clamp(Math.floor((width - axis - gap * (n - 1)) / n), MARK.minTarget, cellMax);
  const gridWidth = n * size + (n - 1) * gap;
  const x0 = dir === 'rtl' ? width - axis - gridWidth : axis;
  const placed = risks
    .filter((r) => Number.isFinite(r.likelihood) && Number.isFinite(r.impact))
    .map((r) => ({ r, l: foldLevel(r.likelihood, scale, n), i: foldLevel(r.impact, scale, n) }));
  const cells: RiskCell[] = [];
  for (let l = n; l >= 1; l--) {
    for (let i = 1; i <= n; i++) {
      const here = placed.filter((p) => p.l === l && p.i === i).map((p) => p.r);
      const row = n - l;
      const col = i - 1;
      const x = round(dir === 'rtl' ? x0 + gridWidth - (col + 1) * size - col * gap : x0 + col * (size + gap));
      const y = row * (size + gap);
      const ids = here.map((r) => r.id);
      const numberedHere = numbered.map((id, k) => ({ id, number: k + 1 })).filter((m) => ids.includes(m.id));
      // Markers are centred in the cell; its other risks are counted in its top corner.
      const offsets = spreadMarkers(numberedHere.length, size, marker);
      cells.push({
        likelihood: l,
        impact: i,
        x,
        y,
        size,
        riskIds: ids,
        attention: here.some((r) => r.overdue) ? 'overdue' : here.some((r) => r.incomplete) ? 'incomplete' : null,
        wordFits: size >= CELL_WORD_MIN,
        markers: numberedHere.map((m, k) => ({
          id: m.id,
          number: m.number,
          cx: round(x + size / 2 + (dir === 'rtl' ? -offsets[k]!.dx : offsets[k]!.dx)),
          cy: round(y + size / 2 + offsets[k]!.dy),
        })),
      });
    }
  }
  return { grid: n, size, gap, x: round(x0), width: round(gridWidth), height: n * size + (n - 1) * gap, cells };
}
