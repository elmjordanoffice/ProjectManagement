/**
 * The letters a report's paper is set in, the app's own: Inter for Latin words and every figure, IBM Plex Sans Arabic for Arabic
 * words (both under the SIL Open Font License). They come with the server, so a paper is made with nothing fetched and reads the
 * same on every machine, and a PDF carries of them only the letters it uses.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const packages = createRequire(import.meta.url);

/** One face of one of the two families, as the file a document embeds. */
const FILES = {
  latin: { 400: 'inter/400Regular/Inter_400Regular.ttf', 500: 'inter/500Medium/Inter_500Medium.ttf', 600: 'inter/600SemiBold/Inter_600SemiBold.ttf', 700: 'inter/700Bold/Inter_700Bold.ttf' },
  arabic: {
    400: 'ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf',
    500: 'ibm-plex-sans-arabic/500Medium/IBMPlexSansArabic_500Medium.ttf',
    600: 'ibm-plex-sans-arabic/600SemiBold/IBMPlexSansArabic_600SemiBold.ttf',
    700: 'ibm-plex-sans-arabic/700Bold/IBMPlexSansArabic_700Bold.ttf',
  },
} as const;
export type Script = keyof typeof FILES;
export type Weight = keyof (typeof FILES)['latin'];

export const letterFile = (script: Script, weight: Weight): Buffer => readFileSync(packages.resolve(`@expo-google-fonts/${FILES[script][weight]}`));

/** What each family draws: Arabic letters and their marks come from the Arabic face, which has Latin ones too, and all else from Inter. */
const ARABIC_RANGE = 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF';

let faces: string | null = null;

/** Both families for a page the browser prints. */
export function paperFaces(): string {
  faces ??= (['latin', 'arabic'] as const)
    .flatMap((script) =>
      ([400, 500, 600] as const).map(
        (weight) =>
          `@font-face{font-family:'${script === 'latin' ? 'Paper Latin' : 'Paper Arabic'}';font-weight:${weight};src:url(data:font/ttf;base64,${letterFile(script, weight).toString('base64')}) format('truetype')${script === 'arabic' ? `;unicode-range:${ARABIC_RANGE}` : ''}}`,
      ),
    )
    .join('');
  return faces;
}
