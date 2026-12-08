/**
 * Benefit links (docs/design-system.md section 14.4): benefits and the deliverables they rest on in
 * two columns, benefits on the start side, joined by the chains' connectors. On a phone each benefit
 * lists its deliverables beneath it instead, which the app draws as text.
 */
import { curve, round } from './geometry';
import type { Dir } from './sizes';

export interface BenefitInput {
  id: string;
  /** The keys of the deliverables it rests on, in `deliverables`. */
  restsOn: readonly string[];
}

export interface PlacedBox {
  key: string;
  /** Physical position. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BenefitLinksLayout {
  width: number;
  height: number;
  benefits: PlacedBox[];
  deliverables: PlacedBox[];
  links: { from: string; to: string; path: string }[];
}

export function layoutBenefitLinks({
  benefits,
  deliverables,
  width,
  row,
  gap = 8,
  dir = 'ltr',
}: {
  benefits: readonly BenefitInput[];
  deliverables: readonly string[];
  width: number;
  row: number;
  gap?: number;
  dir?: Dir;
}): BenefitLinksLayout {
  // Two columns with a third of the width between them for the connectors.
  const column = Math.max(80, Math.floor((width * 2) / 5));
  const between = width - 2 * column;
  const startX = dir === 'rtl' ? width - column : 0;
  const endX = dir === 'rtl' ? 0 : width - column;
  const rows = Math.max(benefits.length, deliverables.length);
  const height = rows === 0 ? 0 : rows * row + (rows - 1) * gap;
  // The shorter column is centred against the longer one.
  const offset = (n: number) => (height - (n * row + Math.max(0, n - 1) * gap)) / 2;
  const box = (key: string, i: number, n: number, x: number): PlacedBox => ({ key, x: round(x), y: round(offset(n) + i * (row + gap)), width: column, height: row });
  const b = benefits.map((x, i) => box(x.id, i, benefits.length, startX));
  const d = deliverables.map((key, i) => box(key, i, deliverables.length, endX));
  const links = benefits.flatMap((benefit, i) =>
    benefit.restsOn
      .map((key) => d.find((box) => box.key === key))
      .filter((box): box is PlacedBox => box !== undefined)
      .map((to) => {
        // Laid out from the reading start, then mirrored by `curve`.
        const from = { x: column, y: b[i]!.y + row / 2 };
        const target = { x: column + between, y: to.y + row / 2 };
        return { from: benefit.id, to: to.key, path: curve(from, target, width, dir) };
      }),
  );
  return { width, height: round(height), benefits: b, deliverables: d, links };
}
