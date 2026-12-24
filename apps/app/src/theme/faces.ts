import { useFonts } from 'expo-font';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { Inter_300Light } from '@expo-google-fonts/inter/300Light';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import type { Locale } from '@almodeer/i18n';
import type { ArabicFace, LatinFace } from './fonts';

const faces = {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
} satisfies Record<LatinFace | ArabicFace, number>;

/**
 * Whether the letters are here. The app shows its launch picture until they are, so no words are ever drawn in one face
 * and then another. One that can't be loaded leaves the words to the system's face rather than keeping the app shut.
 *
 * An app carries its letters with it, so it reads every one at the start. The two bold ones are for the last older pages.
 */
export function useLetters(_locale: Locale): boolean {
  const [here, error] = useFonts({ ...faces, IBMPlexSansArabic_700Bold, Inter_700Bold });
  return here || error !== null;
}
