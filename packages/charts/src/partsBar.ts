/**
 * A bar in parts (docs/design-system.md section 14.4, register visuals): one stacked bar per subject,
 * like the work bar, its parts square where they meet with a 2 px gap in the card's colour so they are
 * told apart without colour, each labelled directly. The change log draws its requests by status this
 * way, neutral throughout, each status in the role of what it did to the contract (CHANGE_PART_ROLE),
 * and each part carries its word and count.
 */
import { round } from './geometry';
import { barRadius, MARK, type Dir, type Role } from './sizes';
import { proportionalWidths } from './workBar';

/**
 * The change log's parts (docs/design-system.md section 14.4), by what each status did to the contract:
 * a signed change is measured work, in ink; a request settled with the contract as it stands (in scope,
 * or a change declined or withdrawn) is what the work is measured against, in muted ink; and a request
 * not settled yet (being assessed, waiting for the client, a change drafted or sent) is what remains,
 * in fill. So two statuses share a fill only when they mean the same for the contract, and the word on
 * each part says which status it is.
 */
export const CHANGE_PART_ROLE = {
  assessing: 'fill',
  in_scope: 'inkMuted',
  waiting: 'fill',
  drafted: 'fill',
  sent: 'fill',
  signed: 'ink',
  declined: 'inkMuted',
  withdrawn: 'inkMuted',
} as const satisfies Record<string, Role>;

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
