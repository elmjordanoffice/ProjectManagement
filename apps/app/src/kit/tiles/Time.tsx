import { useState } from 'react';
import { View } from 'react-native';
import { Line, Rect } from 'react-native-svg';
import { layMoveBars, layMoveHead, layPins, moveBarsHeight } from '@almodeer/charts';
import { formatDate, tileWords } from '@almodeer/i18n';
import { corner, recordLines, toneGround } from '@almodeer/tokens';
import { Drawing, type Label } from '../../drawings/Drawing';
import { Measured, type Size } from '../../ui/Measured';
import { edge, OWN_INKS } from '../edge';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { DayCardsProps, MoveBarsProps, PinGridProps } from './contract';
import { Digits } from './Figure';
import { OnTile, useTiled } from './look';
import { None, useTileRoom } from './Tile';

/** The day a pin stands for, and what it is: nothing else may be this strong on a tile. */
function Pin({ words, late = false, likely = false }: { words: string; late?: boolean; likely?: boolean }) {
  const { c } = useLook();
  const { onLate } = useTiled();
  const outline = likely && !late;
  return (
    <View style={{ minHeight: 26, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 13, ...corner, ...(outline ? edge(c.ink, 1.5) : null), backgroundColor: outline ? c.paper : late ? c.late : c.ink }}>
      <Words as="small" weight="600" tone={outline ? 'ink' : 'paper'} piece style={late ? { color: onLate } : null}>
        {words}
      </Words>
    </View>
  );
}

/** Days on a grid of months: today, what was promised and where it lands, the late days between them hatched. It fills the tile's foot to its edges. */
export function PinGrid({ today, pins, late = null, said }: PinGridProps) {
  const { c, locale } = useLook();
  const { space, timeInk } = useTiled();
  const words: Record<string, (typeof pins)[number]> = Object.fromEntries(pins.map((pin) => [pin.id, pin]));
  return (
    <View style={{ marginTop: 'auto', paddingTop: 22 }}>
      <View style={{ marginHorizontal: -space.pad, marginBottom: -space.pad, borderBottomStartRadius: space.radius, borderBottomEndRadius: space.radius, ...corner, overflow: 'hidden' }}>
        <Drawing
          said={said}
          draw={({ width, sizeOf }) => {
            const laid = layPins({ today, pins, late }, { width, sizeOf, corner: space.radius });
            const { height } = laid;
            const labels: Label[] = [
              ...laid.pins.map(({ id, s, y }) => ({ key: id, s, y, w: width, bare: true, silent: true, words: <Pin {...words[id]!} /> })),
              {
                key: 'today',
                s: laid.today.s,
                y: laid.today.y,
                w: width,
                bare: true,
                silent: true,
                words: (
                  <Words as="small" weight="600" piece style={{ color: timeInk }}>
                    {tileWords(locale).today}
                  </Words>
                ),
              },
            ];
            return {
              height,
              labels,
              under: (
                <>
                  {laid.months.map((x) => (
                    <Line key={x} x1={x} x2={x} y1={0} y2={height} stroke={c.hair} strokeWidth={1} />
                  ))}
                  {laid.hatch.map(({ x, opacity }) => (
                    <Line key={x} x1={x} x2={x} y1={laid.hatchTop} y2={laid.foot} stroke={c.late} strokeWidth={1.75} opacity={opacity} />
                  ))}
                  <Line x1={laid.today.x} x2={laid.today.x} y1={0} y2={height} stroke={c.today} strokeWidth={2} />
                  {laid.pins.map(({ id, x, from }) => (
                    <Line key={id} x1={x} x2={x} y1={from} y2={laid.foot} stroke={words[id]!.late ? c.late : c.ink} strokeWidth={2} />
                  ))}
                </>
              ),
            };
          }}
        />
      </View>
    </View>
  );
}

/** Tasks where they stood, pale, and where they go, on one line of days. The sentence with it says what moves; this shows how far. It takes all the height its tile has left. */
export function MoveBars({ today, rows, said }: MoveBarsProps) {
  const { c, letters, locale } = useLook();
  const { timeInk, track } = useTiled();
  const [room, setRoom] = useState<Size>({ width: 0, height: 0 });
  const [wide, setWide] = useState({ today: 0, planned: 0, moved: 0 });
  const tells = (key: keyof typeof wide) => ({ width }: Size) => setWide((was) => (was[key] === width ? was : { ...was, [key]: width }));
  const w = tileWords(locale);
  // Today's word stands over its line, with the names of the bars beside it, and the bars under both.
  const head = letters('small').lineHeight + 4;
  const laid = layMoveBars(rows, today, room.width, room.height - head);
  const at = layMoveHead({ width: room.width, today: laid.today, word: wide.today, names: wide.planned + BETWEEN + wide.moved });
  const under = at.names === 'under';
  return (
    <View style={{ flexGrow: 1, alignSelf: 'stretch' }}>
      {/* What is drawn lies over the room it was measured for, so it can never make that room larger. */}
      <Measured
        onSize={({ width, height }) => setRoom((was) => (was.width === width && was.height === height ? was : { width, height }))}
        style={{ flexGrow: 1, alignSelf: 'stretch', minHeight: head + moveBarsHeight(rows.length) }}
      >
        <View style={{ position: 'absolute', top: 0, start: 0, end: 0 }}>
          <Drawing
            said={said}
            draw={({ width }) => ({
              height: head + laid.height,
              labels: [
                {
                  key: 'today',
                  s: at.word,
                  y: 0,
                  w: width,
                  bare: true,
                  silent: true,
                  words: (
                    <Measured onSize={tells('today')}>
                      <Words as="small" weight="600" piece style={{ color: timeInk }}>
                        {w.today}
                      </Words>
                    </Measured>
                  ),
                },
              ],
              under: (
                <>
                  {laid.rows.map(({ id, y, was, now }) => (
                    <Bars key={id} y={head + y} thick={laid.bar} was={was} now={now} from={track} to={c.ink} />
                  ))}
                  <Line x1={laid.today} x2={laid.today} y1={head} y2={head + laid.height} stroke={c.today} strokeWidth={2} />
                </>
              ),
            })}
          />
        </View>
      </Measured>
      <View aria-hidden style={{ flexDirection: 'row', columnGap: BETWEEN, ...(under ? { flexWrap: 'wrap', rowGap: 2, marginTop: 12 } : { position: 'absolute', top: 0, [at.names]: 0 }) }}>
        <BarMeans colour={track} onSize={tells('planned')}>
          {w.planned}
        </BarMeans>
        <BarMeans colour={c.ink} onSize={tells('moved')}>
          {w.moved}
        </BarMeans>
      </View>
    </View>
  );
}

/** Between the names of the two bars. */
const BETWEEN = 16;

/** What a bar of this colour is, before its words. */
function BarMeans({ colour, onSize, children }: { colour: string; onSize: (size: Size) => void; children: string }) {
  return (
    <Measured onSize={onSize} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[OWN_INKS, { width: 18, height: 8, borderRadius: 4, backgroundColor: colour }]} />
      <Words as="small" tone="mute">
        {children}
      </Words>
    </Measured>
  );
}

function Bars({ y, thick, was, now, from, to }: { y: number; thick: number; was: { x: number; w: number }; now: { x: number; w: number }; from: string; to: string }) {
  return (
    <>
      <Rect x={was.x} y={y} width={was.w} height={thick} rx={Math.min(thick, was.w) / 2} fill={from} />
      <Rect x={now.x} y={y} width={now.w} height={thick} rx={Math.min(thick, now.w) / 2} fill={to} />
    </>
  );
}

/** The most a card by itself is wide: what the narrower of two tiles on a computer has inside it. */
const ALONE = 410;

/** Three to a row need this much each for a name of a dozen words to stand in three lines, and this much is a row's own, with its day before its name. */
const BESIDE = 240;
const IN_ROW = 380;

/** What comes next: a card a day, beside each other where a long name has room, else a row a day. */
export function DayCards({ cards, none }: DayCardsProps) {
  const { scale } = useLook();
  const room = useTileRoom();
  if (!cards.length) return <None>{none}</None>;
  const row = room.width / scale >= BESIDE * cards.length;
  const before = !row && room.width / scale >= IN_ROW;
  // One day by itself fills a narrow tile and no more: drawn wider it is a field of colour with a line of words in it.
  const alone = cards.length === 1 ? ALONE * scale : undefined;
  return (
    <View role="list" style={{ flexDirection: row ? 'row' : 'column', gap: 10, marginTop: 12, flexGrow: 1 }}>
      {cards.map(({ id, ...card }) => (
        <View key={id} role="listitem" style={row ? { flex: 1, minWidth: 0, maxWidth: alone } : { flexGrow: 1 }}>
          <OnTile tone={card.tone} within="card">
            <DayCard {...card} before={before} />
          </OnTile>
        </View>
      ))}
    </View>
  );
}

/** The day with its month is as wide before every name, so the names begin on one line. */
const DAY = 112;

function DayCard({ on, tone, name, note, open, before }: Omit<DayCardsProps['cards'][number], 'id'> & { /** The day stands before the name, not over it. */ before: boolean }) {
  const { appearance, c, layout, locale, scale } = useLook();
  const { space, timeInk, agreedInk, line } = useTiled();
  const ink = { risk: c.riskInk, time: timeInk, late: c.lateInk, agreed: agreedInk }[tone];
  // The figure of the day and its month, in the order both languages write them.
  const day = String(Number(on.slice(8, 10)));
  const month = formatDate(locale, on, 'dayMonth').replace(/[\d\u0660-\u0669]+/, '').trim();
  const style = { flexGrow: 1, borderRadius: space.card - 2, ...corner, paddingHorizontal: 16, paddingVertical: before ? 12 : layout === 'phone' ? 14 : 16, backgroundColor: toneGround(appearance, tone, 'card') } as const;
  const inside = (
    <Ground of="paper" style={before ? { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 12 } : { flexGrow: 1, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, minWidth: before ? DAY * scale : undefined }}>
        <Digits size="day" colour={ink}>
          {day}
        </Digits>
        <Words as="note" weight="500" style={{ color: ink }}>
          {month}
        </Words>
      </View>
      <View style={before ? { flex: 1, minWidth: 0, gap: 2 } : { flexGrow: 1, gap: 6 }}>
        {/* Beside others a card is narrow and as high as they are, so a long name has the lines to stand whole. */}
        <Words weight="600" record={recordLines(scale) + (before ? 1 : 4)} tight style={before ? null : { marginTop: 2 }}>
          {name}
        </Words>
        {note ? (
          <Words as="small" weight="400" tone="mute" style={before ? null : { marginTop: 'auto' }}>
            {note}
          </Words>
        ) : null}
      </View>
    </Ground>
  );
  return open ? (
    <Target to={open} style={[style, line ? edge(line) : null]}>
      {inside}
    </Target>
  ) : (
    <View style={[style, line ? edge(line) : null]}>{inside}</View>
  );
}
