import { Platform, View, type ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { barGlass, corner } from '@almodeer/tokens';
import { isWeb, web } from '../../ui/web';
import { useLook } from '../look';

/**
 * The ground of a bar that floats over a page: the sidebar, the rail and a phone's tab bar. Glass where what is behind it
 * can be blurred; where it can't, or where the reader asks for less transparency, a plain ground that nothing shows through.
 */
export function Glass({ radius, style, children, ...rest }: ViewProps & { radius: number }) {
  const { c, float, plain, appearance } = useLook();
  const system = Platform.OS === 'ios' && !plain;
  const blurred = isWeb && !plain;
  const blur = `blur(${barGlass.blur}px) saturate(${barGlass.saturate / 100})`;
  return (
    <View
      {...rest}
      style={[
        { borderRadius: radius, ...corner, boxShadow: `0px 0px 0px 1px ${c.glassEdge}, ${float}`, backgroundColor: blurred ? c.glass : system ? undefined : c.glassPlain },
        blurred ? web({ backdropFilter: blur, WebkitBackdropFilter: blur }) : null,
        style,
      ]}
    >
      {system ? <SystemGlass radius={radius} tint={appearance} /> : null}
      {children}
    </View>
  );
}

/** The system's own glass, or its blur on an iOS that has none. */
function SystemGlass({ radius, tint }: { radius: number; tint: 'light' | 'dark' }) {
  const fill = { position: 'absolute', inset: 0, borderRadius: radius, ...corner, overflow: 'hidden' } as const;
  return isLiquidGlassAvailable() ? <GlassView style={fill} colorScheme={tint} /> : <BlurView style={fill} intensity={80} tint={tint === 'dark' ? 'systemMaterialDark' : 'systemMaterialLight'} />;
}
