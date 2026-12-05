import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * CSS-only style keys (transitions, backdrop filters, cursors) that react-native-web passes to the
 * browser. Native platforms never see them.
 */
export function web(style: Record<string, string | number>): ViewStyle & TextStyle {
  return (Platform.OS === 'web' ? style : {}) as ViewStyle & TextStyle;
}

/** Web-only DOM props (dir, lang, aria attributes RN does not type). */
export function domProps(props: Record<string, string | number | boolean | undefined>): object {
  return Platform.OS === 'web' ? props : {};
}

export const isWeb = Platform.OS === 'web';
