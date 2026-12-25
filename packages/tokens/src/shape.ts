/** 4-point spacing grid. */
export const space = { 0: 0, 0.5: 2, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;

export const radius = { xs: 6, s: 10, m: 16, l: 22, xl: 28, pill: 999 } as const;

/**
 * Corners are drawn as continuous curves (squircles) where the platform can; React Native draws
 * them on iOS. Browsers draw no continuous corner yet, so the web keeps the rounded corner at the
 * same radius. Spread it beside a radius: `{ borderRadius: radius.l, ...corner }`.
 */
export const corner = { borderCurve: 'continuous' } as const;

export const layout = {
  phoneMax: 699,
  tabletMax: 1099,
} as const;

export type LayoutClass = 'phone' | 'tablet' | 'desktop';

export function layoutClass(width: number): LayoutClass {
  if (width <= layout.phoneMax) return 'phone';
  if (width <= layout.tabletMax) return 'tablet';
  return 'desktop';
}
