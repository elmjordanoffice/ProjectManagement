import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { countRows, MOST_STONES, partWidths, trackWidth } from '@almodeer/charts';
import type { StoneState } from '@almodeer/charts/draw/marks';
import { Picture } from '../../drawings/marks';
import { Shapes } from '../../drawings/Shapes';
import { web } from '../../ui/web';
import { OWN_INKS } from '../edge';
import { useLook } from '../look';
import { StonesKey } from '../parts/Rows';
import { Target } from '../Target';
import { Words } from '../Words';
import type { CountStonesProps, PartState, SumBarProps, TrackBarsProps } from './contract';
import { useTiled } from './look';
import { None, useTileRoom } from './Tile';
import { useRealWidth } from './useRealWidth';

/** The stone of each state, in a tile's own count and in the key under it. */
export const STONE_OF = { done: 'done', late: 'late', risk: 'risk', due: 'open', none: 'none' } as const satisfies Record<PartState, StoneState>;

/** What a bar's part of each state is filled with. */
function useFills(): Record<PartState, string> {
  const { c } = useLook();
  const { done, track } = useTiled();
  return { done, late: c.late, risk: c.risk, due: track, none: track };
}

/** Shows once a tile's foot is reached, whatever stands above it. */
function AtFoot({ children }: { children: ReactNode }) {
  return <View style={{ marginTop: 'auto', paddingTop: 22 }}>{children}</View>;
}

/** Things that are counted: a stone for each, by how it stands, and a key of what they mean. Past a hundred they are parts of one bar. */
export function CountStones({ parts, said, tells = false, none }: CountStonesProps) {
  const fills = useFills();
  const { width, ...measured } = useRealWidth(useTileRoom().width);
  const stones = parts.flatMap(({ is, count }) => Array.from({ length: count }, () => STONE_OF[is]));
  if (!stones.length) return <None>{none}</None>;
  const drawn = countRows(stones, width);
  const key = parts.flatMap(({ is, words }) => (words ? [{ state: STONE_OF[is], words }] : []));
  return (
    <AtFoot>
      <View {...measured} {...(tells ? { 'aria-hidden': true } : { role: 'img', 'aria-label': said, accessible: true })}>
        {stones.length > MOST_STONES ? (
          <PartsOf parts={parts.map(({ is, count }) => ({ id: is, share: count, colour: fills[is] }))} height={12} radius={6} gap={3} />
        ) : (
          <Picture width={drawn.width} height={drawn.height} said={undefined}>
            <Shapes of={drawn.shapes} />
          </Picture>
        )}
      </View>
      {tells ? (
        <Words as="note" tone="mute" style={{ marginTop: 11 }}>
          {said}
        </Words>
      ) : key.length ? (
        <StonesKey of={key} />
      ) : null}
    </AtFoot>
  );
}

const HATCH = 7;

/** A bar in its parts, as long as the tile is wide. `hatched` is a part nobody has used. */
function PartsOf({ parts, height, radius, gap }: { parts: readonly { id: string; share: number; colour: string; hatched?: boolean }[]; height: number; radius: number; gap: number }) {
  const { rtl } = useLook();
  const { width, ...measured } = useRealWidth(useTileRoom().width);
  const widths = partWidths(parts.map((part) => part.share), width, gap);
  return (
    <View {...measured} style={[{ flexDirection: 'row', gap, height, overflow: 'hidden' }, OWN_INKS]}>
      {parts.map(({ id, colour, hatched }, i) => {
        const w = widths[i]!;
        if (w <= 0) return null;
        return (
          <View key={id} style={{ width: w, height, borderRadius: Math.min(radius, w / 2), overflow: 'hidden', backgroundColor: hatched ? undefined : colour, transform: hatched && rtl ? [{ scaleX: -1 }] : undefined }}>
            {hatched ? (
              <Svg width={w} height={height}>
                <Path d={Array.from({ length: Math.ceil(w / HATCH) }, (_, k) => `M${k * HATCH + 0.75} 0V${height}`).join('')} stroke={colour} strokeWidth={1.5} opacity={0.75} />
              </Svg>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const SUM_GAP = 3;

/** One sum in its parts, wide enough to be read at a glance: what is spent, what is left, hatched, and what goes over. */
export function SumBar({ parts, said, start, end }: SumBarProps) {
  const fills = useFills();
  const { fade, track } = useTiled();
  const { width, ...measured } = useRealWidth(useTileRoom().width);
  const some = parts.some(({ share }) => share > 0);
  // The words at the end say where the sum was to end, so they stand before what goes over it, as long as they have half the bar.
  const over = parts.at(-1)?.is === 'late' ? partWidths(parts.map(({ share }) => share), width, SUM_GAP).at(-1)! : 0;
  return (
    <AtFoot>
      <View role="img" aria-label={said} accessible>
        <PartsOf
          parts={some ? parts.map(({ id, share, is }) => ({ id, share, colour: is === 'unused' ? fade : fills[is], hatched: is === 'unused' })) : [{ id: 'none', share: 1, colour: track }]}
          height={44}
          radius={12}
          gap={SUM_GAP}
        />
      </View>
      {start || end ? (
        <View {...measured} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 14, rowGap: 2, marginTop: 9, paddingEnd: over && over < width / 2 ? over + SUM_GAP : 0 }}>
          {start ? <BarEnd>{start}</BarEnd> : null}
          {end ? <BarEnd>{end}</BarEnd> : null}
        </View>
      ) : null}
    </AtFoot>
  );
}

function BarEnd({ children }: { children: ReactNode }) {
  return (
    <Words as="small" weight="400" tone="mute">
      {children}
    </Words>
  );
}

const TRACK = 10;
/** From this width on two bars stand beside each other, so that none is longer than it can be read against its amount. */
const TWO_BARS = 720;
const BARS_APART = 40;

const PRESSED = { minHeight: 44, justifyContent: 'center', paddingVertical: 5 } as const;

/** How much of each there is, on a track of the whole. The amount beside the name says it, so the bar is only for the eye. */
export function TrackBars({ rows, none }: TrackBarsProps) {
  const { scale } = useLook();
  const { width } = useTileRoom();
  if (!rows.length) return <None>{none}</None>;
  const two = width / scale >= TWO_BARS && rows.length > 1;
  const opens = rows.some(({ open }) => open);
  // Beside bars, a line without one keeps the place of its own, so the names stand on one line.
  const bars = rows.some(({ share }) => share !== null);
  return (
    <View role="list" style={{ flexDirection: two ? 'row' : 'column', flexWrap: two ? 'wrap' : 'nowrap', columnGap: BARS_APART, rowGap: opens ? 4 : 14, marginTop: opens ? 5 : 10 }}>
      {rows.map(({ open, ...row }) => (
        <View key={row.id} role="listitem" style={two ? { width: Math.floor((width - BARS_APART) / 2) } : null}>
          {open ? (
            <Target to={open} style={PRESSED}>
              {({ hovered }) => <Bar {...row} place={bars} hovered={hovered} />}
            </Target>
          ) : (
            // Among bars that are pressed, one that isn't stands as far from them as they do from each other.
            <View style={opens ? PRESSED : null}>
              <Bar {...row} place={bars} />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

function Bar({ name, amount, share, is = 'done', ends, place, hovered = false }: Omit<TrackBarsProps['rows'][number], 'id' | 'open'> & { place: boolean; hovered?: boolean }) {
  const fills = useFills();
  const { track } = useTiled();
  return (
    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
        <Words as="note" weight="600" record style={[{ flexShrink: 1 }, hovered ? web({ textDecorationLine: 'underline', textUnderlineOffset: '4px' }) : null]}>
          {name}
        </Words>
        {amount ? (
          <Words as="note" weight={is === 'late' ? '600' : '400'} tone={is === 'late' ? 'lateInk' : 'mute'} figures style={{ marginStart: 'auto' }}>
            {amount}
          </Words>
        ) : null}
      </View>
      {share !== null ? <Track share={share} colour={fills[is]} ground={track} /> : place ? <View style={{ height: TRACK }} /> : null}
      {ends && share !== null ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
          {ends.map((words, i) => (
            // One that doesn't fit beside the other has a line of its own, and with larger text as many as it needs.
            <Words key={i} as="small" tone="mute" style={{ flexShrink: 1, maxWidth: '100%' }}>
              {words}
            </Words>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Track({ share, colour, ground }: { share: number; colour: string; ground: string }) {
  const [width, setWidth] = useState(0);
  return (
    <View aria-hidden onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[{ height: TRACK, borderRadius: TRACK / 2, backgroundColor: ground, overflow: 'hidden' }, OWN_INKS]}>
      <View style={{ width: trackWidth(share, width), height: TRACK, borderRadius: TRACK / 2, backgroundColor: colour }} />
    </View>
  );
}
