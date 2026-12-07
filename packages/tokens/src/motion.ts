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
  /** The three moves the redesign names (docs/redesign.md section 1). Under reduced motion each becomes `reducedFade`. */
  moves: {
    /**
     * A card opens into its page: the page grows from the card's place. Damped without overshoot,
     * because a page that grew past the window would show its edges.
     */
    cardOpen: { duration: 350, dampingRatio: 1 },
    /** A ring fills from the value the person last saw (section 14.5). */
    ringFill: standard,
    /** A marker slides along its track to the current place: the chosen segment, tab or page. */
    markerSlide: standard,
  },
} as const;
