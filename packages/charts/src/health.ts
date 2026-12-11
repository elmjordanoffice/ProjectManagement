/**
 * The seven health rings (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section
 * 5.1): one ring per domain, one segment per check. A fine check is ink, one that needs attention
 * amber, one late or over red, and one with no data a dashed outline. No ring is a score. Rings are
 * sized from the width they get: up to 64 on a phone, as many to a row as fit (four at 390, three at
 * 320); up to 72 in one row on a tablet; up to 96 in one row on desktop. Never below 44.
 */
import { layoutRing, type RingLayout } from './ring';
import { round } from './geometry';
import { MARK, type Dir, type Drawing, type Role } from './sizes';

export type CheckMark = 'fine' | 'attention' | 'late' | 'no_data';

/** Each check's mark: its colour role, and whether it is drawn as a dashed outline. */
export const CHECK_MARK: Readonly<Record<CheckMark, { role: Role; dashed: boolean }>> = {
  fine: { role: 'ink', dashed: false },
  attention: { role: 'amber', dashed: false },
  late: { role: 'red', dashed: false },
  no_data: { role: 'inkMuted', dashed: true },
};

const TARGET: Readonly<Record<Drawing, number>> = { phone: 64, tablet: 72, desktop: 96 };

/** The narrowest column a ring and the words under it take on a phone. */
const PHONE_COLUMN = 76;

export interface PlacedHealthRing {
  index: number;
  /** The column's physical start and width, and the row's top. */
  x: number;
  width: number;
  y: number;
  ring: RingLayout;
}

export interface HealthRingsLayout {
  size: number;
  columns: number;
  rows: number;
  /** The words under each ring take this much room in its row. */
  labelHeight: number;
  height: number;
  rings: PlacedHealthRing[];
}

/**
 * The rings in rows, in the reading direction. `checks` is each ring's number of checks; a ring
 * with no check draws nothing. `labelHeight` is the room the words under a ring need.
 */
export function layoutHealthRings({ checks, width, drawing, labelHeight, dir = 'ltr', gap = 12 }: { checks: readonly number[]; width: number; drawing: Drawing; labelHeight: number; dir?: Dir; gap?: number }): HealthRingsLayout {
  const count = checks.length;
  const columns = Math.max(1, drawing === 'phone' ? Math.min(count, Math.floor(width / PHONE_COLUMN)) : count);
  const column = width / columns;
  const size = Math.max(MARK.minTarget, Math.min(TARGET[drawing], Math.floor(column - 8)));
  const rows = Math.ceil(count / columns);
  const rowHeight = size + MARK.labelLine + labelHeight;
  const rings = checks.map((total, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const start = col * column;
    return {
      index,
      x: round(dir === 'rtl' ? width - start - column : start),
      width: round(column),
      y: row * (rowHeight + gap),
      ring: layoutRing({ total, filled: 0, size, dir }),
    };
  });
  return { size, columns, rows, labelHeight, height: rows * rowHeight + (rows - 1) * gap, rings };
}
