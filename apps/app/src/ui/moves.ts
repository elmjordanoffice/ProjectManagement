/**
 * The arithmetic of the three moves the redesign names (docs/design-system.md section 7), apart from
 * any animation library so it can be tested. The functions marked as worklets also run on the UI
 * thread, inside animated styles.
 */

/** A rectangle in window coordinates, as measureInWindow gives it. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A transform about the centre of what it moves. */
export interface Grow {
  translateX: number;
  translateY: number;
  scaleX: number;
  scaleY: number;
}

export const IN_PLACE: Grow = { translateX: 0, translateY: 0, scaleX: 1, scaleY: 1 };

/**
 * Where a page starts when it opens from a card: moved to the card's centre and scaled to its size.
 * Window coordinates do not mirror, so a card on the left of an Arabic page grows from the left, as
 * it should. A rectangle with no size gives no move, so the page is drawn in place.
 */
export function growFrom(card: Rect, page: Rect): Grow {
  if (card.width <= 0 || card.height <= 0 || page.width <= 0 || page.height <= 0) return IN_PLACE;
  return {
    translateX: card.x + card.width / 2 - (page.x + page.width / 2),
    translateY: card.y + card.height / 2 - (page.y + page.height / 2),
    scaleX: card.width / page.width,
    scaleY: card.height / page.height,
  };
}

/** The page's transform part of the way from the card (`progress` 0) to its own place (1). */
export function growAt(from: Grow, progress: number): Grow {
  'worklet';
  const mix = (start: number, end: number) => start + (end - start) * progress;
  return {
    translateX: mix(from.translateX, 0),
    translateY: mix(from.translateY, 0),
    scaleX: mix(from.scaleX, 1),
    scaleY: mix(from.scaleY, 1),
  };
}

/** A share kept between none and all, so a ring never draws past its ends. */
export function share(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/**
 * Where a ring starts: at the value the person last saw, so it fills from there to the current one;
 * where no earlier value is known, at the current value, drawn in place, since filling from nothing
 * would show a change that did not happen (section 14.5).
 */
export function ringStart(current: number, lastSeen?: number | null): number {
  return share(lastSeen ?? current);
}

/** A marker's place along its track: how far its target sits from the track's start edge, and how long it is. */
export interface Span {
  offset: number;
  length: number;
}

/**
 * The span of a laid-out child along its track. onLayout measures from the left edge in either
 * direction, so across a right-to-left track the offset is taken from the right edge, its start.
 */
export function spanFromStart(child: Rect, trackLength: number, axis: 'x' | 'y', rtl: boolean): Span {
  if (axis === 'y') return { offset: child.y, length: child.height };
  return { offset: rtl ? trackLength - child.x - child.width : child.x, length: child.width };
}

/** How far to translate a marker that sits at its track's start edge so that it reaches `offset`. */
export function shiftAlong(offset: number, axis: 'x' | 'y', rtl: boolean): number {
  'worklet';
  return axis === 'x' && rtl ? -offset : offset;
}
