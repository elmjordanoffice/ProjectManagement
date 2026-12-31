import { View, type ViewStyle } from 'react-native';
import { glassEdges, glassLight, LIGHT, liquidGlass } from '@almodeer/tokens';
import { useLook } from '../look';
import type { FloorProps, TogetherProps } from './Floor';

/** How wide the rim is that faces the light, as on the web. */
const RIM = 1.25;
/** How far the widest shadow of a pane reaches from it. */
const REACH = 88;

/**
 * What a pane stands on where it is glass, on Android: a ground that nothing passes through, with the light, the edges, the rim and
 * the shadow of glass. All of it is drawn once, as one picture that the phone lays over the page as it moves. A blur would draw the
 * whole page once more for every pane, each time.
 */
export function Floor({ kind, radius, stands, round, style, children, ...rest }: FloorProps) {
  const { appearance, c, rtl } = useLook();
  const { bright, dim } = liquidGlass[appearance].rim;
  const ground: ViewStyle = { backgroundColor: c.glassPlain, backgroundImage: glassLight(kind, appearance, rtl) };
  if (stands === 'whole') {
    return (
      <View {...rest} style={[ground, style]}>
        {children}
      </View>
    );
  }
  const inside = radius - RIM;
  const corners: ViewStyle = stands === 'foot' ? { bottom: 0, borderTopStartRadius: inside, borderTopEndRadius: inside } : { bottom: RIM, borderRadius: inside };
  // It is bright where it faces the light, and across from it.
  const rim = `linear-gradient(${LIGHT - 180}deg, ${bright} 0%, ${dim} 35%, ${dim} 65%, ${bright} 100%)`;
  return (
    <View {...rest} style={[round, style]}>
      <View aria-hidden pointerEvents="none" renderToHardwareTextureAndroid style={{ position: 'absolute', inset: -REACH }}>
        <View style={[round, { position: 'absolute', inset: REACH, backgroundColor: c.glassPlain, backgroundImage: rim, boxShadow: glassEdges(kind, appearance, stands === 'beside') }]}>
          {/* The sidebar's edges are its light alone. The line and the shadow of this pane lie outside its rim. */}
          <View style={[{ position: 'absolute', top: RIM, start: RIM, end: RIM, boxShadow: glassEdges('side', appearance) }, corners, ground]} />
        </View>
      </View>
      {children}
    </View>
  );
}

/** Panes that stand side by side. */
export function Together({ spacing: _spacing, ...rest }: TogetherProps) {
  return <View {...rest} />;
}
