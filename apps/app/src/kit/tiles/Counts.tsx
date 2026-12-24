import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MOST_STONES, partWidths, stonesAcross, trackWidth } from '@almodeer/charts';
import { edge } from '../edge';
import { useLook } from '../look';
import { Words } from '../Words';
import type { CountStonesProps, PartState, SumBarProps, TrackBarsProps } from './contract';
import { useTiled } from './look';
import { None, useTileRoom } from './Tile';

const STONE = 12;

/** What each state is drawn in. The amber keeps a line of its own, or it would be lost on white. */
function useStates(): Record<PartState, { colour: string; line: string | null }> {
  const { c, firm } = useLook();
  const { done, track } = useTiled();
  return {
    done: { colour: done, line: null },
    late: { colour: c.late, line: null },
    risk: { colour: c.risk, line: firm ? c.riskInk : null },
    due: { colour: track, line: null },
  };
}

/** Shows once a tile's foot is reached, whatever stands above it. */
function AtFoot({ children }: { children: ReactNode }) {
  return <View style={{ marginTop: 'auto', paddingTop: 22 }}>{children}</View>;
}

/** Things that are counted: a stone for each, by how it stands, and a key of the ones that say something. Past a hundred they are parts of one bar. */
export function CountStones({ parts, said, none }: CountStonesProps) {
  const states = useStates();
  const stones = parts.flatMap(({ is, count }) => Array.from({ length: count }, () => is));
  if (!stones.length) return <None>{none}</None>;
  const across = stonesAcross(stones.length);
  const rows = Array.from({ length: Math.ceil(stones.length / across) }, (_, i) => stones.slice(i * across, (i + 1) * across));
  return (
    <AtFoot>
      <View role="img" aria-label={said} accessible>
        {stones.length > MOST_STONES ? (
          <PartsOf parts={parts.map(({ is, count }) => ({ id: is, share: count, colour: states[is].colour }))} height={STONE} radius={STONE / 2} gap={3} />
        ) : (
          <View style={{ gap: 6 }}>
            {rows.map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 5 }}>
                {Array.from({ length: across }, (_, at) => {
                  const state = row[at];
                  const look = state && states[state];
                  return <View key={at} style={[{ flex: 1, height: STONE, borderRadius: STONE / 2, backgroundColor: look?.colour }, look?.line ? edge(look.line, 1) : null]} />;
                })}
              </View>
            ))}
          </View>
        )}
      </View>
      <Key parts={parts.flatMap(({ is, words }) => (words ? [{ is, words }] : []))} />
    </AtFoot>
  );
}

/** What each colour is, in a word and its number. */
function Key({ parts }: { parts: readonly { is: PartState; words: string }[] }) {
  const { scale } = useLook();
  const states = useStates();
  const dot = 8 * Math.min(scale, 1.5);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 11 }}>
      {parts.map(({ is, words }) => (
        <View key={is} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View aria-hidden style={[{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: states[is].colour }, states[is].line ? edge(states[is].line, 1) : null]} />
          <Words as="small" weight="400" tone="mute">
            {words}
          </Words>
        </View>
      ))}
    </View>
  );
}

const HATCH = 7;

/** A bar in its parts, as long as the tile is wide. `hatched` is a part nobody has used. */
function PartsOf({ parts, height, radius, gap }: { parts: readonly { id: string; share: number; colour: string; hatched?: boolean }[]; height: number; radius: number; gap: number }) {
  const { rtl } = useLook();
  const room = useTileRoom();
  const [own, setOwn] = useState<{ of: number; width: number } | null>(null);
  const width = own?.of === room.width ? own.width : room.width;
  const widths = partWidths(parts.map((part) => part.share), width, gap);
  return (
    <View
      onLayout={(e) => {
        const now = Math.floor(e.nativeEvent.layout.width);
        if (now !== width) setOwn({ of: room.width, width: now });
      }}
      style={{ flexDirection: 'row', gap, height, overflow: 'hidden' }}
    >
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

/** One sum in its parts, wide enough to be read at a glance: what is spent, what is left, hatched, and what goes over. */
export function SumBar({ parts, said, start, end }: SumBarProps) {
  const states = useStates();
  const { fade, track } = useTiled();
  const some = parts.some(({ share }) => share > 0);
  return (
    <AtFoot>
      <View role="img" aria-label={said} accessible>
        <PartsOf
          parts={some ? parts.map(({ id, share, is }) => ({ id, share, colour: is === 'unused' ? fade : states[is].colour, hatched: is === 'unused' })) : [{ id: 'none', share: 1, colour: track }]}
          height={44}
          radius={12}
          gap={3}
        />
      </View>
      {start || end ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 14, rowGap: 2, marginTop: 9 }}>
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

/** How much of each there is, on a track of the whole. The amount beside the name says it, so the bar is only for the eye. */
export function TrackBars({ rows, none }: TrackBarsProps) {
  const states = useStates();
  const { track } = useTiled();
  if (!rows.length) return <None>{none}</None>;
  return (
    <View role="list" style={{ gap: 14, marginTop: 10 }}>
      {rows.map(({ id, name, amount, share, is = 'done' }) => (
        <View key={id} role="listitem" style={{ gap: 7 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
            <Words as="note" weight="600" record style={{ flexShrink: 1 }}>
              {name}
            </Words>
            <Words as="note" tone="mute" figures>
              {amount}
            </Words>
          </View>
          <Track share={share} colour={states[is].colour} ground={track} />
        </View>
      ))}
    </View>
  );
}

function Track({ share, colour, ground }: { share: number; colour: string; ground: string }) {
  const [width, setWidth] = useState(0);
  return (
    <View aria-hidden onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: TRACK, borderRadius: TRACK / 2, backgroundColor: ground, overflow: 'hidden' }}>
      <View style={{ width: trackWidth(share, width), height: TRACK, borderRadius: TRACK / 2, backgroundColor: colour }} />
    </View>
  );
}
