import { Platform } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import type { FigureWeight, StyleWeight } from '@almodeer/tokens';

/**
 * The letters of the new look: Inter for Latin and IBM Plex Sans Arabic for Arabic, on every platform and at every
 * size. Where they come from is in faces.ts for the apps and faces.web.ts for a browser.
 */
export type LatinFace = 'Inter_300Light' | 'Inter_400Regular' | 'Inter_500Medium' | 'Inter_600SemiBold';
export type ArabicFace = 'IBMPlexSansArabic_400Regular' | 'IBMPlexSansArabic_500Medium' | 'IBMPlexSansArabic_600SemiBold';

const FAMILY: Record<Locale, Record<StyleWeight, LatinFace | ArabicFace>> = {
  en: { '400': 'Inter_400Regular', '500': 'Inter_500Medium', '600': 'Inter_600SemiBold' },
  ar: { '400': 'IBMPlexSansArabic_400Regular', '500': 'IBMPlexSansArabic_500Medium', '600': 'IBMPlexSansArabic_600SemiBold' },
};

/**
 * The family for a script and weight. Each weight is a file of its own, so a style never asks for a `fontWeight`
 * beside it. A browser also gets the other script's letters to fall back on, for words nobody could take apart, such
 * as those being typed into a field.
 */
export function lookFamily(script: Locale, weight: StyleWeight): string {
  const own = FAMILY[script][weight];
  return Platform.OS === 'web' ? `${own}, ${FAMILY[script === 'ar' ? 'en' : 'ar'][weight]}, sans-serif` : own;
}

const FIGURES: Record<FigureWeight, LatinFace> = { '300': 'Inter_300Light', '400': 'Inter_400Regular', '500': 'Inter_500Medium' };

/** The family of a tile's figure. Both languages write their figures in Inter, and a large one may be lighter than any words. */
export const figureFamily = (weight: FigureWeight): string => FIGURES[weight];
