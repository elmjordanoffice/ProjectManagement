import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, useColorScheme, useWindowDimensions } from 'react-native';
import { getLocales } from 'expo-localization';
import { direction, messages, type Locale, type Messages } from '@almodeer/i18n';
import {
  arabic,
  colors,
  fontFamily,
  latin,
  layoutClass,
  phoneBody,
  type ColorRoles,
  type LayoutClass,
  type TextStyle,
  type TextStyleName,
} from '@almodeer/tokens';
import { local } from '../lib/local';
import { Direction } from './Direction';
import { useAccessibilityPrefs, useCoarsePointer, useKeyboardModality, type AccessibilityPrefs } from './prefs';

export type AppearancePref = 'system' | 'light' | 'dark';

export interface Theme {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  isRTL: boolean;
  m: Messages;
  appearance: 'light' | 'dark';
  appearancePref: AppearancePref;
  c: ColorRoles;
  layout: LayoutClass;
  width: number;
  height: number;
  /** Controls are sized for a fingertip (44 by 44): on a phone, and on any touch screen whatever its width. */
  touch: boolean;
  prefs: AccessibilityPrefs;
  keyboard: boolean;
  /** Text metrics for a style in a script (defaults to the interface language). */
  text: (style: TextStyleName, script?: Locale) => TextStyle & { fontFamily?: string };
  setLocale: (locale: Locale) => void;
  setAppearancePref: (pref: AppearancePref) => void;
}

const ThemeContext = createContext<Theme | null>(null);

const ARABIC_FAMILY: Record<TextStyle['fontWeight'], string> = {
  '400': 'IBMPlexSansArabic_400Regular',
  '500': 'IBMPlexSansArabic_500Medium',
  '600': 'IBMPlexSansArabic_600SemiBold',
  '700': 'IBMPlexSansArabic_700Bold',
};

/**
 * The family for a script and weight: the system face for Latin, bundled IBM Plex Sans Arabic for
 * Arabic off Apple platforms, and Inter, the brand face, for Latin display moments (sign-in, About,
 * empty-state headlines).
 */
export function familyFor(script: Locale, weight: TextStyle['fontWeight'], display = false): string | undefined {
  if (script === 'ar') return Platform.OS === 'ios' ? undefined : ARABIC_FAMILY[weight];
  if (display) return weight === '700' ? 'Inter_700Bold' : 'Inter_600SemiBold';
  return Platform.OS === 'web' ? fontFamily.systemWeb : undefined;
}

function initialLocale(): Locale {
  const stored = local.get('locale');
  if (stored === 'ar' || stored === 'en') return stored;
  return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
}

function initialAppearance(): AppearancePref {
  const stored = local.get('appearance');
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [appearancePref, setAppearanceState] = useState<AppearancePref>(initialAppearance);
  const system = useColorScheme();
  const { width, height } = useWindowDimensions();
  const prefs = useAccessibilityPrefs();
  const coarse = useCoarsePointer();
  const keyboard = useKeyboardModality();

  const appearance: 'light' | 'dark' = appearancePref === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearancePref;
  const dir = direction(locale);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const html = document.documentElement;
    html.lang = locale;
    html.dir = dir;
    html.style.colorScheme = appearance;
    document.body.style.backgroundColor = colors(appearance).canvas;
  }, [locale, dir, appearance]);

  const value = useMemo<Theme>(() => {
    const c = colors(appearance, prefs.moreContrast);
    return {
      locale,
      dir,
      isRTL: dir === 'rtl',
      m: messages(locale),
      appearance,
      appearancePref,
      c,
      layout: layoutClass(width),
      width,
      height,
      touch: coarse || layoutClass(width) === 'phone',
      prefs,
      keyboard,
      text: (style, script = locale) => {
        // On a phone, body text is the phone's reading size (17 Latin, 18 Arabic), as iOS sets it.
        const reading = style === 'body' && layoutClass(width) === 'phone';
        const base = reading ? phoneBody[script === 'ar' ? 'arabic' : 'latin'] : (script === 'ar' ? arabic : latin)[style];
        return { ...base, fontFamily: familyFor(script, base.fontWeight) };
      },
      setLocale: (next) => {
        local.set('locale', next);
        setLocaleState(next);
      },
      setAppearancePref: (next) => {
        local.set('appearance', next === 'system' ? null : next);
        setAppearanceState(next);
      },
    };
  }, [locale, dir, appearance, appearancePref, width, height, coarse, prefs, keyboard]);

  return (
    <ThemeContext.Provider value={value}>
      <Direction dir={dir} locale={locale}>
        {children}
      </Direction>
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme outside ThemeProvider');
  return theme;
}
