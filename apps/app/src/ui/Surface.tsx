import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { brand, glass, radius, shadow, space, type ElevationLevel } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { web } from './web';

/** A card on the page: plain, or the Deputy card with the brand glow on its edge. */
export function Card({
  children,
  deputy,
  style,
  padding = space[4],
}: {
  children: ReactNode;
  deputy?: boolean;
  style?: StyleProp<ViewStyle>;
  padding?: number;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.c.raised,
          borderRadius: radius.m,
          borderCurve: 'continuous',
          padding,
          borderWidth: 1,
          borderColor: deputy ? brand.orange : t.c.line,
          boxShadow: shadow(1, t.appearance),
        },
        deputy
          ? web({
              backgroundImage: `linear-gradient(${t.c.raised}, ${t.c.raised}), linear-gradient(120deg, ${brand.glow.join(', ')})`,
              backgroundOrigin: 'border-box',
              backgroundClip: 'padding-box, border-box',
              borderColor: 'transparent',
            })
          : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * The glass material for controls that float over content (tab bar, command palette, popovers).
 * iOS 26+ uses the system's Liquid Glass; earlier iOS uses the system blur; the web uses Almodeer
 * glass; Android and every reduced-transparency or more-contrast setting use a solid surface.
 */
export function Material({
  children,
  level = 2,
  style,
  borderRadius = radius.m,
}: {
  children: ReactNode;
  level?: ElevationLevel;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
}) {
  const t = useTheme();
  const solid = t.prefs.reduceTransparency || t.prefs.moreContrast;
  const base: ViewStyle = { borderRadius, borderCurve: 'continuous', overflow: 'hidden' };

  if (Platform.OS === 'ios' && !solid) {
    if (isLiquidGlassAvailable()) {
      return (
        <GlassView glassEffectStyle="regular" colorScheme={t.appearance} style={[base, style]}>
          {children}
        </GlassView>
      );
    }
    return (
      <BlurView intensity={80} tint={t.appearance === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={[base, style]}>
        {children}
      </BlurView>
    );
  }

  if (Platform.OS === 'web' && !solid) {
    return (
      <View
        style={[
          base,
          { overflow: 'visible', backgroundColor: glass.tint[t.appearance], boxShadow: `${glass.edge[t.appearance]}, ${shadow(level, t.appearance)}` },
          web({
            backdropFilter: `blur(${glass.blur}px) saturate(${glass.saturate}%)`,
            WebkitBackdropFilter: `blur(${glass.blur}px) saturate(${glass.saturate}%)`,
          }),
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View
      style={[
        base,
        { overflow: 'visible', backgroundColor: t.c.raised, borderWidth: 1, borderColor: t.prefs.moreContrast ? '#8E8E93' : t.c.line, boxShadow: shadow(level, t.appearance) },
        style,
      ]}
    >
      {children}
    </View>
  );
}
