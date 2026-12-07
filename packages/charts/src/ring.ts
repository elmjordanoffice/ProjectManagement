/**
 * Rings (docs/design-system.md sections 14.2 and 14.4): one measure filling towards a whole, or one
 * segment per item. They start at the top and run clockwise in English and anticlockwise in Arabic.
 */
import { arcPath, clamp, round } from './geometry';
import { MARK, ringStroke, type Dir } from './sizes';

/** Past this many items a ring draws one continuous arc, because segments would be too thin to read. */
export const RING_SEGMENT_LIMIT = 12;

export interface RingSegment {
  index: number;
  /** The arc, starting at its reading-direction start, so a dash along it fills the right way. */
  path: string;
  /** The arc's length, for dashing the filled part along it. */
  length: number;
  /** How much of this segment is filled, 0 to 1. */
  fill: number;
}

export interface RingLayout {
  size: number;
  stroke: number;
  /** Centre and radius of the stroke's middle line. */
  center: number;
  radius: number;
  /** `none` when there is nothing to draw (no items). */
  kind: 'segments' | 'arc' | 'none';
  segments: RingSegment[];
}

function geometry(size: number, stroke: number) {
  const r = (size - stroke) / 2;
  return { center: size / 2, radius: round(r), circumference: 2 * Math.PI * r };
}

/** One continuous ring filled to `share` (0 to 1). */
export function layoutArcRing({ share, size, stroke = ringStroke(size), dir = 'ltr' }: { share: number; size: number; stroke?: number; dir?: Dir }): RingLayout {
  const { center, radius, circumference } = geometry(size, stroke);
  return {
    size,
    stroke,
    center,
    radius,
    kind: 'arc',
    segments: [{ index: 0, path: arcPath(center, center, radius, 0, 360, dir), length: round(circumference), fill: clamp(share, 0, 1) }],
  };
}

/**
 * A ring with one segment per item, the first `filled` in ink. `filled` may be fractional while a
 * ring fills from its last value. Past twelve items it is one arc with the filled share.
 */
export function layoutRing({
  total,
  filled,
  size,
  stroke = ringStroke(size),
  dir = 'ltr',
}: {
  total: number;
  filled: number;
  size: number;
  stroke?: number;
  dir?: Dir;
}): RingLayout {
  const count = Math.max(0, Math.floor(total));
  if (count === 0) {
    const { center, radius } = geometry(size, stroke);
    return { size, stroke, center, radius, kind: 'none', segments: [] };
  }
  if (count > RING_SEGMENT_LIMIT) return layoutArcRing({ share: filled / count, size, stroke, dir });
  const { center, radius, circumference } = geometry(size, stroke);
  const step = 360 / count;
  // Round caps reach half the stroke past each end, so the gap leaves room for both caps and the
  // 2 px that tells segments apart.
  const gap = count > 1 ? ((stroke + MARK.gap) / circumference) * 360 : 0;
  const sweep = Math.max(0.5, step - gap);
  return {
    size,
    stroke,
    center,
    radius,
    kind: 'segments',
    segments: Array.from({ length: count }, (_, i) => {
      const from = i * step + gap / 2;
      return {
        index: i,
        path: arcPath(center, center, radius, from, count === 1 ? from + 360 : from + sweep, dir),
        length: round(count === 1 ? circumference : (circumference * sweep) / 360),
        fill: clamp(filled - i, 0, 1),
      };
    }),
  };
}

/** How full a person's planned week is, as a ring (docs/design-system.md section 14.4, workload). */
export interface WorkloadRing {
  /** Assigned days against capacity, 0 to 1. */
  share: number;
  /** The part past capacity, as a share of capacity, 0 to 1: drawn red over the start of the ring. */
  over: number;
  /** `full` is exactly the working days (neutral, with the word "Full"); `over` has the word "Over". */
  state: 'none' | 'room' | 'full' | 'over';
}

export function workloadRing(assigned: number, capacity: number): WorkloadRing {
  const days = Math.max(0, assigned);
  if (capacity <= 0) return days > 0 ? { share: 1, over: 1, state: 'over' } : { share: 0, over: 0, state: 'none' };
  if (days === 0) return { share: 0, over: 0, state: 'none' };
  if (Math.abs(days - capacity) < 1e-9) return { share: 1, over: 0, state: 'full' };
  if (days > capacity) return { share: 1, over: clamp((days - capacity) / capacity, 0, 1), state: 'over' };
  return { share: days / capacity, over: 0, state: 'room' };
}
