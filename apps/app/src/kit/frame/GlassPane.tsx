import { useContext, useId, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassContainer, GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import Animated, { useAnimatedStyle, type DerivedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { glassEdges, glassSheen, liquidGlass } from '@almodeer/tokens';
import { useLook } from '../look';
import type { GlassProps } from './Glass';
import { StrengthContext } from './growth';
import { PageInFrameContext } from './room';

export interface PaneProps extends GlassProps {
  /** Its corners, as a style. */
  round: ViewStyle;
}

export interface VeilProps {
  /** The page's own ground. */
  ground: string;
  /** How far down the bar over it reaches. */
  height: number;
}

const iOS = Platform.OS === 'ios';
/** The system draws the glass itself. An early iOS 26 says it can and has nothing to do it with, so both are asked. */
const liquid = iOS && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
/** How much of the system's own glass is seen round a pane, where it catches the light. */
const RIM = 1;

/** The ground of a pane in the apps. */
export function Pane({ kind, radius: _radius, stands, round, style, inner, children, ...rest }: PaneProps) {
  const { appearance, c, float, plain } = useLook();
  const strength = useContext(StrengthContext);
  const edge = stands === 'whole' ? undefined : glassEdges(kind, appearance, stands === 'beside');
  const content = strength ? (
    <Shown at={strength} style={inner}>
      {children}
    </Shown>
  ) : (
    <View style={inner}>{children}</View>
  );
  if (plain) {
    return (
      <View {...rest} style={[round, { backgroundColor: c.glassPlain, boxShadow: stands === 'whole' ? undefined : `0px 0px 0px 1px ${c.hair}, ${float}` }, style]}>
        {content}
      </View>
    );
  }
  const { tint, solid } = liquidGlass[appearance].panes[kind];
  if (liquid) {
    return (
      <GlassView {...rest} glassEffectStyle="regular" colorScheme={appearance} style={[round, style]}>
        {/* A bar's glass turns dark by itself over something dark, and light over light, whatever it was told. Our words and marks stay, so their ground does too. The rim is the system's. */}
        <View style={{ position: 'absolute', inset: stands === 'whole' ? 0 : RIM, ...round, backgroundColor: solid }} />
        {content}
      </GlassView>
    );
  }
  const fill = { position: 'absolute', inset: 0, ...round, overflow: 'hidden' } as const;
  return (
    <View {...rest} style={[round, { boxShadow: edge }, iOS ? null : { backgroundColor: solid, backgroundImage: glassSheen(appearance) }, style]}>
      {iOS ? (
        <>
          <BlurView style={fill} intensity={80} tint={appearance === 'dark' ? 'systemMaterialDark' : 'systemMaterialLight'} />
          <View style={[fill, { backgroundColor: tint, backgroundImage: glassSheen(appearance) }]} />
        </>
      ) : null}
      {content}
    </View>
  );
}

/** The words of a pane that opens come in on their own: glass whose parent is half clear isn't drawn. */
function Shown({ at, style, children }: { at: DerivedValue<number>; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const shown = useAnimatedStyle(() => ({ opacity: at.get() }));
  return <Animated.View style={[style, shown]}>{children}</Animated.View>;
}

/** Panes side by side. The system's own glass runs together where two pieces come near, once it knows them as a group. */
export function GlassRow({ apart, style, ...rest }: ViewProps & { /** Between the pieces. */ apart: number }) {
  const row = [{ flexDirection: 'row', gap: apart } as const, style];
  const { plain } = useLook();
  return liquid && !plain ? <GlassContainer {...rest} spacing={apart} style={row} /> : <View {...rest} style={row} />;
}

/** The page fading out under a phone's bar. */
export function Veil({ ground, height }: VeilProps) {
  const { appearance, plain } = useLook();
  const { veil } = liquidGlass[appearance];
  const { inset } = useContext(PageInFrameContext);
  const id = useId();
  if (plain) return <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height, backgroundColor: ground }} />;
  const whole = height + 16;
  // Nothing that passes is seen beside the phone's own time and signal: over them it is whole.
  const clock = inset / whole;
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: whole }}>
      <Svg width="100%" height={whole}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {[
              [0, 1],
              [0.1, veil],
              [0.55, veil / 2],
              [0.8, veil / 8],
              [1, 0],
            ].map(([at, part]) => (
              <Stop key={at} offset={clock + at! * (1 - clock)} stopColor={ground} stopOpacity={at || clock ? part : veil} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={whole} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
