import { useState, type ReactNode } from 'react';
import { PixelRatio, Platform, View, type ViewStyle } from 'react-native';
import { drawingFor, estimateTextWidth, type Dir, type Drawing } from '@almodeer/charts';
import type { TextStyleName } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { domProps } from '../ui';

/**
 * Marks are laid out in physical coordinates, already mirrored for Arabic by the shared layouts, so
 * the box that holds them runs left to right in both languages and is not mirrored a second time.
 */
export const LTR = domProps({ dir: 'ltr' });
export const ltrStyle: ViewStyle = { direction: 'ltr' };

/**
 * A label placed inside a visual's left-to-right box. Text runs in the interface's direction, and
 * would read its own start side from it, so the label is placed by a box of its own, whose start is
 * the drawing box's left.
 */
export function Place({ style, children }: { style: ViewStyle; children: ReactNode }) {
  return <View style={[{ position: 'absolute' }, style]}>{children}</View>;
}

export interface FrameInfo {
  width: number;
  drawing: Drawing;
  dir: Dir;
}

/**
 * A visual's box. It measures the width it is given, so each visual picks its drawing from its own
 * space, not the window (docs/design-system.md section 14.3), and it carries the visual's
 * accessible name: one image, or a group whose marks are read one by one (marks that open
 * something, or a visual whose text equivalent is its marks' own words).
 */
export function Frame({
  name,
  group = false,
  children,
}: {
  name: string;
  group?: boolean;
  children: (frame: FrameInfo) => ReactNode;
}) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  return (
    <View
      role={group ? 'group' : 'img'}
      aria-label={name}
      accessible={!group}
      onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
      style={{ alignSelf: 'stretch' }}
    >
      {width > 0 ? children({ width, drawing: drawingFor(width), dir: t.dir }) : null}
    </View>
  );
}

/**
 * How wide a label will be at the person's text size, for placing labels before they are drawn.
 * Native text scales with the system setting; on the web the browser's zoom scales the whole page.
 */
export function useLabelWidth(): (text: string, style?: TextStyleName) => number {
  const t = useTheme();
  const scale = Platform.OS === 'web' ? 1 : PixelRatio.getFontScale();
  return (text, style = 'footnote') => estimateTextWidth(text, t.text(style).fontSize * scale);
}
