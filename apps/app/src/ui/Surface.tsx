import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { brand, cardShadow, corner, floatingGlass, glass, radius, shadow, space, type ElevationLevel } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, type PressProps } from './Press';
import { PressLink } from './PressLink';
import { isWeb, web } from './web';

export type CardTone = 'plain' | 'deputy' | 'spotlight';

const GLOW_EDGE = 1.5;

/**
 * The look of a card: solid on the canvas. The Deputy card is drawn as two layers on the web, the
 * brand glow behind and the card inset by the edge width, so the glow shows as the card's edge;
 * on native the edge is the solid brand orange.
 */
export function useCardStyle(tone: CardTone = 'plain', padding: number = space[5]): { outer: ViewStyle[]; inner: ViewStyle | null } {
  const t = useTheme();
  const fill = tone === 'spotlight' ? t.c.button : t.c.card;
  const shape: ViewStyle = {
    borderRadius: radius.l,
    ...corner,
    boxShadow: cardShadow(t.appearance),
  };
  if (tone === 'deputy' && isWeb) {
    return {
      outer: [
        shape,
        {
          padding: GLOW_EDGE,
          boxShadow: `${cardShadow(t.appearance)}, 0 10px 40px rgba(255,95,26,${t.appearance === 'dark' ? 0.16 : 0.12})`,
        },
        web({
          backgroundImage: `linear-gradient(130deg, ${brand.glow.join(', ')})`,
        }),
      ],
      inner: {
        flex: 1,
        backgroundColor: fill,
        borderRadius: radius.l - GLOW_EDGE,
        ...corner,
        padding: padding - GLOW_EDGE,
        overflow: 'hidden',
      },
    };
  }
  return {
    outer: [
      shape,
      {
        backgroundColor: fill,
        padding,
        borderWidth: tone === 'deputy' ? GLOW_EDGE : 1,
        borderColor:
          tone === 'deputy' ? brand.orange : tone === 'spotlight' ? 'transparent' : t.prefs.moreContrast ? t.c.controlLine : t.c.cardEdge,
        overflow: 'hidden',
      },
    ],
    inner: null,
  };
}

/** A card on the page. Content is always on a solid card, never on glass. */
export function Card({
  children,
  deputy,
  tone,
  style,
  padding = space[5],
}: {
  children: ReactNode;
  deputy?: boolean;
  tone?: CardTone;
  style?: StyleProp<ViewStyle>;
  padding?: number;
}) {
  const { outer, inner } = useCardStyle(tone ?? (deputy ? 'deputy' : 'plain'), padding);
  return <View style={[...outer, style]}>{inner ? <View style={inner}>{children}</View> : children}</View>;
}

/**
 * A card you can open: it lifts a little under the pointer and presses in under a finger. Give it
 * `href` to navigate or `onPress` to act. Its accessible name comes from its content.
 */
export function Tile({
  children,
  tone = 'plain',
  padding = space[5],
  style,
  href,
  onPress,
  ...rest
}: Omit<PressProps, 'style' | 'children'> & {
  children: ReactNode;
  tone?: CardTone;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  href?: string;
}) {
  const t = useTheme();
  const { outer, inner } = useCardStyle(tone, padding);
  const look = ({ hovered, pressed }: { hovered: boolean; pressed: boolean }) => [
    ...outer,
    hovered && !pressed && !t.prefs.reduceMotion
      ? {
          transform: [{ translateY: -2 }],
          boxShadow: cardShadow(t.appearance, true),
        }
      : null,
    pressed && !t.prefs.reduceMotion ? { transform: [{ scale: 0.985 }] } : null,
    web({ transitionDuration: t.prefs.reduceMotion ? '0ms' : '220ms' }),
    style,
  ];
  const body = inner ? <View style={inner}>{children}</View> : children;
  if (href) {
    return (
      <PressLink href={href} style={look} {...rest}>
        {body}
      </PressLink>
    );
  }
  return (
    <Press role="button" onPress={onPress} style={look} {...rest}>
      {body}
    </Press>
  );
}

/** The brand glow as the edge of a small control (Deputy's buttons). Native draws a solid orange edge. */
export function GlowFrame({
  children,
  radius: r,
  fill,
  style,
}: {
  children: ReactNode;
  radius: number;
  fill: string;
  style?: StyleProp<ViewStyle>;
}) {
  if (!isWeb)
    return (
      <View
        style={[
          {
            borderRadius: r,
            ...corner,
            borderWidth: GLOW_EDGE,
            borderColor: brand.orange,
            backgroundColor: fill,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  return (
    <View
      style={[
        { borderRadius: r, ...corner, padding: GLOW_EDGE },
        web({
          backgroundImage: `linear-gradient(120deg, ${brand.glow.join(', ')})`,
        }),
      ]}
    >
      <View style={[{ borderRadius: r - GLOW_EDGE, ...corner, backgroundColor: fill }, style]}>{children}</View>
    </View>
  );
}

/**
 * Glass for controls that float over content. `menu` is the thin glass of menus, popovers and the
 * command palette; `floating` is the thicker glass of the sidebar, the Deputy panel and the tab bar.
 * iOS 26+ uses the system's Liquid Glass; earlier iOS uses the system blur; the web uses Almodeer
 * glass; Android and every reduced-transparency or more-contrast setting use a solid surface.
 * Glass floats above content, so it casts the shadow of level 2 or higher (section 6.1).
 */
export function Material({
  children,
  level = 2,
  style,
  borderRadius = radius.m,
  variant = 'menu',
}: {
  children: ReactNode;
  level?: ElevationLevel;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  variant?: 'menu' | 'floating';
}) {
  const t = useTheme();
  const solid = t.prefs.reduceTransparency || t.prefs.moreContrast;
  const lift = shadow(level < 2 ? 2 : level, t.appearance);
  const base: ViewStyle = {
    borderRadius,
    ...corner,
    overflow: 'hidden',
  };
  const spec = variant === 'floating' ? floatingGlass : glass;

  if (Platform.OS === 'ios' && !solid) {
    if (isLiquidGlassAvailable()) {
      return (
        <GlassView glassEffectStyle="regular" colorScheme={t.appearance} style={[base, style]}>
          {children}
        </GlassView>
      );
    }
    return (
      <BlurView
        intensity={variant === 'floating' ? 90 : 80}
        tint={t.appearance === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        style={[base, style]}
      >
        {children}
      </BlurView>
    );
  }

  if (Platform.OS === 'web' && !solid) {
    return (
      <View
        style={[
          base,
          {
            overflow: 'visible',
            backgroundColor: spec.tint[t.appearance],
            boxShadow: `${spec.edge[t.appearance]}, ${lift}`,
          },
          web({
            backdropFilter: `blur(${spec.blur}px) saturate(${spec.saturate}%)`,
            WebkitBackdropFilter: `blur(${spec.blur}px) saturate(${spec.saturate}%)`,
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
        {
          overflow: 'visible',
          backgroundColor: t.c.raised,
          borderWidth: 1,
          borderColor: t.prefs.moreContrast ? t.c.controlLine : t.c.line,
          boxShadow: lift,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
