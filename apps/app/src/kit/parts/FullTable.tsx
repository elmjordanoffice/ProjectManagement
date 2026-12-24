import { memo, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../ui/Icon';
import { ArrowDownIcon, ArrowUpIcon, CaretDownIcon, CaretRightIcon, CheckIcon } from '../../ui/icons';
import { domProps, isWeb, rowMark, web } from '../../ui/web';
import { usePageWidth } from '../Brief';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { useFootRoom } from '../Workbench';
import { formatNumber } from '@almodeer/i18n';
import type { Column, FullTableProps, TableGroup } from './contract';
import { columnWidths, EDGE, movedOn } from './columns';
import { useFold } from './Fold';
import { Row, Rows } from './Rows';
import { nextSort, sorted, type Sort } from './sort';

/** Between one column's words and the next's. */
const PAD = 12;
/** The mark of the row that is open, and its ground, start this much before the lines. */
const MARK = 8;
/** What a tick takes before the name. */
const TICK = 32;
/** A group's head. */
const GROUP = 48;

/**
 * One row a record, a line between two rows and none down them. Its heading stays at the top. Where the columns need
 * more than the window has, the rest slides under the first, so what a row is called is always in sight, and whatever
 * goes on past an edge fades out before it. On a phone it is a list.
 */
export function FullTable<R>(props: FullTableProps<R>) {
  const { layout } = useLook();
  return layout === 'phone' ? <AsList {...props} /> : <AsTable {...props} />;
}

/** Each row as a phone shows it: its name, with what the page says of it there. */
function AsList<R>(props: FullTableProps<R>) {
  const { groups, foot } = props;
  if (!groups) return <ListRows {...props} />;
  return (
    <>
      {groups.map((group) => (
        <View key={group.id} style={{ marginTop: 26 }}>
          <GroupHead group={group} level={2} />
          {group.fold?.open === false ? null : (
            <>
              {group.end}
              <ListRows {...props} label={group.name} rows={group.rows} />
            </>
          )}
        </View>
      ))}
      {foot}
    </>
  );
}

function ListRows<R>({ label, columns, rows, idOf, entry, onOpen, chosen = null }: FullTableProps<R>) {
  const all = useMemo(() => rows.map((row) => ({ id: idOf(row), row })), [rows, idOf]);
  const keyOf = (id: string) => `row:${id}`;
  const { shown, more } = useFold(all, false, keyOf);
  const first = columns[0]!;
  return (
    <>
      <Rows label={label}>
        {shown.map(({ id, row }) => (
          <Row key={id} landing={keyOf(id)} name={first.cell(row)} here={id === chosen} {...entry(row)} {...(onOpen ? { open: { onPress: () => onOpen(row) } } : null)} />
        ))}
      </Rows>
      {more}
    </>
  );
}

/** A group's name and how many it holds. One that folds is pressed anywhere on them. */
function GroupHead<R>({ group: { name, rows, fold }, level }: { group: TableGroup<R>; level: 2 | 3 }) {
  const { c, layout, locale, rtl } = useLook();
  const phone = layout === 'phone';
  const words = (
    <>
      <Words as={phone ? 'name' : 'body'} weight="600" heading={level} record="whole" balance={false} style={{ flexShrink: 1 }}>
        {name}
      </Words>
      <Words as="note" tone="mute" figures>
        {formatNumber(locale, rows.length)}
      </Words>
    </>
  );
  const line = { flexDirection: 'row', alignItems: 'center', gap: phone ? 10 : 14, minHeight: phone ? 44 : GROUP, flexShrink: 1 } as const;
  if (!fold) return <View style={[line, phone ? null : { paddingStart: 20 }]}>{words}</View>;
  return (
    <Target to={{ onPress: fold.onFold }} aria-expanded={fold.open} ring="inside" style={line}>
      <View style={{ width: phone ? 14 : 12, marginEnd: phone ? 0 : -6, transform: rtl && !fold.open ? [{ scaleX: -1 }] : undefined }}>
        <Icon icon={fold.open ? CaretDownIcon : CaretRightIcon} weight="bold" size={phone ? 14 : 12} color={c.ink} />
      </View>
      {words}
    </Target>
  );
}

function AsTable<R>({ label, columns, rows, idOf, onOpen, chosen = null, groups, ticks, span, foot: under }: FullTableProps<R>) {
  const { c, dir, layout, locale, rtl, scale } = useLook();
  const foot = useFootRoom();
  const [room, setRoom] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  const by = columns.find((column) => column.id === sort?.id)?.sort;
  const { shown, heads } = useMemo(() => {
    const inOrder = (all: readonly R[]) => (sort && by ? sorted(all, by, sort.down, locale) : all);
    return groups ? { shown: [], heads: groups.map((group) => ({ group, rows: group.fold?.open === false ? [] : inOrder(group.rows) })) } : { shown: inOrder(rows), heads: null };
  }, [rows, groups, sort, by, locale]);
  const { page } = usePageWidth();
  const touch = layout !== 'desktop';
  const wide = room ?? page.width;
  const ticked = !!ticks;
  const { least, slides, cells } = useMemo(() => {
    const { widths, slides, under } = columnWidths(columns.map((column, i) => (ticked && i === 0 && column.width !== 'rest' ? column.width + TICK : column.width)), wide, scale);
    return {
      slides,
      least: widths.reduce((sum, width) => sum + width, MARK),
      cells: columns.map((column, i): ViewStyle => ({
        width: widths[i]! + (i ? 0 : MARK),
        justifyContent: 'center',
        paddingStart: i ? PAD + (i === under && !column.end ? EDGE : 0) : MARK + (ticked ? TICK : 0),
        paddingEnd: PAD,
        alignItems: column.end ? 'flex-end' : 'stretch',
      })),
    };
  }, [columns, wide, scale, ticked]);

  // How far the rest has gone under the first column. It is kept out of the rows, so sliding draws none of them again.
  const moved = useSharedValue(0);
  const far = Math.max(0, least - wide - MARK);
  const slide: Slide | null = slides ? { moved, first: cells[0]!.width as number } : null;
  const along = useAnimatedScrollHandler((e) => {
    moved.set(movedOn(e.contentOffset.x, e.contentSize.width - e.layoutMeasurement.width, rtl));
  });
  const beyond = useAnimatedStyle(() => ({ opacity: moved.get() < far - 1 ? 1 : 0 }));

  const head = (
    <View role="row" style={{ flexDirection: 'row', minHeight: touch ? 44 : 40, backgroundColor: c.paper }}>
      {columns.map((column, i) => {
        const on = sort?.id === column.id;
        const title = (hovered: boolean) => (
          <Words as="small" weight={on ? '600' : '500'} tone={on || hovered ? 'ink' : 'mute'}>
            {column.title}
          </Words>
        );
        return (
          <Cell key={column.id} first={i === 0} role="columnheader" slide={slide} lit={false} line={c.planned} {...domProps({ 'aria-sort': on ? (sort!.down ? 'descending' : 'ascending') : column.sort ? 'none' : undefined })} style={cells[i]!}>
            {column.sort ? (
              <Target to={{ onPress: () => setSort(nextSort(sort, column.id)) }} ring="inside" style={{ flex: 1, flexDirection: column.end ? 'row-reverse' : 'row', alignItems: 'center', gap: 5, minWidth: touch ? 44 : 24 }}>
                {({ hovered }) => (
                  <>
                    {title(hovered)}
                    {on ? <Icon icon={sort!.down ? ArrowDownIcon : ArrowUpIcon} size={14} color={c.ink} /> : null}
                  </>
                )}
              </Target>
            ) : (
              title(false)
            )}
          </Cell>
        );
      })}
      <Line start={cells[0]!.width as number} colour={c.planned} />
    </View>
  );
  const drawn = (row: R) => {
    const id = idOf(row);
    return <TableRow key={id} id={id} row={row} columns={columns} styles={cells} touch={touch} slide={slide} on={id === chosen} onOpen={onOpen} ticked={ticks?.chosen.has(id)} onTick={ticks?.onChoose} tickLabel={ticks?.label} span={span} room={wide} />;
  };
  /** A group's head is as wide as the window, however wide its rows are, and stays in it while they slide. */
  const headOf = (group: TableGroup<R>) => (
    <View key={`head:${group.id}`} role="row" style={[{ backgroundColor: c.paper, paddingStart: MARK }, web({ position: 'sticky', top: touch ? 44 : 40, zIndex: 3 })]}>
      <View role="rowheader" style={[{ flexDirection: 'row', alignItems: 'center', gap: 16, width: wide, paddingEnd: slides ? EDGE : 0 }, web({ position: 'sticky', insetInlineStart: `${MARK}px` })]}>
        <GroupHead group={group} level={3} />
        {group.end ? <View style={{ marginStart: 'auto', flexShrink: 1 }}>{group.end}</View> : null}
      </View>
      <Line start={MARK} colour={c.hair} />
    </View>
  );
  // What stands under the rows is a row too, of one cell as wide as the window: a table holds nothing else.
  const last = under ? (
    <View role="row">
      <View role="cell" {...domProps({ 'aria-colspan': columns.length })} style={[{ paddingStart: MARK, paddingTop: 14, width: wide }, web({ position: 'sticky', insetInlineStart: 0 })]}>
        {under}
      </View>
    </View>
  ) : null;
  const count = (heads ? heads.reduce((sum, { rows: all }) => sum + all.length + 1, 0) : rows.length) + (under ? 1 : 0);
  const table = { role: 'table' as const, 'aria-label': label, ...domProps({ 'aria-rowcount': count + 1 }) };
  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flex: 1, minHeight: 0, direction: dir }}>
      {isWeb ? (
        // Every row stands in the page, so a browser finds a word in any of them.
        <ScrollView
          {...table}
          style={[{ flex: 1, marginStart: -MARK }, web({ overflowX: 'auto', scrollPaddingInlineStart: slides ? `${cells[0]!.width as number}px` : undefined })]}
          contentContainerStyle={{ width: slides ? least : '100%', paddingBottom: foot }}
          stickyHeaderIndices={[0]}
          onScroll={(e) => moved.set(Math.abs(e.nativeEvent.contentOffset.x))}
          scrollEventThrottle={16}
        >
          {head}
          {heads
            ? heads.map(({ group, rows: all }) => (
                <View key={group.id} role="rowgroup">
                  {headOf(group)}
                  {all.map(drawn)}
                </View>
              ))
            : shown.map(drawn)}
          {last}
        </ScrollView>
      ) : (
        <Animated.ScrollView horizontal scrollEnabled={slides} bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={slides} onScroll={along} scrollEventThrottle={16} style={{ flex: 1, marginStart: -MARK }}>
          <FlatList {...table} style={{ width: slides ? least : wide + MARK }} contentContainerStyle={{ paddingBottom: foot }} data={(heads ? heads.flatMap(({ group, rows: all }) => [{ group }, ...all.map((row) => ({ row }))]) : shown.map((row) => ({ row }))) as Listed<R>[]} keyExtractor={(item) => ('group' in item ? `head:${item.group.id}` : idOf(item.row))} renderItem={({ item }) => ('group' in item ? headOf(item.group) : drawn(item.row))} ListHeaderComponent={head} ListFooterComponent={last ?? undefined} stickyHeaderIndices={[0]} />
        </Animated.ScrollView>
      )}
      {slides ? <Animated.View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, end: 0, width: EDGE, zIndex: 6, backgroundImage: `linear-gradient(${rtl ? 270 : 90}deg, ${c.paper}00, ${c.paper})` }, beyond]} /> : null}
    </View>
  );
}

/** What the apps' list holds, one under the other. */
type Listed<R> = { group: TableGroup<R> } | { row: R };

/** What the first column needs to stay where it is while the rest slides: how far that has gone, and its own width. */
interface Slide {
  moved: SharedValue<number>;
  first: number;
}

/** The line under a row, from where its words start. The first column draws its own part, since it stays while the rest slides. */
function Line({ start, end = 0, colour }: { start: number; end?: number; colour: string }) {
  return <View aria-hidden pointerEvents="none" style={{ position: 'absolute', bottom: 0, start, end, height: 1, backgroundColor: colour }} />;
}

type CellProps = {
  first: boolean;
  role: 'cell' | 'rowheader' | 'columnheader';
  slide: Slide | null;
  /** The row under a pointer, or the one that is open. */
  lit: boolean;
  line: string;
  style: ViewStyle;
  children: ReactNode;
};

function Cell({ first, slide, lit, line, style, children, ...rest }: CellProps) {
  if (!first)
    return (
      <View {...rest} style={style}>
        {children}
      </View>
    );
  const Stays = isWeb || !slide ? Held : Followed;
  return (
    <Stays {...rest} slide={slide} lit={lit} style={style}>
      {children}
      <Line start={MARK} colour={line} />
      {slide ? <Under slide={slide} lit={lit} /> : null}
    </Stays>
  );
}

/** A row's ground: the page's, and over it what a pointer or an open row adds. */
function useRowGround(lit: boolean): ViewStyle {
  const { c } = useLook();
  return { backgroundColor: c.paper, ...(lit ? { backgroundImage: `linear-gradient(${c.hover}, ${c.hover})` } : null) };
}

type StaysProps = Pick<CellProps, 'role' | 'slide' | 'lit' | 'style' | 'children'>;

/** The first column in a browser, which holds it by itself. */
function Held({ slide, lit, style, children, ...rest }: StaysProps) {
  const ground = useRowGround(lit);
  return (
    <View {...rest} style={[style, slide ? [ground, web({ position: 'sticky', insetInlineStart: 0, zIndex: 2 })] : null]}>
      {children}
    </View>
  );
}

/** The first column in the apps: it goes along by as much as the rest has gone, so it stands still. */
function Followed({ slide, lit, style, children, ...rest }: StaysProps) {
  const { rtl } = useLook();
  const ground = useRowGround(lit);
  const moved = slide!.moved;
  const still = useAnimatedStyle(() => ({ transform: [{ translateX: rtl ? -moved.get() : moved.get() }] }));
  return (
    <Animated.View {...rest} style={[style, ground, { zIndex: 2 }, still]}>
      {children}
    </Animated.View>
  );
}

/** What slides under the first column fades out before it, over the row's own ground. */
function Under({ slide: { moved }, lit }: { slide: Slide; lit: boolean }) {
  const { c, rtl } = useLook();
  const seen = useAnimatedStyle(() => ({ opacity: moved.get() > 1 ? 1 : 0 }));
  const to = `${rtl ? 270 : 90}deg`;
  const paper = `linear-gradient(${to}, ${c.paper}, ${c.paper}00)`;
  return <Animated.View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, start: '100%', width: EDGE, backgroundImage: lit ? `linear-gradient(${to}, ${c.hover}, transparent), ${paper}` : paper }, seen]} />;
}

interface TableRowProps<R> {
  id: string;
  row: R;
  columns: readonly Column<R>[];
  styles: readonly ViewStyle[];
  touch: boolean;
  slide: Slide | null;
  on: boolean;
  onOpen: ((row: R) => void) | undefined;
  /** Whether it is chosen; undefined where rows can't be. */
  ticked: boolean | undefined;
  onTick: ((id: string) => void) | undefined;
  tickLabel: ((row: R) => string) | undefined;
  span: ((row: R) => ReactNode) | undefined;
  room: number;
}

/** A row is pressed anywhere, and the one that is open has a line of ink at its start. Its name is the button that says so to the keyboard and a screen reader. */
function OneRow<R>({ id, row, columns, styles, touch, slide, on, onOpen, ticked, onTick, tickLabel, span, room }: TableRowProps<R>) {
  const { c } = useLook();
  const name = useRef<TargetNode>(null);
  const plain = useRowGround(false);
  const lit = useRowGround(true);
  const holds = (column: Column<R>, first: boolean, under = false) => {
    const held = column.cell(row);
    return typeof held === 'string' || typeof held === 'number' ? (
      <Words as="note" record={first} balance={false} weight={first ? '500' : undefined} figures={!!column.end} align={column.end ? 'end' : 'start'} style={under ? { textDecorationLine: 'underline' } : undefined}>
        {held}
      </Words>
    ) : (
      held
    );
  };
  const open = onOpen ? () => onOpen(row) : undefined;
  const press = open
    ? () => {
        (name.current as unknown as { focus?: () => void } | null)?.focus?.();
        open();
      }
    : undefined;
  const across = span?.(row);
  const isLit = (s: object) => on || !!ticked || (!!press && !!(s as { hovered?: boolean }).hovered);
  return (
    <Pressable
      role="row"
      accessible={false}
      tabIndex={-1}
      onPress={press}
      disabled={!press}
      {...domProps({ 'aria-current': on ? 'true' : undefined, 'aria-disabled': undefined })}
      style={(s) => [{ flexDirection: 'row', minHeight: touch ? 52 : 44 }, isLit(s) ? lit : plain, web({ outlineStyle: 'none', cursor: press ? 'pointer' : 'auto' })]}
    >
      {(s) => (
        <>
          {columns.slice(0, across ? 1 : undefined).map((column, i) => (
            <Cell key={column.id} first={i === 0} role={i ? 'cell' : 'rowheader'} slide={slide} lit={isLit(s)} line={c.hair} style={{ ...styles[i]!, paddingVertical: 6 }}>
              {i === 0 && on ? <View aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width: 2, backgroundColor: c.ink }} /> : null}
              {i === 0 && onTick && !across ? <TickBox on={!!ticked} label={tickLabel!(row)} onPress={() => onTick(id)} /> : null}
              {i === 0 && open ? (
                <Target ref={name} to={{ onPress: open }} {...rowMark(id)} style={{ minHeight: 24, justifyContent: 'center' }}>
                  {({ hovered }) => holds(column, true, hovered)}
                </Target>
              ) : (
                holds(column, i === 0)
              )}
            </Cell>
          ))}
          {across ? (
            <View role="cell" style={{ width: room - (styles[0]!.width as number) + MARK - (slide ? EDGE : 0), justifyContent: 'center', paddingStart: PAD, paddingVertical: 6 }}>
              {across}
            </View>
          ) : null}
          <Line start={styles[0]!.width as number} colour={c.hair} />
        </>
      )}
    </Pressable>
  );
}

/** Whether a row is chosen. Its place is the cell's start, so the names stay under each other. */
function TickBox({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { c } = useLook();
  return (
    <View style={{ position: 'absolute', top: 0, bottom: 0, start: MARK - 8, width: TICK + 4, justifyContent: 'center' }}>
      <Target to={{ onPress }} role="checkbox" aria-checked={on} aria-label={label} ring="inside" style={{ flex: 1, maxHeight: 60, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        {({ hovered }) => (
          <View style={{ width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : undefined, borderWidth: 1.5, borderColor: on || hovered ? c.ink : c.control }}>
            {on ? <Icon icon={CheckIcon} weight="bold" size={10} color={c.paper} /> : null}
          </View>
        )}
      </Target>
    </View>
  );
}

/** Drawn again only when its own record, or how it stands, has changed: not when the rows change places. */
const TableRow = memo(OneRow) as typeof OneRow;
