import { Image, View, type ImageProps, type StyleProp, type ViewStyle } from 'react-native';

/**
 * A picture that is named once. On the web an `Image` writes its label on its box and again on the picture in it, and a screen
 * reader reads both; and its `alt` it writes on neither. So the name stands on a box of its own, and the picture within has none.
 */
export function Picture({ said, style, ...image }: Omit<ImageProps, 'style' | 'alt' | 'accessibilityLabel' | 'aria-label' | 'role'> & { /** What it shows; null where the words beside it say so. */ said: string | null; style: StyleProp<ViewStyle> }) {
  return (
    <View {...(said === null ? null : ({ role: 'img', 'aria-label': said, accessible: true } as const))} style={style}>
      <Image {...image} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}
