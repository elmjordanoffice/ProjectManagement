import type { ComponentType } from 'react';
import { View } from 'react-native';
import type { IconProps } from 'phosphor-react-native';
import { useTheme } from '../theme/ThemeProvider';

export type IconComponent = ComponentType<IconProps>;

/**
 * Draws one decorative icon (hidden from screen readers; the control around it carries the name).
 * Directional icons (arrows, carets, the sidebar) mirror in Arabic; icons of real objects do not.
 */
export function Icon({
  icon: Glyph,
  size = 20,
  color,
  directional = false,
  weight = 'regular',
}: {
  icon: IconComponent;
  size?: number;
  color?: string;
  directional?: boolean;
  weight?: IconProps['weight'];
}) {
  const t = useTheme();
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ width: size, height: size }}>
      <Glyph size={size} color={color ?? t.c.ink} weight={weight} mirrored={directional && t.isRTL} />
    </View>
  );
}
