import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { estimateTextWidth } from '@almodeer/charts/geometry';
import { useLook, Words, type Tone } from '../../kit';
import { useTiled } from '../../kit/tiles/look';
import { useTileRoom } from '../../kit/tiles/Tile';
import { web } from '../../ui/web';
import { useDayPage } from '../day';
import { along, labelsUnder, type Horizon } from './horizon';
import { useSkyComes } from './skyComes';

/** A day that is said under the line. */
export interface SkyDay {
  id: string;
  on: string;
  words: string;
  /** What is due on it, quieter than the day. The two are said together or not at all. */
  name?: string | undefined;
  tone: Extract<Tone, 'ink' | 'mute' | 'lateInk'>;
}

export interface SkyProps {
  line: Horizon;
  /** What is drawn, for whoever hears the page. */
  said: string;
  /** Those that matter most first: one that has no room beside them isn't said. */
  days: readonly SkyDay[];
  /** Days whose mark is larger than the others'. */
  large: readonly string[];
  /** Whether a mark that passed without being met is red. */
  ours?: boolean;
  /** How high it is over the line and under it. */
  high: { over: number; under: number };
  /** The project begins with it: the line is drawn from its first day to its last, once, as the sun rises on it. */
  begins?: boolean;
  children: ReactNode;
}

/** How light falls off: no rim anywhere, the last of it is nothing. */
const FALLS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((at) => [at, (1 - at) ** 2.4] as const);
/** The light of the day: near the sun, and wide around it. */
const LIGHT = { light: { near: '#ffa05c', far: '#d5c6ff', strong: 0.72, faint: 0.4 }, dark: { near: '#ff6a24', far: '#7a5cff', strong: 0.55, faint: 0.26 } } as const;
const SUN = ['#ff8a4a', '#ff5a12'] as const;
const LABEL = 14;

const diamond = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;

/** The line lies under the words like a horizon, from one edge of the tile to the other. However high the words stand, it is at their foot. */
export function Sky({ line, said, days, large, ours = false, high: { over, under }, begins = false, children }: SkyProps) {
  const { appearance, c, layout, rtl, scale } = useLook();
  const { today } = useDayPage();
  const { space } = useTiled();
  const room = useTileRoom();
  const comes = useSkyComes(begins);
  const phone = layout === 'phone';
  const { pad, radius } = space;
  const width = room.width + pad * 2;
  const foot = under * Math.max(1, Math.min(scale, 1.6));
  // The light goes on over the words, however many lines they take.
  const y = over * 2;
  const { contract, ends } = line;
  const [from, to] = [pad + (phone ? 4 : 10), width - pad - (phone ? 18 : 40)];
  const at = (on: string) => {
    const x = from + along(line, on) * (to - from);
    return rtl ? width - x : x;
  };
  const here = at(today);
  const sun = phone ? 40 : 58;
  const glow = phone ? 250 : 470;
  const start = rtl ? width : 0;
  const light = LIGHT[appearance];
  // On a phone a calm day's words go on under it. What begins is a tile of its own, and its sun always stands under its words.
  const closes = !phone || begins;
  const clear = begins ? sun + 18 : 24;
  const late = ends > contract;
  // A page can hold a sky of each kind, and each has its own light.
  const own = (part: string) => `${begins ? 'begins' : 'calm'}-${part}`;
  const of = (part: string) => `url(#${own(part)})`;
  const labels = labelsUnder(days.map(({ id, on, words, name }) => ({ id, words: name ? `${words} ${name}` : words, x: at(on) })), { width, edge: pad, rtl, widthOf: (words) => estimateTextWidth(words, LABEL * scale) });
  return (
    <View style={{ marginTop: -pad, marginHorizontal: -pad, paddingHorizontal: pad, paddingTop: pad, minHeight: over + foot, paddingBottom: foot + clear, marginBottom: closes ? -pad : 0 }}>
      <View
        role="img"
        aria-label={said}
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width, overflow: 'hidden', borderTopStartRadius: radius, borderTopEndRadius: radius, ...(closes ? { borderBottomStartRadius: radius, borderBottomEndRadius: radius } : null) }}
      >
        <View style={{ position: 'absolute', bottom: 0, start: 0, width, height: y + foot }}>
          <View style={{ position: 'absolute', top: 0, start: 0, width, height: y, overflow: 'hidden' }}>
            <View ref={comes.sun} style={{ width, height: y }}>
              <Svg width={width} height={y}>
                <Defs>
                  <RadialGradient id={own('near')} gradientUnits="userSpaceOnUse" cx={here} cy={y} rx={glow} ry={glow * 0.55} fx={here} fy={y}>
                    {FALLS.map(([stop, much]) => (
                      <Stop key={stop} offset={stop} stopColor={light.near} stopOpacity={much * light.strong} />
                    ))}
                  </RadialGradient>
                  <RadialGradient id={own('far')} gradientUnits="userSpaceOnUse" cx={here} cy={y} rx={glow * 1.9} ry={glow * 0.9} fx={here} fy={y}>
                    {FALLS.map(([stop, much]) => (
                      <Stop key={stop} offset={stop} stopColor={light.far} stopOpacity={much * light.faint} />
                    ))}
                  </RadialGradient>
                  <LinearGradient id={own('sun')} gradientUnits="userSpaceOnUse" x1={here} x2={here} y1={y - sun} y2={y}>
                    <Stop offset="0" stopColor={SUN[0]} />
                    <Stop offset="1" stopColor={SUN[1]} />
                  </LinearGradient>
                  <ClipPath id={own('over')}>
                    <Rect x={0} y={0} width={width} height={y} />
                  </ClipPath>
                </Defs>
                <G clipPath={of('over')}>
                  <Rect x={0} y={0} width={width} height={y} fill={of('far')} />
                  <Rect x={0} y={0} width={width} height={y} fill={of('near')} />
                  <Circle cx={here} cy={y} r={sun} fill={of('sun')} />
                </G>
              </Svg>
            </View>
          </View>
          <View ref={comes.line} style={{ position: 'absolute', top: 0, start: 0, width, height: y + foot }}>
            <Svg width={width} height={y + foot}>
              <Line x1={here} x2={at(contract > today ? contract : today)} y1={y} y2={y} stroke={c.planned} strokeWidth={1.5} />
              {late ? <Line x1={at(contract > today ? contract : today)} x2={at(ends)} y1={y} y2={y} stroke={c.late} strokeWidth={2.5} strokeDasharray="6 5" /> : null}
              <Line x1={start} x2={here} y1={y} y2={y} stroke={c.ink} strokeWidth={3} />
              {line.marks.map((d) => (
                <Path key={d.id} d={diamond(at(d.on), y, large.includes(d.on) ? 6.5 : 4.5)} fill={d.done ? c.ink : c.paper} stroke={ours && !d.done && d.on < today ? c.late : c.ink} strokeWidth={1.75} />
              ))}
              {late ? <Circle cx={at(ends)} cy={y} r={6} fill={c.late} /> : null}
            </Svg>
            {labels.map(({ id, align, edge, width: wide }) => {
              const { words, name, tone } = days.find((day) => day.id === id)!;
              return (
                <Words key={id} as="note" hidden align={align} tone={tone} weight={tone === 'mute' ? undefined : '600'} style={[{ position: 'absolute', top: y + (phone ? 14 : 16), width: wide, start: rtl ? width - edge - wide : edge }, web({ whiteSpace: 'nowrap' })]}>
                  {words}
                  {name ? (
                    <Words tone="mute" weight="400">
                      {` ${name}`}
                    </Words>
                  ) : null}
                </Words>
              );
            })}
          </View>
        </View>
      </View>
      {children}
    </View>
  );
}
