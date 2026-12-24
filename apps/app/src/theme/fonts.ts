import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { Inter_300Light } from '@expo-google-fonts/inter/300Light';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Platform } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import type { FigureWeight, StyleWeight } from '@almodeer/tokens';

/**
 * The letters of the new look: Inter for Latin and IBM Plex Sans Arabic for Arabic, on every platform and at every
 * size. The app shows its launch picture until they are here, so no words are ever drawn in one face and then another.
 */
export const lookFonts = {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
};

type FontName = keyof typeof lookFonts;

const FAMILY: Record<Locale, Record<StyleWeight, FontName>> = {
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

const FIGURES: Record<FigureWeight, FontName> = { '300': 'Inter_300Light', '400': 'Inter_400Regular', '500': 'Inter_500Medium' };

/** The family of a tile's figure. Both languages write their figures in Inter, and a large one may be lighter than any words. */
export const figureFamily = (weight: FigureWeight): string => FIGURES[weight];
