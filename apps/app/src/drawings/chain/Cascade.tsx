import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { dayNumber, layCascade, pathAt, seenAt, wayOf, type CascadeRow, type Moving } from '@almodeer/charts';
import { ownDay, type ChainWords } from '@almodeer/i18n';
import type { Day, Span } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Act } from '../../kit/parts/Buttons';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { CascadeListProps, CascadeProps, DrawnList, Reached } from './contract';
import { DateEnd, monthOf, placed, useAxisWords, useChainWords, useNames, useTried, useWorkRoom } from './shared';
import { useToldChange } from '../told';

const stretch = ([from, to]: Span) => [dayNumber(from), dayNumber(to)] as const;

/** Where a row lands in one of the two states, how that stands, and where it was before the change. */
function saysOf(say: ChainWords, row: Reached, tried: boolean): { on: Day; stands: { words: string; late: boolean } | null; was: Day | null } {
  const on = ((tried && row.tried) || row.lands)[1];
  const since = (day: Day) => dayNumber(on) - dayNumber(day);
  const stands = row.due ? say.stands(since(row.due.on), row.due.or ? since(row.due.or) : undefined) : row.planned ? { words: say.moved(since(row.planned[1])), late: false } : null;
  return { on, stands, was: tried && row.tried && row.tried[1] !== row.lands[1] ? row.lands[1] : null };
}

/** What a change of date does to the work behind it. One layout for both states, so trying a change moves marks and dates only. */
export function Cascade({ today, over, rows, tried, onList }: CascadeProps) {
  const { locale } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const clock = useTried(tried);
  const data = useMemo(
    () => ({
      today: dayNumber(today),
      over: stretch(over),
      rows: rows.map((r): CascadeRow => ({
        id: r.id,
        planned: r.planned && stretch(r.planned),
        due: r.due ? { on: dayNumber(ownDay(r.due)), or: r.due.or ? dayNumber(r.due.or) : null } : null,
        lands: stretch(r.lands),
        tried: r.tried ? stretch(r.tried) : null,
        drives: r.drives,
      })),
      monthName: monthOf(locale),
    }),
    [today, over, rows, locale],
  );
  const byId = new Map(rows.map((r) => [r.id, r]));

  // The answer is the last date the contract sets, or the last row where it sets none.
  const last = [...rows].reverse().find((r) => r.due) ?? rows[rows.length - 1];
  const answer = last && saysOf(say, last, tried);
  const said = last && answer ? say.cascadeSaid({ name: last.name, on: answer.on, stands: answer.stands?.words ?? '', was: answer.was }) : say.lists.cascade;
  useToldChange(said);

  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Drawing
        said={said}
        draw={(room) => {
          const laid = layCascade(roomOf(room), data);
          const dates = (row: Reached, state: boolean): ReactNode => {
            const { on, stands, was } = saysOf(say, row, state);
            const date = (
              <Words weight="600" piece>
                {say.date(on, laid.dates !== 'long')}
              </Words>
            );
            const how = stands && (
              <Words tone={stands.late ? 'lateInk' : 'mute'} piece>
                {stands.words}
              </Words>
            );
            const before = was && (
              <Words tone="mute" piece>
                {say.was(was)}
              </Words>
            );
            if (laid.dates === 'under')
              return (
                <Words as="note">
                  {date} {how}
                  {before ? ' ' : null}
                  {before}
                </Words>
              );
            if (laid.dates === 'stacked') return [date, how, before].map((line, i) => (line ? <Words key={i} as="note">{line}</Words> : null));
            return (
              <>
                <Words as="note">
                  {date}
                  {before ? <Words tone="mute">{say.comma}</Words> : null}
                  {before}
                </Words>
                {how ? <Words as="note">{how}</Words> : null}
              </>
            );
          };
          const words = (key: string): ReactNode => {
            if (key === 'more') {
              const more = say.moreTasks(laid.left);
              return (
                <Act small said={more.said} onPress={onList}>
                  {more.words}
                </Act>
              );
            }
            const at = key.indexOf(':');
            const row = byId.get(key.slice(at + 1));
            const kind = key.slice(0, at);
            if (!row || kind === 'month') return axis(key);
            if (kind === 'name')
              return (
                <Words as="note" record>
                  {row.name}
                </Words>
              );
            if (!row.tried) return <View>{dates(row, false)}</View>;
            return <Seen at={kind === 'now' ? clock.now : clock.then}>{dates(row, kind === 'tried')}</Seen>;
          };
          const unseen = (key: string) => (tried ? key.startsWith('now:') && !!byId.get(key.slice(4))?.tried : key.startsWith('tried:'));
          return {
            height: laid.height,
            under: <Shapes of={laid.under} />,
            over: (
              <>
                <Shapes of={laid.today} />
                {laid.rows.map((row) => row.marks.map((mark, i) => <Travels key={`${row.id}:${i}`} mark={mark} at={clock.at} />))}
              </>
            ),
            // The dates of both states share one place, and no mark reaches it.
            labels: placed(laid.places, words, unseen).map((label) => (/^(now|tried):/.test(label.key) ? { ...label, bare: true } : label)),
          };
        }}
      />
    </View>
  );
}

function Seen({ at, children }: { at: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: at.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** A mark between its two places. One that keeps its place is only drawn. */
function Travels({ mark, at }: { mark: Moving; at: SharedValue<number> }) {
  if (mark.shape.d === mark.to && mark.seen[0] === mark.seen[1]) return mark.seen[0] ? <Shapes of={[mark.shape]} /> : null;
  return <Travelling mark={mark} at={at} />;
}

function Travelling({ mark: { shape, to, seen, turn }, at }: { mark: Moving; at: SharedValue<number> }) {
  const { c } = useLook();
  const way = useMemo(() => wayOf(shape.d, to), [shape.d, to]);
  const props = useAnimatedProps(() => ({ d: pathAt(way, at.get()), opacity: seenAt(seen, turn, at.get()) }));
  return <AnimatedPath animatedProps={props} fill="none" stroke={shape.line ? c[shape.line] : undefined} strokeWidth={shape.width} strokeDasharray={shape.dash} strokeLinecap={shape.round ? 'round' : 'butt'} strokeLinejoin="round" />;
}

/** The cascade as a list, in the state the page is in: a change that is tried shows in it. */
export function useCascadeList({ today, tried, groups }: CascadeListProps): DrawnList {
  const say = useChainWords(today);
  const namesOf = useNames();
  return {
    title: say.lists.cascade,
    note: say.lists.cascadeNote(tried),
    groups: groups
      .filter((g) => g.rows.length > 0)
      .map((g) => ({
        id: g.id,
        title: g.title,
        items: g.rows.map((r) => {
          const { on, stands, was } = saysOf(say, r, tried);
          return {
            id: r.id,
            name: r.name,
            note: namesOf(r.who),
            end: <DateEnd on={say.date(on, true)} lines={[...(stands ? [stands] : []), ...(was ? [{ words: say.was(was) }] : [])]} />,
            ...(r.open ? { open: r.open } : {}),
          };
        }),
      })),
  };
}
