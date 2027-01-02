import { useEffect } from 'react';
import { Platform, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

/**
 * CSS-only style keys (transitions, backdrop filters, cursors) that react-native-web passes to the
 * browser. Native platforms never see them.
 */
export function web(style: Record<string, unknown>): ViewStyle & TextStyle {
  return (Platform.OS === 'web' ? style : {}) as ViewStyle & TextStyle;
}

/** Web-only DOM props (dir, lang, aria attributes RN does not type). */
export function domProps(props: Record<string, string | number | boolean | undefined>): object {
  return Platform.OS === 'web' ? props : {};
}

export const isWeb = Platform.OS === 'web';

/**
 * A field whose words are selected as it opens, so that what is typed takes their place. In a browser the library selects them a
 * moment after the field is there, and on a busy computer the first letters are typed by then and were selected, and lost, with them.
 */
export const opensSelected = (selected = true): Pick<TextInputProps, 'onFocus' | 'selectTextOnFocus'> =>
  isWeb ? { onFocus: selected ? (e) => (e.target as unknown as HTMLInputElement).select() : undefined } : { selectTextOnFocus: selected };

/** Only there to be pressed, or over the page and not in it: a printed sheet does without it (`theme/onPaper.web.ts`). */
export const OFF_PAPER: object = isWeb ? { dataSet: { paper: 'off' } } : {};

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

