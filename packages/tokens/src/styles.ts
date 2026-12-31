import type { LayoutClass } from './shape';

/**
 * The six type styles of the house style, section 4. Latin is Inter and Arabic is IBM Plex Sans Arabic,
 * on every platform. Nothing a person reads is under 13, and nothing is heavier than 600.
 */
export type StyleName = 'lead' | 'title' | 'name' | 'body' | 'note' | 'small';
export type StyleWeight = '400' | '500' | '600';
/** Size, line height, and tracking in em. Arabic is never tracked. */
type Metrics = readonly [size: number, line: number, tracking: number];
type Script = 'en' | 'ar';

interface StyleSpec extends Record<Script, Record<LayoutClass, Metrics>> {
  weight: StyleWeight;
  /**
   * The most the style grows when the reader asks for larger text. What is already large grows less, so a
   * headline keeps its two lines. Without it the style grows as far as asked.
   */
  grows?: number;
}

export const typeStyles: Record<StyleName, StyleSpec> = {
  lead: { weight: '600', grows: 1.3, en: { desktop: [60, 64, -0.042], tablet: [48, 52, -0.04], phone: [34, 38, -0.036] }, ar: { desktop: [68, 96, 0], tablet: [52, 74, 0], phone: [36, 52, 0] } },
  title: { weight: '600', grows: 1.6, en: { desktop: [28, 34, -0.022], tablet: [26, 32, -0.022], phone: [24, 30, -0.02] }, ar: { desktop: [28, 42, 0], tablet: [26, 40, 0], phone: [24, 36, 0] } },
  name: { weight: '600', en: { desktop: [20, 27, -0.013], tablet: [19, 26, -0.012], phone: [18, 24, -0.011] }, ar: { desktop: [20, 32, 0], tablet: [19, 31, 0], phone: [18, 29, 0] } },
  body: { weight: '400', en: { desktop: [16, 24, -0.005], tablet: [16, 24, -0.005], phone: [16, 23, -0.005] }, ar: { desktop: [16, 28, 0], tablet: [16, 28, 0], phone: [16, 27, 0] } },
  note: { weight: '400', en: { desktop: [14, 20, 0], tablet: [14, 20, 0], phone: [14, 20, 0] }, ar: { desktop: [14, 23, 0], tablet: [14, 23, 0], phone: [14, 23, 0] } },
  small: { weight: '500', en: { desktop: [13, 18, 0], tablet: [13, 18, 0], phone: [13, 18, 0] }, ar: { desktop: [13, 21, 0], tablet: [13, 21, 0], phone: [13, 21, 0] } },
};

export interface StyleMetrics {
  size: number;
  line: number;
  tracking: number;
  weight: StyleWeight;
  /** The most it grows with the reader's text size. Undefined is as far as asked. */
  grows: number | undefined;
}

export function styleOf(name: StyleName, script: Script, layout: LayoutClass): StyleMetrics {
  const spec = typeStyles[name];
  const [size, line, tracking] = spec[script][layout];
  return { size, line, tracking, weight: spec.weight, grows: spec.grows };
}

/** How many times its size a style is drawn, for a reader who asks for text `scale` times the usual. */
export function growthOf(name: StyleName, scale: number): number {
  return Math.min(scale, typeStyles[name].grows ?? scale);
}

/**
 * The air Arabic's taller line holds above and below a large thing's letters. Taking it back sets both languages at the
 * same height; a phone's large thing is small enough to keep it.
 */
export function leadAir(script: Script, layout: LayoutClass): number {
  return script === 'ar' && layout !== 'phone' ? 8 : 0;
}

/**
 * From the middle of a line down to the end of its lowest letter, in parts of the letters' size: the dots of a ي at the end of a word
 * (0.45 under what the letters stand on), or a g (0.21). A line's middle stands over that by half of what the font has above it less
 * what it has below (1.085 and 0.415 in Arabic, 0.969 and 0.241 in Inter).
 */
const LOWEST: Record<Script, number> = { ar: 0.785, en: 0.574 };

/** How far the lowest letters reach out under a line of that height. A browser draws them there; a phone draws nothing outside the words' own box, and cut the dots of the ي in a headline. */
export function underLine(script: Script, size: number, line: number): number {
  return Math.max(0, Math.ceil(LOWEST[script] * size - line / 2));
}

/** The lines a record's name may take before it is cut: two, and more when the letters are larger. */
export function recordLines(scale: number): number {
  return scale >= 1.6 ? 4 : scale > 1.15 ? 3 : 2;
}

/** The words of the bars at the window's edges stop growing here. On an iPhone a long press shows them large. */
export const BAR_GROWS = 1.3;
