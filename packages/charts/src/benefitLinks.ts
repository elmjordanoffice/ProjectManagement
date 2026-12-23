/**
 * Benefit links (docs/design-system.md section 14.4): benefits and the deliverables they rest on in
 * two columns, benefits on the start side, joined by the chains' connectors. A box is as tall as its
 * name needs, never shorter than a row, so a name is never cut short. On a phone each benefit lists its
 * deliverables beneath it instead, which the app draws as text.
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
  heightOf,
}: {
  benefits: readonly BenefitInput[];
  deliverables: readonly string[];
  width: number;
  row: number;
  gap?: number;
  dir?: Dir;
  /** How tall a box must be for its name, given the column's width: a box is never shorter than `row`. */
  heightOf?: (key: string, column: number) => number;
}): BenefitLinksLayout {
  // Two columns with a third of the width between them for the connectors.
  const column = Math.max(80, Math.floor((width * 2) / 5));
  const between = width - 2 * column;
  const startX = dir === 'rtl' ? width - column : 0;
  const endX = dir === 'rtl' ? 0 : width - column;
  const tall = (key: string) => Math.max(row, Math.ceil(heightOf?.(key, column) ?? 0));
  const columnHeight = (keys: readonly string[]) => (keys.length === 0 ? 0 : keys.reduce((sum, key) => sum + tall(key), 0) + (keys.length - 1) * gap);
  const benefitKeys = benefits.map((x) => x.id);
  const height = Math.max(columnHeight(benefitKeys), columnHeight(deliverables));
  // The shorter column is centred against the longer one.
  const stack = (keys: readonly string[], x: number): PlacedBox[] => {
    let y = (height - columnHeight(keys)) / 2;
    return keys.map((key) => {
      const h = tall(key);
      const placed = { key, x: round(x), y: round(y), width: column, height: h };
      y += h + gap;
      return placed;
    });
  };
  const b = stack(benefitKeys, startX);
  const d = stack(deliverables, endX);
  const links = benefits.flatMap((benefit, i) =>
    benefit.restsOn
      .map((key) => d.find((box) => box.key === key))
      .filter((box): box is PlacedBox => box !== undefined)
      .map((to) => {
        // Laid out from the reading start, then mirrored by `curve`.
        const from = { x: column, y: b[i]!.y + b[i]!.height / 2 };
        const target = { x: column + between, y: to.y + to.height / 2 };
        return { from: benefit.id, to: to.key, path: curve(from, target, width, dir) };
      }),
  );
  return { width, height: round(height), benefits: b, deliverables: d, links };
}
