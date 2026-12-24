import { createContext, useContext, useEffect } from 'react';
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * CSS-only style keys (transitions, backdrop filters, cursors) that react-native-web passes to the
 * browser. Native platforms never see them.
 */
export function web(style: Record<string, unknown>): ViewStyle & TextStyle {
  return (Platform.OS === 'web' ? style : {}) as ViewStyle & TextStyle;
}

/** Brings a part of the page, by its id, into view below the bar along the top of the page (web only). */
export function scrollToPart(id: string, reduceMotion: boolean): void {
  if (typeof document === 'undefined') return;
  const part = document.getElementById(id);
  if (!part) return;
  part.style.scrollMarginTop = '96px';
  part.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
}

/** Web-only DOM props (dir, lang, aria attributes RN does not type). */
export function domProps(props: Record<string, string | number | boolean | undefined>): object {
  return Platform.OS === 'web' ? props : {};
}

export const isWeb = Platform.OS === 'web';

/** Marks what opens a record, so that the way back finds it again (`shell/usePlaces.ts`). */
export const rowMark = (id: string): object => (isWeb ? { dataSet: { row: id } } : {});

/**
 * The browser tab's title, from the most specific part to the app's name ("Tasks · Qamar patient
 * portal · Almodeer"). Each page has its own title in the interface language, so screen readers,
 * history and open tabs tell pages apart (WCAG 2.4.2).
 */
export function useDocumentTitle(...parts: (string | null | undefined)[]): void {
  const title = parts.filter(Boolean).join(' · ');
  useEffect(() => {
    if (isWeb && title) document.title = title;
  }, [title]);
}

/**
 * How a page inside the signed-in frame names itself. The frame builds the document title, and its
 * effect runs after the page's, so a page cannot set the title itself; it hands its name up instead.
 */
export const PageTitleContext = createContext<(name: string | null) => void>(() => undefined);

/** Gives the frame this page's name (its heading) for the document title, while the page is shown. */
export function usePageTitle(name: string): void {
  const setName = useContext(PageTitleContext);
  useEffect(() => {
    setName(name);
    return () => setName(null);
  }, [name, setName]);
}
