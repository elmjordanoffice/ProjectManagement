/**
 * A bar in parts (docs/design-system.md section 14.4, register visuals): one stacked bar per subject,
 * like the work bar, its parts square where they meet with a 2 px gap in the card's colour so they are
 * told apart without colour, each labelled directly. The change log draws its requests by status this
 * way, neutral throughout: the parts alternate ink and muted ink so neighbours read apart, and each
 * carries its word and count.
 */
import { round } from './geometry';
import { barRadius, MARK, type Dir, type Role } from './sizes';
import { proportionalWidths } from './workBar';

export interface PartInput<K extends string> {
  key: K;
  count: number;
  role: Role;
}

export interface PlacedPart<K extends string> extends PartInput<K> {
  /** Physical start and width, mirrored for right to left. */
  x: number;
  width: number;
}

export interface PartsBarLayout<K extends string> {
  width: number;
  thickness: number;
  radius: number;
  parts: PlacedPart<K>[];
  total: number;
}

/** Parts in the order given, from the reading start; a part with nothing in it is left out. */
export function layoutPartsBar<K extends string>({
  parts,
  width,
  thickness,
  min = thickness,
  dir = 'ltr',
}: {
  parts: readonly PartInput<K>[];
  width: number;
  thickness: number;
  /** The narrowest a part that holds something may be. */
  min?: number;
  dir?: Dir;
}): PartsBarLayout<K> {
  const live = parts.filter((p) => p.count > 0);
  const available = Math.max(0, width - MARK.gap * Math.max(0, live.length - 1));
  const widths = proportionalWidths(
    live.map((p) => p.count),
    available,
    min,
  );
  let cursor = 0;
  const placed = live.map((p, i): PlacedPart<K> => {
    const w = widths[i] ?? 0;
    const x = cursor;
    cursor += w + MARK.gap;
    return { ...p, x: round(dir === 'rtl' ? width - x - w : x), width: round(w) };
  });
  return { width, thickness, radius: barRadius(thickness), parts: placed, total: live.reduce((a, p) => a + p.count, 0) };
}
