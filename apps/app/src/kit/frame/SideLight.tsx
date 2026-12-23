import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';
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
  { x: 0.34, y: 0.96, rx: 230, ry: 200, colour: '#FF5F1A', strength: 0.26 },
  { x: 0.74, y: 0.82, rx: 210, ry: 230, colour: '#F2386B', strength: 0.13 },
  { x: 0.3, y: 0.6, rx: 280, ry: 260, colour: '#FFB23F', strength: 0.13 },
  { x: 0.58, y: 0.03, rx: 300, ry: 300, colour: '#408CFF', strength: 0.22 },
  { x: 0.22, y: 0.3, rx: 240, ry: 260, colour: '#6E4BD8', strength: 0.1 },
] as const;

/** Where a light has gone out, as a part of its reach. */
const OUT = 0.72;

/** Behind the sidebar or the rail: warm from Deputy at its foot, cool from the morning at its head. Glass needs something to be glass over, and nothing of the page passes there. */
export function SideLight() {
  const { columns, frame, plain, rtl, window } = useLook();
  const id = useId();
  if (plain) return null;
  const bar = EDGE + (frame === 'desktop' ? SIDE : RAIL);
  const across = bar / WIDE.bar;
  const before = WIDE.before * across;
  const width = before + columns.start - CLEAR;
  const tall = frame === 'desktop' ? Math.min(window.height, TALLEST) : window.height;
  // In a window taller than the sidebar the lowest light goes out under it, and isn't cut off at its foot.
  const height = Math.min(window.height, Math.ceil(Math.max(tall, ...LIGHTS.map(({ y, ry }) => y * tall + ry * OUT))));
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', zIndex: 19, top: 0, start: -before, width, height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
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
