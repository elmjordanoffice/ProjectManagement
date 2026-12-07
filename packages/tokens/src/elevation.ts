import type { Appearance } from './color';

/**
 * docs/design-system.md section 6.1: content sits at level 0 or 1, controls that float on glass at
 * 2 or 3, the command palette at 4. Nothing else casts a shadow.
 */
export type ElevationLevel = 0 | 1 | 2 | 3 | 4;

/** CSS box-shadow strings per level (react-native-web passes them through; native maps them to boxShadow). */
const lightShadows: Record<ElevationLevel, string> = {
  0: 'none',
  1: '0 1px 2px rgba(29,29,31,0.04), 0 6px 18px rgba(29,29,31,0.06)',
  2: '0 1px 3px rgba(29,29,31,0.08), 0 6px 16px rgba(29,29,31,0.08)',
  3: '0 2px 6px rgba(29,29,31,0.08), 0 16px 40px rgba(29,29,31,0.14)',
  4: '0 4px 12px rgba(29,29,31,0.10), 0 28px 72px rgba(29,29,31,0.20)',
};

const darkShadows: Record<ElevationLevel, string> = {
  0: 'none',
  1: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.35)',
  2: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.5)',
  3: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 8px 24px rgba(0,0,0,0.5)',
  4: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 64px rgba(0,0,0,0.6)',
};

export function shadow(level: ElevationLevel, appearance: Appearance): string {
  return appearance === 'dark' ? darkShadows[level] : lightShadows[level];
}

/**
 * Almodeer glass for web and Android (docs/design-system.md section 6.2). Menus and the command
 * palette open over the page, the ink spotlight included, so the tint is thick enough for muted
 * text to pass 4.5:1 over the darkest (light) or brightest (dark) thing beneath it.
 */
export const glass = {
  blur: 24,
  saturate: 180,
  tint: { light: 'rgba(255,255,255,0.88)', dark: 'rgba(30,30,32,0.93)' },
  edge: {
    light: 'inset 0 0.5px 0 rgba(255,255,255,0.7), 0 0 0 0.5px rgba(29,29,31,0.08)',
    dark: 'inset 0 0.5px 0 rgba(255,255,255,0.12), 0 0 0 0.5px rgba(0,0,0,0.4)',
  },
} as const;

/**
 * Floating glass for the navigation layer that sits apart from the window edge (the sidebar, the
 * Deputy panel, the tab bar). Thicker than menu glass, because more content passes beneath it.
 */
export const floatingGlass = {
  blur: 40,
  saturate: 180,
  tint: { light: 'rgba(255,255,255,0.62)', dark: 'rgba(28,28,30,0.62)' },
  edge: {
    light: 'inset 0 1px 0 rgba(255,255,255,0.85), 0 0 0 0.5px rgba(29,29,31,0.10)',
    dark: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 0 0 0.5px rgba(255,255,255,0.09)',
  },
} as const;

/** A card on the canvas: level 1 at rest, lifted under the pointer. */
export function cardShadow(appearance: Appearance, raised = false): string {
  if (!raised) return shadow(1, appearance);
  return appearance === 'dark' ? 'inset 0 1px 0 rgba(255,255,255,0.07), 0 18px 40px rgba(0,0,0,0.55)' : '0 2px 6px rgba(29,29,31,0.06), 0 18px 40px rgba(29,29,31,0.12)';
}
