/** What a press of the older parts does (docs/design-system.md section 7). Everything else moves by `movement`. */
export const motion = {
  /** Timed by its duration, so it can be interrupted. */
  quick: { duration: 150 },
  pressScale: 0.97,
} as const;
