import { useState, type ReactNode } from 'react';
import { PixelRatio, Platform, View, type ViewStyle } from 'react-native';
import { drawingFor, estimateTextWidth, type Dir, type Drawing, type LabelAlign } from '@almodeer/charts';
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

/**
 * A label placed at the box a layout gave it, held by its start edge (its left in English, its right
 * in Arabic, where the words begin, as a report's file anchors them) and as wide as its own words, so
 * a label is never cut short or broken across lines when an estimate of its width falls short.
 * `width` is the visual's width.
 */
export function Anchored({ box, top, width, dir, children }: { box: { x: number; width: number }; top: number; width: number; dir: Dir; children: ReactNode }) {
  return <Place style={dir === 'rtl' ? { end: width - (box.x + box.width), top } : { start: box.x, top }}>{children}</Place>;
}

/**
 * A label placed at the box a layout gave it, its words held as the layout says, as a report's file
 * anchors them: to the box's left or right edge, at their own width, where the label was pushed
 * against that edge of the visual; centred on their mark otherwise. So a label sits as near its mark
 * as the width allows, and is never cut short or broken across lines when an estimate of its width
 * falls short. `width` is the visual's width.
 */
export function LabelAt({ box, top, width, children }: { box: { x: number; width: number; align: LabelAlign }; top: number; width: number; children: ReactNode }) {
  if (box.align === 'left') return <Place style={{ start: box.x, top, alignItems: 'flex-start' }}>{children}</Place>;
  if (box.align === 'right') return <Place style={{ end: width - (box.x + box.width), top, alignItems: 'flex-end' }}>{children}</Place>;
  return <Place style={{ start: box.x, top, width: box.width, alignItems: 'center' }}>{children}</Place>;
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
