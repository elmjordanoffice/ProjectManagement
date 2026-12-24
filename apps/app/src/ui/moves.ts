/**
 * The arithmetic of the moves the redesign names (docs/design-system.md section 7), apart from any
 * animation library so it can be tested: a ring filling from its last value. A card opening into its page
 * comes with the native app (docs/redesign.md section 6).
 */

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
