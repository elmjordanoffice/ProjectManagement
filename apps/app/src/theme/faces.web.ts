/**
 * The letters in a browser, which has to fetch them. They come in smaller files than the apps carry (scripts/letters.py),
 * and only those a page has words for: the browser knows which letters each file is for, and asks for it when one is
 * written. Until such a file is here its words keep their place and show nothing, so they are never drawn in another face
 * first; only on a slow line does the browser give up waiting, after about three seconds, and show them in its own.
 */
import { useEffect, useState } from 'react';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import type { Locale } from '@almodeer/i18n';
import arabic400 from '../../assets/letters/IBMPlexSansArabic_400Regular.woff2';
import arabic500 from '../../assets/letters/IBMPlexSansArabic_500Medium.woff2';
import arabic600 from '../../assets/letters/IBMPlexSansArabic_600SemiBold.woff2';
import inter300 from '../../assets/letters/Inter_300Light.woff2';
import inter400 from '../../assets/letters/Inter_400Regular.woff2';
import inter500 from '../../assets/letters/Inter_500Medium.woff2';
import inter600 from '../../assets/letters/Inter_600SemiBold.woff2';
import holds from '../../assets/letters/letters.json';
import { local } from '../lib/local';
import type { ArabicFace, LatinFace } from './fonts';

const LATIN: Record<LatinFace, string> = { Inter_300Light: inter300, Inter_400Regular: inter400, Inter_500Medium: inter500, Inter_600SemiBold: inter600 };
const ARABIC: Record<ArabicFace, string> = { IBMPlexSansArabic_400Regular: arabic400, IBMPlexSansArabic_500Medium: arabic500, IBMPlexSansArabic_600SemiBold: arabic600 };
/** For the last older pages, which ask for them when they open. */
const BOLD = { Inter_700Bold, IBMPlexSansArabic_700Bold };

const face = (name: string, file: unknown, letters: readonly string[]) => `@font-face { font-family: ${name}; src: url(${JSON.stringify(file)}); font-display: block; unicode-range: ${letters.join(', ')}; }`;
const style = document.createElement('style');
style.textContent = [
  ...Object.entries({ ...LATIN, Inter_700Bold: BOLD.Inter_700Bold }).map(([name, file]) => face(name, file, holds.Inter)),
  ...Object.entries({ ...ARABIC, IBMPlexSansArabic_700Bold: BOLD.IBMPlexSansArabic_700Bold }).map(([name, file]) => face(name, file, holds.IBMPlexSansArabic)),
].join('\n');
document.head.append(style);

/** The faces that have come to this browser before. It has kept their files, so waiting for them takes no time. */
const BEFORE = 'letters';
const before = (): string[] => local.get(BEFORE)?.split(' ') ?? [];
document.fonts.addEventListener('loadingdone', ({ fontfaces }) => {
  const now = new Set(before());
  for (const { family, status } of fontfaces) if (status === 'loaded') now.add(family.replace(/["']/g, ''));
  local.set(BEFORE, [...now].join(' '));
});

/** After this long, words in the browser's own face are better than none. */
const AT_MOST = 12_000;

/**
 * Whether the letters the first page needs are here: those of the person's language, and those this browser already has.
 * Arabic pages write their figures in Inter, so they wait for both faces. The app shows its launch picture until then.
 */
export function useLetters(locale: Locale): boolean {
  const [here, setHere] = useState(false);
  const [first] = useState(locale);
  useEffect(() => {
    const had = before();
    const arabic = Object.keys(ARABIC).filter((name) => first === 'ar' || had.includes(name));
    const all = [...Object.keys(LATIN).map((name) => document.fonts.load(`1em ${name}`, 'a')), ...arabic.map((name) => document.fonts.load(`1em ${name}`, 'ا'))];
    const draw = () => setHere(true);
    const late = setTimeout(draw, AT_MOST);
    // One that can't be fetched doesn't keep the app shut.
    void Promise.allSettled(all).then(draw);
    return () => clearTimeout(late);
  }, [first]);
  return here;
}
