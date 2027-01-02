import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MOST_STONES, partWidths, stonesAcross, trackWidth } from '@almodeer/charts';
import { web } from '../../ui/web';
import { edge, OWN_INKS } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { CountStonesProps, PartState, SumBarProps, TrackBarsProps } from './contract';
import { useTiled } from './look';
import { None, useTileRoom } from './Tile';
import { useRealWidth } from './useRealWidth';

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
export function CountStones({ parts, said, tells = false, none }: CountStonesProps) {
  const states = useStates();
  const stones = parts.flatMap(({ is, count }) => Array.from({ length: count }, () => is));
  if (!stones.length) return <None>{none}</None>;
  const across = stonesAcross(stones.length);
  const rows = Array.from({ length: Math.ceil(stones.length / across) }, (_, i) => stones.slice(i * across, (i + 1) * across));
  return (
    <AtFoot>
      <View {...(tells ? { 'aria-hidden': true } : { role: 'img', 'aria-label': said, accessible: true })}>
        {stones.length > MOST_STONES ? (
          <PartsOf parts={parts.map(({ is, count }) => ({ id: is, share: count, colour: states[is].colour }))} height={STONE} radius={STONE / 2} gap={3} />
        ) : (
          <View style={{ gap: 6 }}>
            {rows.map((row, i) => (
              <View key={i} style={[{ flexDirection: 'row', gap: 5 }, OWN_INKS]}>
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
      {tells ? (
        <Words as="note" tone="mute" style={{ marginTop: 11 }}>
          {said}
        </Words>
      ) : (
        <View style={{ marginTop: 11 }}>
          <CountKey parts={parts.flatMap(({ is, words }) => (words ? [{ is, words }] : []))} />
        </View>
      )}
    </AtFoot>
  );
}

/** What each colour is, in a word, or in a word and its number. Under one tile's stones, or once for the stones of several. */
export function CountKey({ parts }: { parts: readonly { is: PartState; words: string }[] }) {
  const { c, scale } = useLook();
  const states = useStates();
  const dot = 8 * Math.min(scale, 1.5);
  return (
    // At the end of a heading it keeps to the heading's width, and with larger text it takes more lines.
    <View style={{ flexShrink: 1, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
      {parts.map(({ is, words }) => (
        <View key={is} style={{ maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View aria-hidden style={[OWN_INKS, { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: states[is].colour }, is === 'due' ? edge(c.planned, 1) : states[is].line ? edge(states[is].line, 1) : null]} />
          <Words as="small" weight="400" tone="mute" style={{ flexShrink: 1 }}>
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
  const states = useStates();
  const { fade, track } = useTiled();
  const { width, ...measured } = useRealWidth(useTileRoom().width);
  const some = parts.some(({ share }) => share > 0);
  // The words at the end say where the sum was to end, so they stand before what goes over it, as long as they have half the bar.
  const over = parts.at(-1)?.is === 'late' ? partWidths(parts.map(({ share }) => share), width, SUM_GAP).at(-1)! : 0;
  return (
    <AtFoot>
      <View role="img" aria-label={said} accessible>
        <PartsOf
          parts={some ? parts.map(({ id, share, is }) => ({ id, share, colour: is === 'unused' ? fade : states[is].colour, hatched: is === 'unused' })) : [{ id: 'none', share: 1, colour: track }]}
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
  const states = useStates();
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
      {share !== null ? <Track share={share} colour={states[is].colour} ground={track} /> : place ? <View style={{ height: TRACK }} /> : null}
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
