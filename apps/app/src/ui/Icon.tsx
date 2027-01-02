import type { ComponentType } from 'react';
import { View } from 'react-native';
import type { IconProps } from 'phosphor-react-native';
import { useTheme } from '../theme/ThemeProvider';
import { web } from './web';

export type IconComponent = ComponentType<IconProps>;

/**
 * Draws one decorative icon (hidden from screen readers; the control around it carries the name).
 * Directional icons (arrows, carets, the sidebar) mirror in Arabic; icons of real objects do not.
 * Where the system sets its own colours on a page they are set on words and not on drawings, so an icon takes the one its words have.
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
  const own = color ?? t.c.ink;
  const { ownColours } = t.prefs;
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[{ width: size, height: size }, ownColours ? web({ color: own }) : null]}>
      <Glyph size={size} color={ownColours ? 'currentColor' : own} weight={weight} mirrored={directional && t.isRTL} />
    </View>
  );
}
