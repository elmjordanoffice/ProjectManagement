/**
 * Where a drag on a pointer lands (docs/delivery-and-agile.md sections 6.2 and 9.3): a backlog row's
 * new place in its group, and a board card's new column. Kept apart from the gestures (drag.ts) so it
 * can be checked on its own.
 */

/** A box measured in its list or its row, for finding where a drag would land. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The place in a list a row dragged from `from` by `dy` lands on: the row whose middle is nearest to the dragged row's middle. */
export function landingIndex(boxes: readonly (Box | undefined)[], from: number, dy: number): number {
  const own = boxes[from];
  if (!own) return from;
  const middle = own.y + own.height / 2 + dy;
  let best = from;
  let distance = Infinity;
  boxes.forEach((b, i) => {
    if (!b) return;
    const d = Math.abs(b.y + b.height / 2 - middle);
    if (d < distance) {
      distance = d;
      best = i;
    }
  });
  return best;
}

/** The column a card dragged from a point lands in: the one whose span holds the point, or none beyond the board's edges. */
export function landingColumn<T extends { id: string }>(columns: readonly T[], boxes: ReadonlyMap<string, Box>, x: number): T | null {
  return columns.find((c) => {
    const b = boxes.get(c.id);
    return !!b && x >= b.x && x <= b.x + b.width;
  }) ?? null;
}
