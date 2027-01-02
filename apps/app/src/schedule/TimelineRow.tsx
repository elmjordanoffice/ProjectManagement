import { memo, type ReactNode } from 'react';
import { Platform, Text, View, type DimensionValue, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Shape } from '@almodeer/charts';
import type { ScheduleWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { edge, OWN_INKS } from '../kit/edge';
import { begins } from '../kit/side';
import { Target } from '../kit/Target';
import type { Wash } from '../plan/todayState';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretRightIcon, ChatCircleIcon, CheckIcon } from '../ui/icons';
import { domProps, isWeb, web } from '../ui/web';
import { boxOf } from './hand';
import type { Drawn } from './layout';
import { mark, useFinger } from './mark';
import type { Still } from './Surface';
import { nameIn, runs, Say, type Faces } from './type';
import { grip } from './usePulls';
import { useWashes } from './wash';
import type { ScheduleRow } from './work';

const FOLD = 20;
const TICK = 28;
/** Under each level of the plan's outline past the first. */
const STEP = 16;

/** Before a row's name: its place in the outline, and the ring that chooses it. */
export const indentOf = (row: Pick<ScheduleRow, 'task' | 'phase'>): number => STEP * Math.max(0, row.task.level - (row.phase ? 1 : 2));
export const beforeName = (rings: boolean): number => (rings ? TICK : FOLD);

export interface TimelineRowProps {
  row: ScheduleRow;
  drawn: Drawn;
  /** What a screen reader hears of it after its name. */
  said: string;
  w: ScheduleWords;
  faces: Faces;
  height: number;
  pane: number;
  width: number;
  contractX: number | null;
  todayX: number;
  /** The ground past the contract's day is quieter: everything there starts from today. */
  quiet: boolean;
  chosen: boolean;
  /** What it is to today, across its name and its days. A chosen row reads as chosen alone. */
  wash: Wash | null;
  /** It has just changed. */
  changed: boolean;
  /** The one the keyboard is on: one stop for the whole drawing. */
  current: boolean;
  /** The rows can be chosen. On a touch screen their rings show only while several are being chosen. */
  rings: 'hover' | 'always' | 'none';
  /** It can wait, while the path that decides the end is shown. */
  faint: boolean;
  pulls: boolean;
  onOpen: (id: string) => void;
  onFold: (id: string) => void;
  onChoose: (id: string, how: 'toggle' | 'range') => void;
  onCurrent: (id: string) => void;
  onHold?: ((id: string) => void) | undefined;
  /** It is the row a new piece is named in: the field for it, where the others have their name. */
  naming: ReactNode;
  /** In the apps, what keeps its name in place while the days slide under it. */
  still?: Still | undefined;
}

function Marks({ of, from, to, height, faint, ground, moves = false }: { of: readonly Shape[]; from: number; to: number; height: number; faint: boolean; ground: string; /** The hand moves them. */ moves?: boolean }) {
  const { c, rtl } = useLook();
  const { x, width } = boxOf({ from, to });
  return (
    <View aria-hidden pointerEvents="none" {...mark({ marks: '', ...(moves ? { hand: 'bar' } : { lies: `${x} ${x + width}` }) })} style={{ position: 'absolute', top: 0, start: x, width, height, opacity: faint ? 0.3 : undefined, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width={width} height={height} viewBox={`${x} 0 ${width} ${height}`}>
        {of.map(({ d, fill, line, width: thick, dash, round }, i) => (
          <Path
            key={i}
            {...(fill === 'late' || line === 'late' ? domProps({ 'data-late-end': '' }) : null)}
            d={d}
            fill={fill ? (fill === 'ground' ? ground : c[fill]) : 'none'}
            stroke={line ? c[line] : undefined}
            strokeWidth={line ? thick : undefined}
            strokeDasharray={dash}
            strokeLinecap={round ? 'round' : 'butt'}
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
}

function Upright({ x, width, colour }: { x: number; width: number; colour: string }) {
  return <View aria-hidden pointerEvents="none" {...mark({ lies: String(x) })} style={[{ position: 'absolute', top: 0, bottom: 0, start: Math.round(x - width / 2), width, backgroundColor: colour }, OWN_INKS]} />;
}

/** The cell that stays at the reading side: by itself in a browser, moved along with the days in the apps. */
export function Names({ still, style, cell, children, ...rest }: Pick<ViewProps, 'role'> & { still: TimelineRowProps['still']; style: StyleProp<ViewStyle>; cell?: string | undefined; children: ReactNode }) {
  if (still) return <Animated.View style={[style, still]}>{children}</Animated.View>;
  return (
    <View {...rest} style={style} {...mark({ names: '', ...(cell ? { cell } : null) })}>
      {children}
    </View>
  );
}

/** One row of the drawing: its name in the pane that stays, and its days on the scale. */
export const TimelineRow = memo(function TimelineRow(p: TimelineRowProps) {
  const { row, drawn, w, faces, height, pane, chosen, faint } = p;
  const { c, scale } = useLook();
  const finger = useFinger();
  const { task, phase } = row;
  const washes = useWashes();
  const ground = chosen ? c.fill : washes.on(p.changed ? c.quiet : c.paper, p.wash);
  const before = indentOf(row) + (phase ? 0 : beforeName(p.rings !== 'none'));
  const taps = {
    onFocus: () => p.onCurrent(task.id),
    onLongPress: p.onHold && !phase ? () => p.onHold!(task.id) : undefined,
    ...mark({ row: task.id }),
  };
  const press = (run: () => void) => ({
    onPress: () => {
      p.onCurrent(task.id);
      run();
    },
  });
  const count = phase ? w.phase(phase.done, phase.all) : '';
  const talk = !phase && task.commentCount > 0;
  const room = pane - before - 12 - (phase ? FOLD + (count ? faces.wide(count, 'small', '400') + 10 : 0) : talk ? 38 : 0);
  const lines = height >= 40 * Math.min(scale, 1.6) ? 2 : 1;
  const name = nameIn(faces, task.name, 'note', phase ? '600' : '500', room, phase ? 1 : lines);
  const face = faces.of('note', phase ? '600' : faint ? '400' : '500', name.script);
  const title = (hovered: boolean) => (
    <Text
      numberOfLines={isWeb ? undefined : phase ? 1 : lines}
      {...domProps({ dir: name.script === 'ar' ? 'rtl' : 'ltr', lang: name.script })}
      style={[{ ...face, lineHeight: 20 * scale, color: faint ? c.mute : c.ink, textDecorationLine: hovered ? 'underline' : 'none', textAlign: begins(faces.dir === 'rtl') }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: '4px' })]}
    >
      {name.shown}
    </Text>
  );
  const words = drawn.words;
  const wide = words ? words.width + 2 : 0;
  const start = words ? (words.at === 'end' ? words.x - wide : words.x) : 0;
  const past = p.quiet && p.contractX !== null && start > p.contractX;
  const [gripFrom, gripTo] = drawn.marks.grip;
  const hold = Math.max(gripTo - gripFrom, 16);
  const mid = (gripFrom + gripTo) / 2;

  return (
    <View
      role="listitem"
      style={[
        { height, flexDirection: 'row', borderTopWidth: phase ? 1 : 0, borderColor: c.hair },
        web({ contentVisibility: 'auto', containIntrinsicSize: `auto ${height}px`, containIntrinsicWidth: `${pane + p.width}px`, scrollMarginTop: 56 * scale }),
      ]}
      {...mark({ line: task.id, ...(faint ? { faint: '' } : null) })}
    >
      <Names
        still={p.still}
        style={[
          { width: pane, flexDirection: 'row', alignItems: 'center', columnGap: 8, paddingStart: before - (phase ? 0 : beforeName(p.rings !== 'none')), paddingEnd: 12, backgroundColor: ground, zIndex: 4 },
          web({ position: 'sticky', insetInlineStart: 0 }),
        ]}
      >
        {p.naming ? (
          <>
            <View style={{ width: FOLD - (p.rings === 'none' ? 8 : 0) }} />
            {p.naming}
          </>
        ) : phase ? (
          <>
            <Target
              to={press(() => (row.holds ? p.onFold(task.id) : p.onOpen(task.id)))}
              ring="inside"
              aria-expanded={row.holds ? !row.folded : undefined}
              aria-label={`${task.name}. ${p.said}`}
              tabIndex={p.current ? 0 : -1}
              {...taps}
              style={{ flexGrow: 1, flexShrink: 1, minHeight: Math.min(height - 1, 44), flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              {({ hovered }) => (
                <>
                  <View style={{ width: 12 }}>{row.holds ? <Icon icon={row.folded ? CaretRightIcon : CaretDownIcon} weight="bold" directional={row.folded} size={12} color={c.mute} /> : null}</View>
                  <View style={{ flexShrink: 1 }}>{title(hovered)}</View>
                </>
              )}
            </Target>
            {count ? <Text aria-hidden style={{ ...faces.of('small', '400', faces.locale), color: c.mute }}>{runs(faces, count, 'small', '400')}</Text> : null}
          </>
        ) : (
          <>
            {p.rings === 'none' ? (
              <View style={{ width: FOLD - 8 }} />
            ) : (
              <Ring on={chosen} always={p.rings === 'always'} label={w.named(w.choose, task.name)} onPress={() => p.onChoose(task.id, 'toggle')} />
            )}
            <Target
              to={press(() => p.onOpen(task.id))}
              {...taps}
              aria-label={`${task.name}. ${p.said}`}
              tabIndex={p.current ? 0 : -1}
              style={{ flex: 1, minWidth: 0, minHeight: finger ? 44 : Math.min(height, 24), justifyContent: 'center' }}
            >
              {({ hovered }) => title(hovered)}
            </Target>
            {talk ? (
              <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon icon={ChatCircleIcon} size={14} color={c.mute} />
                <Text style={{ ...faces.of('small', '400', faces.locale), color: c.mute, fontVariant: ['tabular-nums'] }}>{task.commentCount}</Text>
              </View>
            ) : null}
          </>
        )}
      </Names>
      <View style={{ width: p.width }}>
        {drawn.marks.under.length ? <Marks of={drawn.marks.under} from={drawn.marks.from} to={drawn.marks.to} height={height} faint={faint} ground={ground} /> : null}
        {words ? (
          <View aria-hidden pointerEvents="none" {...mark({ hand: 'words' })} style={{ position: 'absolute', top: 0, height, zIndex: words.crosses ? 1 : 0, start: start as DimensionValue, width: wide, justifyContent: 'center', alignItems: words.at === 'end' ? 'flex-end' : 'flex-start' }}>
            <View {...mark({ patch: '' })} style={{ paddingVertical: 1, paddingHorizontal: 4, marginHorizontal: -4, borderRadius: 4, backgroundColor: past && !chosen ? washes.on(c.quiet, p.wash) : ground }}>
              <Say parts={words.parts} faces={faces} colours={c} end={words.at === 'end'} two={words.two} />
            </View>
          </View>
        ) : null}
        {p.contractX === null ? null : <Upright x={p.contractX} width={1.5} colour={c.ink} />}
        <Upright x={p.todayX} width={2} colour={c.today} />
        <Marks of={drawn.marks.over} from={drawn.marks.from} to={drawn.marks.to} height={height} faint={faint} ground={ground} moves />
        {drawn.stays.length ? <Marks of={drawn.stays} from={drawn.marks.from} to={drawn.marks.to} height={height} faint={faint} ground={ground} /> : null}
        {/* A phase's name folds it, so its bracket is what opens it. */}
        {p.naming ? null : Platform.OS === 'web' ? (
          <>
            <View aria-hidden {...grip('bar', task.id)} style={[{ position: 'absolute', top: 0, bottom: 0, start: mid - hold / 2, width: hold }, web({ cursor: p.pulls ? 'grab' : 'pointer', touchAction: p.pulls && chosen ? 'none' : 'auto', userSelect: 'none' })]} />
            {p.pulls && !task.milestone ? (
              <View aria-hidden {...grip('end', task.id)} style={[{ position: 'absolute', top: 0, bottom: 0, start: gripTo - Math.min(8, hold / 3), width: 14 }, web({ cursor: 'ew-resize', touchAction: chosen ? 'none' : 'auto', userSelect: 'none' })]} />
            ) : null}
          </>
        ) : (
          <Target to={{ onPress: () => p.onOpen(task.id) }} aria-hidden onLongPress={p.onHold && !phase ? () => p.onHold!(task.id) : undefined} style={{ position: 'absolute', top: 0, bottom: 0, start: mid - Math.max(hold, 44) / 2, width: Math.max(hold, 44) }} />
        )}
      </View>
    </View>
  );
});

/** The ring alone, where the whole row is what is pressed. */
export function RingMark({ on }: { on: boolean }) {
  const { c } = useLook();
  return <View style={[{ width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, on ? [{ backgroundColor: c.ink }, OWN_INKS] : edge(c.control)]}>{on ? <Icon icon={CheckIcon} weight="bold" size={10} color={c.paper} /> : null}</View>;
}

/** The ring that chooses a row: seen under a pointer, with the keyboard on it, and while it is full. A finger has it always, and has room for it. */
export function Ring({ on, always, label, onPress }: { on: boolean; always: boolean; label: string; onPress: () => void }) {
  const finger = useFinger();
  const size = always && finger ? 44 : 24;
  return (
    <Target
      to={{ onPress }}
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      tabIndex={-1}
      {...mark({ ring: on || always ? 'on' : 'off' })}
      style={{ width: size, height: size, marginHorizontal: size === 44 ? -12 : -2, alignItems: 'center', justifyContent: 'center' }}
    >
      <RingMark on={on} />
    </Target>
  );
}
