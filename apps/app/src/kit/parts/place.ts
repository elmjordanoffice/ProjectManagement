/** Where something that opens beside a control stands: a menu, a document's own words. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** From the window's reading side, and from its top. */
export interface Place {
  start: number;
  top: number;
  /** What is left for it before the window ends; past this it scrolls. */
  most: number;
}

/** Between the control and what it opened. */
const GAP = 6;
/** Between it and the window's edges. */
const EDGE = 12;

/**
 * Under its control and from the same edge; over it where there is no room under. It is never past the window, and
 * where neither side holds all of it, it takes the larger one and scrolls.
 */
export function placeBeside(anchor: Box, size: { width: number; height: number }, window: { width: number; height: number }, rtl: boolean): Place {
  const from = rtl ? window.width - anchor.x - anchor.width : anchor.x;
  const start = Math.max(EDGE, Math.min(from, window.width - size.width - EDGE));
  const under = window.height - EDGE - (anchor.y + anchor.height + GAP);
  const over = anchor.y - GAP - EDGE;
  const below = size.height <= under || under >= over;
  const most = Math.max(0, below ? under : over);
  return { start, top: below ? anchor.y + anchor.height + GAP : anchor.y - GAP - Math.min(size.height, most), most };
}
