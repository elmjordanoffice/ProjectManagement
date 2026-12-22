/**
 * The arithmetic of the moves the redesign names (docs/design-system.md section 7), apart from any
 * animation library so it can be tested: a ring filling from its last value and a marker sliding
 * along its track. A card opening into its page comes with the native app (docs/redesign.md
 * section 6). The functions marked as worklets also run on the UI thread, inside animated styles.
 */

/** A rectangle in window coordinates, as measureInWindow gives it. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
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

/** Where a track's marker first stood, and whether the person has moved along the track since. */
export interface MarkerPath {
  start: string | null;
  moved: boolean;
}

/**
 * The marker's path once `place` is current. The first real place is where it starts, and only another
 * real place after it is a move: null is no place, as while the sidebar is unfolded and draws no rail.
 */
export function markerPath(was: MarkerPath, place: string | null): MarkerPath {
  if (place === null || was.moved) return was;
  if (was.start === null) return { start: place, moved: false };
  return place === was.start ? was : { ...was, moved: true };
}
