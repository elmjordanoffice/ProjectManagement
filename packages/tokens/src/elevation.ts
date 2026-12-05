import type { Appearance } from './color';

export type ElevationLevel = 0 | 1 | 2 | 3 | 4;

/** CSS box-shadow strings per level (react-native-web passes them through; native maps them to boxShadow). */
const lightShadows: Record<ElevationLevel, string> = {
  0: 'none',
  1: '0 1px 2px rgba(29,29,31,0.06), 0 1px 1px rgba(29,29,31,0.04)',
  2: '0 1px 3px rgba(29,29,31,0.08), 0 6px 16px rgba(29,29,31,0.08)',
  3: '0 2px 6px rgba(29,29,31,0.08), 0 16px 40px rgba(29,29,31,0.14)',
  4: '0 4px 12px rgba(29,29,31,0.10), 0 28px 72px rgba(29,29,31,0.20)',
};

const darkShadows: Record<ElevationLevel, string> = {
  0: 'none',
  1: 'none',
  2: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.5)',
  3: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 8px 24px rgba(0,0,0,0.5)',
  4: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 64px rgba(0,0,0,0.6)',
};

export function shadow(level: ElevationLevel, appearance: Appearance): string {
  return appearance === 'dark' ? darkShadows[level] : lightShadows[level];
}

/** Almodeer glass for web and Android (docs/design-system.md section 6.2). */
export const glass = {
  blur: 24,
  saturate: 180,
  tint: { light: 'rgba(255,255,255,0.72)', dark: 'rgba(30,30,32,0.72)' },
  edge: {
    light: 'inset 0 0.5px 0 rgba(255,255,255,0.7), 0 0 0 0.5px rgba(29,29,31,0.08)',
    dark: 'inset 0 0.5px 0 rgba(255,255,255,0.12), 0 0 0 0.5px rgba(0,0,0,0.4)',
  },
} as const;
