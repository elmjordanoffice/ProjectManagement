import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

function useMedia(query: string): boolean {
  const supported = Platform.OS === 'web' && typeof window !== 'undefined' && 'matchMedia' in window;
  const [match, setMatch] = useState(() => (supported ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (!supported) return;
    const mql = window.matchMedia(query);
    const update = () => setMatch(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query, supported]);
  return match;
}

function useNative(read: () => Promise<boolean>, event: 'reduceMotionChanged' | 'reduceTransparencyChanged' | 'darkerSystemColorsChanged' | 'highTextContrastChanged'): boolean {
  const [value, setValue] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let live = true;
    void read().then((v) => live && setValue(v));
    const sub = AccessibilityInfo.addEventListener(event, (v: boolean) => setValue(v));
    return () => {
      live = false;
      sub.remove();
    };
  }, [read, event]);
  return value;
}

/** "High contrast text" on Android, "Increase Contrast" on an iPhone. */
const moreContrastOf =
  Platform.OS === 'android'
    ? ({ read: AccessibilityInfo.isHighTextContrastEnabled, event: 'highTextContrastChanged' } as const)
    : ({ read: AccessibilityInfo.isDarkerSystemColorsEnabled, event: 'darkerSystemColorsChanged' } as const);

export interface AccessibilityPrefs {
  reduceMotion: boolean;
  reduceTransparency: boolean;
  moreContrast: boolean;
  /** The system sets its own colours on every page, as Windows' contrast themes do: a ground or a shadow of ours isn't seen. */
  ownColours: boolean;
}

/** The person's system settings for motion, transparency and contrast, on every platform. */
export function useAccessibilityPrefs(): AccessibilityPrefs {
  const webMotion = useMedia('(prefers-reduced-motion: reduce)');
  const webTransparency = useMedia('(prefers-reduced-transparency: reduce)');
  const webContrast = useMedia('(prefers-contrast: more)');
  const ownColours = useMedia('(forced-colors: active)');
  const nativeMotion = useNative(AccessibilityInfo.isReduceMotionEnabled, 'reduceMotionChanged');
  const nativeTransparency = useNative(AccessibilityInfo.isReduceTransparencyEnabled, 'reduceTransparencyChanged');
  const nativeContrast = useNative(moreContrastOf.read, moreContrastOf.event);
  return {
    reduceMotion: webMotion || nativeMotion,
    reduceTransparency: webTransparency || nativeTransparency || ownColours,
    moreContrast: webContrast || nativeContrast || ownColours,
    ownColours,
  };
}

/**
 * Whether the screen is worked with a finger: always in the phone and tablet apps, and in a browser
 * whose main pointer is coarse (a tablet, or a phone held sideways). Touch sizes follow this, not
 * the window's width, so a tablet gets fingertip targets and a narrow desktop window does not (UX-53).
 */
export function useCoarsePointer(): boolean {
  const web = useMedia('(pointer: coarse)');
  return Platform.OS === 'web' ? web : true;
}

/** Whether the person is moving through the page with the keyboard, so focus rings show only then. */
export function useKeyboardModality(): boolean {
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key.startsWith('Arrow') || e.key === 'Enter' || e.key === 'Escape') setKeyboard(true);
    };
    const onPointer = () => setKeyboard(false);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, []);
  return keyboard;
}
