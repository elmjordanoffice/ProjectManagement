import { Platform, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { canvasLight, parseColor } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { web } from './web';

interface Pool {
  key: 'nav' | 'deputy' | 'deputyEdge';
  /** Centre and radii as fractions of the window. Start is the reading side, so RTL mirrors. */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  drift: { x: string; y: string };
  seconds: number;
}

const POOLS: Pool[] = [
  {
    key: 'nav',
    cx: 0.12,
    cy: 0.08,
    rx: 0.42,
    ry: 0.42,
    drift: { x: '3vw', y: '4vh' },
    seconds: 28,
  },
  {
    key: 'deputy',
    cx: 0.94,
    cy: 0.98,
    rx: 0.36,
    ry: 0.42,
    drift: { x: '-4vw', y: '-3vh' },
    seconds: 34,
  },
  {
    key: 'deputyEdge',
    cx: 0.74,
    cy: 0.9,
    rx: 0.2,
    ry: 0.26,
    drift: { x: '-3vw', y: '2vh' },
    seconds: 22,
  },
];

/**
 * The lit canvas behind every screen: a quiet ground with a pool of blue light behind the
 * navigation and Deputy's warm light where Deputy lives. It never sits behind body text without a
 * solid card or measured glass in between, and it is plain when the person asks for less
 * transparency or more contrast. With reduced motion the light holds still.
 */
export function Canvas({ intensity = 1 }: { intensity?: number }) {
  const t = useTheme();
  const plain = t.prefs.reduceTransparency || t.prefs.moreContrast;
  const light = canvasLight[t.appearance];
  const fill = {
    position: 'absolute' as const,
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    backgroundColor: t.c.canvas,
  };
  if (plain) return <View aria-hidden pointerEvents="none" style={fill} />;

  if (Platform.OS !== 'web') {
    return (
      <View aria-hidden pointerEvents="none" style={fill}>
        <Svg width="100%" height="100%">
          <Defs>
            {POOLS.map((p) => {
              const [r, g, b, a] = parseColor(light[p.key]);
              const cx = t.isRTL ? 1 - p.cx : p.cx;
              return (
                <RadialGradient key={p.key} id={p.key} cx={cx} cy={p.cy} rx={p.rx} ry={p.ry} gradientUnits="objectBoundingBox">
                  <Stop offset="0" stopColor={`rgb(${r},${g},${b})`} stopOpacity={a * intensity} />
                  <Stop offset="1" stopColor={`rgb(${r},${g},${b})`} stopOpacity={0} />
                </RadialGradient>
              );
            })}
          </Defs>
          {POOLS.map((p) => (
            <Rect key={p.key} x="0" y="0" width="100%" height="100%" fill={`url(#${p.key})`} />
          ))}
        </Svg>
      </View>
    );
  }

  return (
    <View aria-hidden pointerEvents="none" style={[fill, { overflow: 'hidden' }]}>
      {POOLS.map((p) => {
        const [r, g, b, a] = parseColor(light[p.key]);
        return (
          <View
            key={p.key}
            style={[
              {
                position: 'absolute',
                start: `${(p.cx - p.rx) * 100}%`,
                top: `${(p.cy - p.ry) * 100}%`,
                width: `${p.rx * 200}%`,
                height: `${p.ry * 200}%`,
              },
              web({
                backgroundImage: `radial-gradient(closest-side, rgba(${r},${g},${b},${a * intensity}), rgba(${r},${g},${b},0))`,
                ...(t.prefs.reduceMotion
                  ? {}
                  : {
                      animationKeyframes: [
                        {
                          '0%': { transform: 'translate(0, 0) scale(1)' },
                          '100%': {
                            transform: `translate(${p.drift.x}, ${p.drift.y}) scale(1.06)`,
                          },
                        },
                      ],
                      animationDuration: `${p.seconds}s`,
                      animationIterationCount: 'infinite',
                      animationDirection: 'alternate',
                      animationTimingFunction: 'ease-in-out',
                    }),
              }),
            ]}
          />
        );
      })}
    </View>
  );
}
