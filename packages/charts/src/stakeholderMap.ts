/**
 * The stakeholder map (docs/design-system.md section 14.4): influence by interest as four quarters.
 * Influence rises upward and interest grows in the reading direction, so Manage closely is the top
 * quarter on the end side. The register rates three levels; inside a quarter a person rated medium
 * sits nearer the dividing line than one rated low, so the map still shows the medium ratings.
 * People at the same place sit side by side, and those that do not fit become one "+n" dot.
 */
import { round } from './geometry';
import type { Dir } from './sizes';

export type StakeLevel = 'low' | 'medium' | 'high';
export type QuarterKey = 'manage_closely' | 'keep_satisfied' | 'keep_informed' | 'watch';

export interface StakeholderInput {
  id: string;
  influence: StakeLevel;
  interest: StakeLevel;
}

export interface PlacedStakeholder {
  id: string;
  cx: number;
  cy: number;
}

export interface MoreDot {
  /** The people the dot stands for. */
  ids: string[];
  cx: number;
  cy: number;
}

export interface StakeholderMapLayout {
  size: number;
  quarters: { key: QuarterKey; x: number; y: number; width: number; height: number }[];
  people: PlacedStakeholder[];
  more: MoreDot[];
  /** The dividing lines, at the middle of each axis. */
  mid: number;
}

/** Where a level sits along an axis, as a share of the whole from the low end. */
function along(level: StakeLevel): number {
  // High sits in the middle of the far half; medium near the line, low further from it.
  return level === 'high' ? 0.75 : level === 'medium' ? 0.38 : 0.15;
}

export function quarterOf(influence: StakeLevel, interest: StakeLevel): QuarterKey {
  if (influence === 'high') return interest === 'high' ? 'manage_closely' : 'keep_satisfied';
  return interest === 'high' ? 'keep_informed' : 'watch';
}

export function layoutStakeholderMap({ people, size, dot, dir = 'ltr' }: { people: readonly StakeholderInput[]; size: number; dot: number; dir?: Dir }): StakeholderMapLayout {
  const half = size / 2;
  const end = (share: number) => (dir === 'rtl' ? size * (1 - share) : size * share);
  const startX = dir === 'rtl' ? half : 0;
  const endX = dir === 'rtl' ? 0 : half;
  const quarters = [
    { key: 'keep_satisfied' as const, x: startX, y: 0, width: half, height: half },
    { key: 'manage_closely' as const, x: endX, y: 0, width: half, height: half },
    { key: 'watch' as const, x: startX, y: half, width: half, height: half },
    { key: 'keep_informed' as const, x: endX, y: half, width: half, height: half },
  ];
  const groups = new Map<string, StakeholderInput[]>();
  for (const p of people) {
    const key = `${p.influence}:${p.interest}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const placed: PlacedStakeholder[] = [];
  const more: MoreDot[] = [];
  const step = dot + 4;
  // As many dots as fit across a quarter, less a margin, in one row; the rest become "+n".
  const perRow = Math.max(1, Math.floor((half - 8) / step));
  for (const group of groups.values()) {
    const { influence, interest } = group[0]!;
    const cx = end(along(interest));
    const cy = size * (1 - along(influence));
    const shown = group.length > perRow ? group.slice(0, perRow - 1) : group;
    const n = shown.length + (group.length > perRow ? 1 : 0);
    const first = cx - ((n - 1) * step) / 2;
    // Kept inside the quarter whatever the count.
    const q = quarters.find((x) => x.key === quarterOf(influence, interest))!;
    const lo = q.x + dot / 2 + 2;
    const hi = q.x + q.width - dot / 2 - 2 - (n - 1) * step;
    const startAt = Math.min(Math.max(first, lo), Math.max(lo, hi));
    // Slots from the left; people fill them in reading order, and "+n" takes the last one.
    const slot = (i: number) => round(dir === 'rtl' ? startAt + (n - 1 - i) * step : startAt + i * step);
    shown.forEach((p, i) => placed.push({ id: p.id, cx: slot(i), cy: round(cy) }));
    if (group.length > perRow) more.push({ ids: group.slice(perRow - 1).map((p) => p.id), cx: slot(n - 1), cy: round(cy) });
  }
  return { size, quarters, people: placed, more, mid: half };
}
