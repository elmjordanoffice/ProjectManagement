/** Springs defined by duration and damping ratio, so they can be interrupted (docs/design-system.md section 7). */
export const motion = {
  press: { duration: 100 },
  quick: { duration: 150, dampingRatio: 1 },
  standard: { duration: 250, dampingRatio: 1 },
  emphasised: { duration: 350, dampingRatio: 0.85 },
  /** Reduced motion: a short cross-fade replaces movement. */
  reducedFade: { duration: 150 },
  pressScale: 0.97,
} as const;
