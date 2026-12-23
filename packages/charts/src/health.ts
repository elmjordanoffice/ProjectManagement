/**
 * The seven health rings (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section
 * 5.1): one ring per domain, one segment per check. A fine check is ink, one that needs attention
 * amber, one late or over red, and one with no data a dashed outline. No ring is a score. Rings are
 * sized from the width they get: up to 64 on a phone, as many to a row as fit (four at 390, three at
 * 320); up to 72 in one row on a tablet; up to 96 in one row on desktop. Never below 44. The words
 * under each ring wrap inside its own column, with a gap between columns so neighbours never touch,
 * and each row is as tall as its own tallest words.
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

/** The room kept between the words of neighbouring rings. */
export const RING_LABEL_GAP = 12;

export interface PlacedHealthRing {
  index: number;
  /** The column's physical start and width, and the row's top. */
  x: number;
  width: number;
  y: number;
  /** The words under the ring: their physical start and width inside the column, and their top. */
  label: { x: number; width: number; y: number };
  ring: RingLayout;
}

export interface HealthRingsLayout {
  size: number;
  columns: number;
  rows: number;
  /** Each row's height: the ring, the room under it and its tallest words. */
  rowHeights: number[];
  height: number;
  rings: PlacedHealthRing[];
}

/** How many rings to a row, and the width of each one's column, for the width the rings get. */
export function healthRingColumns(count: number, width: number, drawing: Drawing): { columns: number; column: number } {
  const columns = Math.max(1, drawing === 'phone' ? Math.min(count, Math.floor(width / PHONE_COLUMN)) : count);
  return { columns, column: width / columns };
}

/**
 * The rings in rows, in the reading direction. `checks` is each ring's number of checks; a ring
 * with no check draws nothing. `labelHeights` is the room the words under each ring need, and
 * `labelWidths` how wide each ring's words are drawn: the column less the gap between columns, or
 * wider where one word of a name needs it, centred on the ring.
 */
export function layoutHealthRings({
  checks,
  width,
  drawing,
  labelHeights,
  labelWidths = [],
  dir = 'ltr',
  gap = 12,
}: {
  checks: readonly number[];
  width: number;
  drawing: Drawing;
  labelHeights: readonly number[];
  labelWidths?: readonly number[];
  dir?: Dir;
  gap?: number;
}): HealthRingsLayout {
  const count = checks.length;
  const { columns, column } = healthRingColumns(count, width, drawing);
  const size = Math.max(MARK.minTarget, Math.min(TARGET[drawing], Math.floor(column - 8)));
  const rows = Math.ceil(count / columns);
  const rowHeights = Array.from({ length: rows }, (_, row) => size + MARK.labelLine + Math.max(0, ...labelHeights.slice(row * columns, (row + 1) * columns)));
  const rowTop = (row: number) => rowHeights.slice(0, row).reduce((y, h) => y + h + gap, 0);
  const rings = checks.map((total, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const start = dir === 'rtl' ? width - col * column - column : col * column;
    const labelWidth = Math.max(column - RING_LABEL_GAP, labelWidths[index] ?? 0);
    return {
      index,
      x: round(start),
      width: round(column),
      y: rowTop(row),
      label: { x: round(start + (column - labelWidth) / 2), width: round(labelWidth), y: rowTop(row) + size + MARK.labelLine },
      ring: layoutRing({ total, filled: 0, size, dir }),
    };
  });
  return { size, columns, rows, rowHeights, height: rowTop(rows - 1) + rowHeights[rows - 1]!, rings };
}
