/** Eight sizes per script (docs/design-system.md section 4.2). */
export type TextStyleName = 'display' | 'largeTitle' | 'title1' | 'title2' | 'headline' | 'body' | 'footnote' | 'caption';

export interface TextStyle {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  /** Latin only, in em. Arabic is never tracked. */
  tracking: number;
}

export const latin: Record<TextStyleName, TextStyle> = {
  display: { fontSize: 44, lineHeight: 50, fontWeight: '700', tracking: -0.03 },
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', tracking: -0.02 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', tracking: -0.02 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '600', tracking: -0.01 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', tracking: 0 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400', tracking: 0 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', tracking: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', tracking: 0 },
};

export const arabic: Record<TextStyleName, TextStyle> = {
  display: { fontSize: 40, lineHeight: 60, fontWeight: '700', tracking: 0 },
  largeTitle: { fontSize: 34, lineHeight: 50, fontWeight: '600', tracking: 0 },
  title1: { fontSize: 28, lineHeight: 42, fontWeight: '600', tracking: 0 },
  title2: { fontSize: 22, lineHeight: 34, fontWeight: '600', tracking: 0 },
  headline: { fontSize: 18, lineHeight: 28, fontWeight: '600', tracking: 0 },
  body: { fontSize: 16, lineHeight: 27, fontWeight: '400', tracking: 0 },
  footnote: { fontSize: 14, lineHeight: 22, fontWeight: '400', tracking: 0 },
  caption: { fontSize: 12, lineHeight: 19, fontWeight: '500', tracking: 0 },
};

/** Body text on phones uses the headline size at regular weight. */
export const phoneBody = {
  latin: { fontSize: 17, lineHeight: 24, fontWeight: '400', tracking: 0 } satisfies TextStyle,
  arabic: { fontSize: 18, lineHeight: 30, fontWeight: '400', tracking: 0 } satisfies TextStyle,
};

export const fontFamily = {
  /** Web: each platform's own face. Native: undefined means the system font. */
  systemWeb: '-apple-system, system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  arabic: 'IBM Plex Sans Arabic',
  display: 'Inter',
} as const;

/** Maximum scale for fixed chrome (tab labels, badges). Content text scales without limit. */
export const CHROME_MAX_FONT_SCALE = 1.3;
