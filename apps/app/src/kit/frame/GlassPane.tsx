import { useContext, useId, type ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type DerivedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { liquidGlass } from '@almodeer/tokens';
import { useLook } from '../look';
import type { GlassProps } from './Glass';
import { Floor, Together } from './Floor';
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

/** The ground of a pane in the apps. */
export function Pane({ kind, radius, stands, round, style, inner, children, ...rest }: PaneProps) {
  const { c, float, plain } = useLook();
  const strength = useContext(StrengthContext);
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
  return (
    <Floor {...rest} kind={kind} radius={radius} stands={stands} round={round} style={style}>
      {content}
    </Floor>
  );
}

/** The words of a pane that opens come in on their own: glass whose parent is half clear isn't drawn. */
function Shown({ at, style, children }: { at: DerivedValue<number>; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const shown = useAnimatedStyle(() => ({ opacity: at.get() }));
  return <Animated.View style={[style, shown]}>{children}</Animated.View>;
}

/** Panes side by side. */
export function GlassRow({ apart, style, ...rest }: ViewProps & { /** Between the pieces. */ apart: number }) {
  const row = [{ flexDirection: 'row', gap: apart } as const, style];
  const { plain } = useLook();
  return plain ? <View {...rest} style={row} /> : <Together {...rest} spacing={apart} style={row} />;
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
