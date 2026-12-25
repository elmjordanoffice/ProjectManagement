import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import { RAIL } from './Rail';
import { SIDE } from './Sidebar';

/** From the window's edge to a bar. */
const EDGE = 12;
/** The tallest an open sidebar gets, and what its light is drawn over. The rail is as tall as its window. */
const TALLEST = 924;
/** The sidebar's own light, by which a narrower bar's is measured. It starts before the window's edge, so that no middle of it is seen. */
const WIDE = { bar: EDGE + SIDE, before: 90, whole: 440 };
/** How far short of the page's words the light has gone out. */
const CLEAR = 8;

/** Each light: its middle, as parts of the width and the height; how far it reaches; its colour, and how strong it is. */
const LIGHTS = [
  { x: 0.3, y: 0.98, rx: 330, ry: 300, colour: '#FFC7AC', strength: 0.75 },
  { x: 0.36, y: 0.02, rx: 360, ry: 330, colour: '#C3D8FF', strength: 0.9 },
] as const;

/** Where a light has gone out, as a part of its reach. */
const OUT = 0.72;

/**
 * Behind the sidebar or the rail in light: a little warmth at its foot, a little of the morning at its head. Glass needs
 * something to be glass over, and nothing of the page passes there. A page of tiles has the same light behind all of it, and
 * in dark there is none: the bar is a plain grey with a fine edge.
 */
export function SideLight() {
  const { appearance, columns, frame, plain, rtl, window } = useLook();
  const id = useId();
  if (plain || appearance === 'dark') return null;
  const bar = EDGE + (frame === 'desktop' ? SIDE : RAIL);
  const across = bar / WIDE.bar;
  const before = WIDE.before * across;
  const width = before + columns.start - CLEAR;
  const tall = frame === 'desktop' ? Math.min(window.height, TALLEST) : window.height;
  // In a window taller than the sidebar the lowest light goes out under it, and isn't cut off at its foot.
  const height = Math.min(window.height, Math.ceil(Math.max(tall, ...LIGHTS.map(({ y, ry }) => y * tall + ry * OUT))));
  return (
    <View aria-hidden pointerEvents="none" {...(isWeb ? { dataSet: { sideLight: '' } } : null)} style={{ position: 'absolute', zIndex: 19, top: 0, start: -before, width, height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width={width} height={height}>
        <Defs>
          {LIGHTS.map(({ colour, strength }, i) => (
            <RadialGradient key={colour} id={`${id}-${i}`} cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
              <Stop offset={0} stopColor={colour} stopOpacity={strength} />
              <Stop offset={OUT} stopColor={colour} stopOpacity={0} />
            </RadialGradient>
          ))}
          <LinearGradient id={`${id}-out`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset={(before + bar * 0.74) / width} stopColor="#FFFFFF" />
            <Stop offset={1} stopColor="#000000" />
          </LinearGradient>
          <Mask id={`${id}-kept`}>
            <Rect width={width} height={height} fill={`url(#${id}-out)`} />
          </Mask>
        </Defs>
        <G mask={`url(#${id}-kept)`}>
          {LIGHTS.map(({ colour, x, y, rx, ry }, i) => (
            <Ellipse key={colour} cx={x * WIDE.whole * across} cy={y * tall} rx={rx * across} ry={ry} fill={`url(#${id}-${i})`} />
          ))}
        </G>
      </Svg>
    </View>
  );
}
