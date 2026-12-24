/** Springs defined by duration and damping ratio, so they can be interrupted (docs/design-system.md section 7). */
const standard = { duration: 250, dampingRatio: 1 } as const;

export const motion = {
  press: { duration: 100 },
  quick: { duration: 150, dampingRatio: 1 },
  standard,
  emphasised: { duration: 350, dampingRatio: 0.85 },
  /** Reduced motion: a short cross-fade replaces movement. */
  reducedFade: { duration: 150 },
  pressScale: 0.97,
  /**
   * The moves the redesign names (docs/redesign.md section 1). Under reduced motion each becomes
   * `reducedFade`. Another, a card opening into its page, comes with the native app (section 6).
   */
  moves: {
    /** A ring fills from the value the person last saw (section 14.5). */
    ringFill: standard,
  },
} as const;
