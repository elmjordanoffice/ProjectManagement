import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { chosen, type Look } from '../lib/chosen';
import { local } from '../lib/local';
import { Direction } from './Direction';
import { useOnPaper } from './onPaper';
import { useAccessibilityPrefs, useCoarsePointer, useKeyboardModality, type AccessibilityPrefs } from './prefs';
import { DrawnContext } from './sheet';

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
  /** It is being printed: dark on white, as wide as its sheet and with nothing round it. */
  paper: boolean;
  /** Controls are sized for a fingertip (44 by 44): on a phone, and on any touch screen whatever its width. */
  touch: boolean;
  prefs: AccessibilityPrefs;
  keyboard: boolean;
  /** Text metrics for a style in a script (defaults to the interface language). */
  text: (style: TextStyleName, script?: Locale) => TextStyle & { fontFamily?: string };
  /** The person chooses it: it goes to their account, and with it to every device of theirs. */
  setLocale: (locale: Locale) => void;
  setAppearancePref: (pref: AppearancePref) => void;
  /** Their account says so. */
  follow: (account: Partial<Look>) => void;
}

const ThemeContext = createContext<Theme | null>(null);

const ARABIC_FAMILY: Record<TextStyle['fontWeight'], string> = {
  '400': 'IBMPlexSansArabic_400Regular',
  '500': 'IBMPlexSansArabic_500Medium',
  '600': 'IBMPlexSansArabic_600SemiBold',
};

/**
 * The family for a script and weight in the older parts: the system face for Latin, and bundled IBM Plex Sans Arabic for
 * Arabic off Apple platforms.
 */
export function familyFor(script: Locale, weight: TextStyle['fontWeight']): string | undefined {
  if (script === 'ar') return Platform.OS === 'ios' ? undefined : ARABIC_FAMILY[weight];
  return Platform.OS === 'web' ? fontFamily.systemWeb : undefined;
}

/** Paper has lines where a screen has shades, and nothing moves on it or is seen through. */
const ON_PAPER: AccessibilityPrefs = { reduceMotion: true, reduceTransparency: true, moreContrast: true, ownColours: false };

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
  const { sheet, drawn } = useOnPaper();
  const paper = sheet !== null;
  const screen = useWindowDimensions();
  const { width, height } = sheet ?? screen;
  const own = useAccessibilityPrefs();
  const prefs = paper ? ON_PAPER : own;
  const coarse = useCoarsePointer();
  const keyboard = useKeyboardModality();

  // The system's own colours are dark or light as it is, whatever was chosen here, and our inks have to be read on them.
  const appearance: 'light' | 'dark' = paper ? 'light' : appearancePref === 'system' || prefs.ownColours ? (system === 'dark' ? 'dark' : 'light') : appearancePref;
  const dir = direction(locale);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const html = document.documentElement;
    html.lang = locale;
    html.dir = dir;
    html.style.colorScheme = appearance;
    document.body.style.backgroundColor = colors(appearance).canvas;
  }, [locale, dir, appearance]);

  const follow = useCallback(({ locale: spoken, appearance: look }: Partial<Look>) => {
    if (spoken) {
      local.set('locale', spoken);
      setLocaleState(spoken);
    }
    if (look) {
      local.set('appearance', look === 'system' ? null : look);
      setAppearanceState(look);
    }
  }, []);
  const choose = useCallback(
    (look: Partial<Look>) => {
      chosen.add(look);
      follow(look);
    },
    [follow],
  );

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
      paper,
      touch: coarse || layoutClass(width) === 'phone',
      prefs,
      keyboard,
      text: (style, script = locale) => {
        // On a phone, body text is the phone's reading size (17 Latin, 18 Arabic), as iOS sets it.
        const reading = style === 'body' && layoutClass(width) === 'phone';
        const base = reading ? phoneBody[script === 'ar' ? 'arabic' : 'latin'] : (script === 'ar' ? arabic : latin)[style];
        return { ...base, fontFamily: familyFor(script, base.fontWeight) };
      },
      setLocale: (next) => choose({ locale: next }),
      setAppearancePref: (next) => choose({ appearance: next }),
      follow,
    };
  }, [locale, dir, appearance, appearancePref, width, height, paper, coarse, prefs, keyboard, choose, follow]);

  return (
    <ThemeContext.Provider value={value}>
      <DrawnContext.Provider value={drawn}>
        <Direction dir={dir} locale={locale}>
          {children}
        </Direction>
      </DrawnContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme outside ThemeProvider');
  return theme;
}
