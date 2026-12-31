import { View, type ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassContainer, GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { glassEdges, glassSheen, liquidGlass } from '@almodeer/tokens';
import { useLook } from '../look';
import type { PaneProps } from './GlassPane';

export type FloorProps = Omit<PaneProps, 'inner'>;
export type TogetherProps = ViewProps & { /** Between the pieces. */ spacing: number };

/** The system draws the glass itself. An early iOS 26 says it can and has nothing to do it with, so both are asked. */
const liquid = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
/** How much of the system's own glass is seen round a pane, where it catches the light. */
const RIM = 1;

/** What a pane stands on where it is glass, on an iPhone and an iPad: the system's own glass, or its blur where it has none yet. */
export function Floor({ kind, radius: _radius, stands, round, style, children, ...rest }: FloorProps) {
  const { appearance } = useLook();
  const { ground } = liquidGlass[appearance].panes[kind];
  if (liquid) {
    return (
      <GlassView {...rest} glassEffectStyle="regular" colorScheme={appearance} style={[round, style]}>
        {/* A bar's glass turns dark by itself over something dark, and light over light, whatever it was told. Our words and marks stay, so their ground does too. The rim is the system's. */}
        <View style={{ position: 'absolute', inset: stands === 'whole' ? 0 : RIM, ...round, backgroundColor: ground }} />
        {children}
      </GlassView>
    );
  }
  const fill = { position: 'absolute', inset: 0, ...round } as const;
  return (
    <View {...rest} style={[round, style]}>
      <BlurView style={[fill, { overflow: 'hidden' }]} intensity={80} tint={appearance === 'dark' ? 'systemMaterialDark' : 'systemMaterialLight'} />
      {/* Its light lies over what is blurred. */}
      <View style={[fill, { backgroundColor: ground, backgroundImage: glassSheen(appearance), boxShadow: stands === 'whole' ? undefined : glassEdges(kind, appearance, stands === 'beside') }]} />
      {children}
    </View>
  );
}

/** Panes that stand side by side. The system's own glass runs together where two pieces come near, once it knows them as a group. */
export function Together({ spacing, ...rest }: TogetherProps) {
  return liquid ? <GlassContainer {...rest} spacing={spacing} /> : <View {...rest} />;
}
