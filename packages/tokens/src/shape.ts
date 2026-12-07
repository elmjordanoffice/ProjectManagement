/** 4-point spacing grid. */
export const space = { 0: 0, 0.5: 2, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;

export const radius = { xs: 6, s: 10, m: 16, l: 22, xl: 28, pill: 999 } as const;

/**
 * Corners are drawn as continuous curves (squircles) where the platform can; React Native draws
 * them on iOS. Browsers draw no continuous corner yet, so the web keeps the rounded corner at the
 * same radius. Spread it beside a radius: `{ borderRadius: radius.l, ...corner }`.
 */
export const corner = { borderCurve: 'continuous' } as const;

/** Concentric corners: an inner radius follows its container's radius minus the inset, never below 4. */
export function concentric(outer: number, inset: number): number {
  return Math.max(4, outer - inset);
}

export const layout = {
  phoneMax: 699,
  tabletMax: 1099,
  sidebarWidth: 260,
  deputyPanelWidth: 360,
  proseMeasure: 760,
  margin: { phone: 16, tablet: 24, desktop: 32 },
  touchTarget: 44,
  pointerTarget: 32,
} as const;

export type LayoutClass = 'phone' | 'tablet' | 'desktop';

export function layoutClass(width: number): LayoutClass {
  if (width <= layout.phoneMax) return 'phone';
  if (width <= layout.tabletMax) return 'tablet';
  return 'desktop';
}
