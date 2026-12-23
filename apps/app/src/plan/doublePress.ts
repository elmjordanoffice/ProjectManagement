/**
 * A double click on a cell of the plan's grid opens it for editing. Two presses on the same cell count as
 * one double click when they happened within `DOUBLE_MS` of each other, by the time each event carries:
 * the work the first press starts (selecting the row draws the grid again) can hold back the second
 * press's handler on a slow device, and the person still clicked twice quickly.
 */
export const DOUBLE_MS = 350;

/** The last press on a cell: which cell, and when it happened. */
export type LastPress = { key: string; at: number } | null;

/** When a press happened: the event's own time, or now for a press with no event. */
export function pressedAt(event?: { timeStamp?: number }): number {
  const at = event?.timeStamp;
  return typeof at === 'number' && Number.isFinite(at) && at > 0 ? at : Date.now();
}

/** Whether a press on a cell at a time completes a double click begun by the last press. */
export function isDoublePress(last: LastPress, key: string, at: number): boolean {
  if (!last || last.key !== key) return false;
  const gap = at - last.at;
  return gap >= 0 && gap < DOUBLE_MS;
}
