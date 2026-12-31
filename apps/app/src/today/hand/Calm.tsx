import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { estimateTextWidth } from '@almodeer/charts/geometry';
import { bothDays, deliveryWords, dueDays, finishedText, formatDate, ownDay, slipNoDay, slipWords } from '@almodeer/i18n';
import { LeadLine, Loading, Tile, useLook, Words, type Due } from '../../kit';
import { useTiled } from '../../kit/tiles/look';
import { useTileRoom } from '../../kit/tiles/Tile';
import { web } from '../../ui/web';
import { useDayPage } from '../day';
import type { GoLive } from '../standing';
import { along, labelsUnder, type CalmDate, type Horizon } from './horizon';

/** What the page says when nothing needs the reader. */
export interface CalmOf {
  line: Horizon;
  dates: readonly CalmDate[];
  /** The next one, with whose it is where two sides have dates. */
  next: { due: Due; name: string; note?: string; /** First agreed and not in the contract, in the words that say so. */ agreed?: string; /** Whose date it is said to be: the contract's, unless the reader can't read there that it is. */ whose?: 'yours' | 'next' } | null;
  goLive: GoLive | null;
  /** Whether go-live's day is said to be the contract's: not to a reader who can't read it there. */
  named?: boolean;
  /** Whether a date that passed without being met is said to have passed: never to the client, who answers for none of it. */
  ours: boolean;
}

/** Over the line and under it. */
const HIGH = { phone: { over: 214, under: 56 }, wide: { over: 250, under: 68 } } as const;

/**
 * The page when nothing needs the reader: the project's own line from its first day to go-live, like a horizon with today rising on
 * it, the next date it comes to, and when it goes live.
 */
export function Calm({ of }: { of: CalmOf }) {
  const { layout } = useLook();
  const { hand } = useDayPage();
  const phone = layout === 'phone';
  const { next, goLive } = of;
  const lands = <Lands of={goLive} leads={!next} named={of.named !== false} />;
  return (
    <Tile size="full">
      <Sky of={of}>
        <View style={{ flexDirection: phone ? 'column' : 'row', justifyContent: 'space-between', gap: phone ? 0 : 40 }}>
          {next ? (
            <View style={{ flexShrink: 1, gap: 10 }}>
              <LeadLine {...hand.calmUntil(ownDay(next.due), next.whose)} />
              <View>
                <Words weight="600" record="longer">
                  {next.name}
                </Words>
                <NextDay of={next} />
              </View>
            </View>
          ) : null}
          {phone && next ? null : lands}
        </View>
      </Sky>
      {phone && next ? <View style={{ marginTop: 4 }}>{lands}</View> : null}
    </Tile>
  );
}

function NextDay({ of: { due, note, agreed } }: { of: NonNullable<CalmOf['next']> }) {
  const { locale } = useLook();
  const { say } = useDayPage();
  return (
    <Words as="note" tone="mute">
      {[agreed ?? dueDays(locale, due, say.date), note].filter(Boolean).join(' · ')}
    </Words>
  );
}

/** The same while what it stands on is on its way. */
export function CalmComes() {
  const { layout } = useLook();
  const { over, under } = HIGH[layout === 'phone' ? 'phone' : 'wide'];
  return (
    <Tile size="full">
      <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: over + under - 80 }]} />
    </Tile>
  );
}

/** When it goes live, and what that rests on. `leads`: there is no next date, so this is what the tile says. */
function Lands({ of, leads, named }: { of: GoLive | null; leads: boolean; named: boolean }) {
  const { layout, locale } = useLook();
  const { hand, say, today } = useDayPage();
  if (!of) return null;
  const start = leads || layout === 'phone';
  const align = start ? undefined : 'end';
  const off = of.is === 'lands' && of.days ? say.daysOff(of.days) : null;
  const { on, note } =
    of.is === 'live'
      ? { on: finishedText(locale, of.on, of.days), note: null }
      : of.is === 'delivered'
        ? { on: deliveryWords(locale, today, of.delivered).on, note: deliveryWords(locale, today, of.delivered).waits }
        : of.is === 'asked'
          ? { on: dueDays(locale, { on: of.contract, off: of.off }, say.date), note: of.unlinked ? slipNoDay(locale, of) : named ? hand.calm.basis : null }
          : { on: say.date(of.on), note: slipWords(locale).basis[of.basis] };
  return (
    <View style={{ alignItems: start ? 'flex-start' : 'flex-end', paddingTop: start ? 0 : 6, flexShrink: 1, maxWidth: 360 }}>
      <Words as={leads ? 'name' : 'note'} heading={leads ? 2 : undefined} tone={leads ? undefined : 'mute'}>
        {say.tiles.goLive}
      </Words>
      <Words as="title" align={align}>
        {on}
      </Words>
      {off || note ? (
        <Words as="note" tone="mute" align={align}>
          {off ? (
            <Words weight="600" tone={of.is === 'lands' && of.days! > 0 ? 'lateInk' : 'ink'}>
              {`${off.value} ${off.words}`}
            </Words>
          ) : null}
          {off ? ' ' : ''}
          {note}
        </Words>
      ) : null}
    </View>
  );
}

/** How light falls off: no rim anywhere, the last of it is nothing. */
const FALLS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((at) => [at, (1 - at) ** 2.4] as const);
/** The light of the day: near the sun, and wide around it. */
const LIGHT = { light: { near: '#ffa05c', far: '#d5c6ff', strong: 0.72, faint: 0.4 }, dark: { near: '#ff6a24', far: '#7a5cff', strong: 0.55, faint: 0.26 } } as const;
const SUN = ['#ff8a4a', '#ff5a12'] as const;
const LABEL = 14;

const diamond = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;

/** The line lies under the words like a horizon, from one edge of the tile to the other. However high the words stand, it is at their foot. */
function Sky({ of: { line, dates, next, ours }, children }: { of: CalmOf; children: ReactNode }) {
  const { appearance, c, layout, locale, rtl, scale } = useLook();
  const { hand, today } = useDayPage();
  const { space } = useTiled();
  const room = useTileRoom();
  const phone = layout === 'phone';
  const { over, under } = HIGH[phone ? 'phone' : 'wide'];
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
  const late = ends > contract;
  const short = (on: string) => formatDate(locale, on, 'short');
  const both = (on: string, or: string | null | undefined) => bothDays(locale, on, or, { day: short });
  const asked = [
    ...(next ? [{ id: 'next', on: ownDay(next.due), words: both(ownDay(next.due), next.due.or) }] : []),
    ...(late ? [{ id: 'ends', on: ends, words: short(ends) }] : []),
    { id: 'contract', on: contract, words: late ? hand.calmContract(short(contract)) : short(contract) },
    ...dates.map((d) => ({ id: d.id, on: d.on, words: both(d.on, d.or) })),
  ];
  const labels = labelsUnder(asked.map(({ id, on, words }) => ({ id, words, x: at(on) })), { width, edge: pad, rtl, widthOf: (words) => estimateTextWidth(words, LABEL * scale) });
  const lookOf = (id: string) => (id === 'ends' ? ({ weight: '600', tone: 'lateInk' } as const) : id === 'next' || (id === 'contract' && !late) ? ({ weight: '600', tone: 'ink' } as const) : ({ tone: 'mute' } as const));
  return (
    <View style={{ marginTop: -pad, marginHorizontal: -pad, paddingHorizontal: pad, paddingTop: pad, minHeight: over + foot, paddingBottom: foot + 24, marginBottom: phone ? 0 : -pad }}>
      <View
        role="img"
        aria-label={hand.calmSaid(line.first, line.last, dates)}
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width, overflow: 'hidden', borderTopStartRadius: radius, borderTopEndRadius: radius, ...(phone ? null : { borderBottomStartRadius: radius, borderBottomEndRadius: radius }) }}
      >
        <View style={{ position: 'absolute', bottom: 0, start: 0, width, height: y + foot }}>
          <Svg width={width} height={y + foot}>
            <Defs>
              <RadialGradient id="calm-near" gradientUnits="userSpaceOnUse" cx={here} cy={y} rx={glow} ry={glow * 0.55} fx={here} fy={y}>
                {FALLS.map(([stop, of]) => (
                  <Stop key={stop} offset={stop} stopColor={light.near} stopOpacity={of * light.strong} />
                ))}
              </RadialGradient>
              <RadialGradient id="calm-far" gradientUnits="userSpaceOnUse" cx={here} cy={y} rx={glow * 1.9} ry={glow * 0.9} fx={here} fy={y}>
                {FALLS.map(([stop, of]) => (
                  <Stop key={stop} offset={stop} stopColor={light.far} stopOpacity={of * light.faint} />
                ))}
              </RadialGradient>
              <LinearGradient id="calm-sun" gradientUnits="userSpaceOnUse" x1={here} x2={here} y1={y - sun} y2={y}>
                <Stop offset="0" stopColor={SUN[0]} />
                <Stop offset="1" stopColor={SUN[1]} />
              </LinearGradient>
              <ClipPath id="calm-over">
                <Rect x={0} y={0} width={width} height={y} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#calm-over)">
              <Rect x={0} y={0} width={width} height={y} fill="url(#calm-far)" />
              <Rect x={0} y={0} width={width} height={y} fill="url(#calm-near)" />
              <Circle cx={here} cy={y} r={sun} fill="url(#calm-sun)" />
            </G>
            <Line x1={here} x2={at(contract > today ? contract : today)} y1={y} y2={y} stroke={c.planned} strokeWidth={1.5} />
            {late ? <Line x1={at(contract > today ? contract : today)} x2={at(ends)} y1={y} y2={y} stroke={c.late} strokeWidth={2.5} strokeDasharray="6 5" /> : null}
            <Line x1={start} x2={here} y1={y} y2={y} stroke={c.ink} strokeWidth={3} />
            {line.marks.map((d) => (
              <Path key={d.id} d={diamond(at(d.on), y, (next && d.on === ownDay(next.due)) || d.on === contract ? 6.5 : 4.5)} fill={d.done ? c.ink : c.paper} stroke={ours && !d.done && d.on < today ? c.late : c.ink} strokeWidth={1.75} />
            ))}
            {late ? <Circle cx={at(ends)} cy={y} r={6} fill={c.late} /> : null}
          </Svg>
          {labels.map(({ id, words, align, edge, width: wide }) => (
            <Words key={id} as="note" hidden align={align} {...lookOf(id)} style={[{ position: 'absolute', top: y + (phone ? 14 : 16), width: wide, start: rtl ? width - edge - wide : edge }, web({ whiteSpace: 'nowrap' })]}>
              {words}
            </Words>
          ))}
        </View>
      </View>
      {children}
    </View>
  );
}
