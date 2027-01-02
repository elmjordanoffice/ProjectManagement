import { memo, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useWidthOnPaper } from '../../theme/sheet';
import { Icon } from '../../ui/Icon';
import { ArrowDownIcon, ArrowUpIcon, CaretDownIcon, CaretRightIcon, CheckIcon } from '../../ui/icons';
import { domProps, isWeb, rowMark, web } from '../../ui/web';
import { OWN_INKS } from '../edge';
import { usePageWidth } from '../Page';
import { useLook } from '../look';
import { ByArrows, Target, type TargetNode } from '../Target';
import { HEARD, Words } from '../Words';
import { useFootRoom } from '../Workbench';
import { formatNumber, partsWords } from '@almodeer/i18n';
import { ChangeCell, NotKept, Typed, type Leaving } from './Cells';
import type { CellChange, Column, FullTableProps, TableGroup } from './contract';
import { columnWidths, EDGE, movedOn, nextOn, partsOver, pastEdge } from './columns';
import { useFold } from './Fold';
import { Row, Rows } from './Rows';
import { nextSort, sorted, type Sort } from './sort';
import { AT_LAST, COMES, FRAMES, onHand, useStays } from './stays';
import type { At } from './tableKeys';
import { useTell } from './tell';
import { cellKey, useRefused, type Refusal } from './useRefused';
import { useTableKeys } from './useTableKeys';

/** Between one column's words and the next's. */
const PAD = 12;
/** The mark of the row that is open, and its ground, start this much before the lines. */
const MARK = 8;
/** What a tick takes before the name. */
const TICK = 32;
/** A group's head. */
const GROUP = 48;
/** The names over the titles, where columns are parts of one thing. */
const OVER = 30;
/** How much of a row the name takes at most where something spans the rest. */
const SPANS = 0.45;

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
  const { groups, foot, total } = props;
  const all = total ? <Total {...total} /> : null;
  if (!groups)
    return (
      <>
        <ListRows {...props} />
        {all}
      </>
    );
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
      {all}
      {foot}
    </>
  );
}

/** What all the rows of a phone's list come to, under a line of ink. */
function Total({ name, note, end }: NonNullable<FullTableProps<unknown>['total']>) {
  const { c } = useLook();
  return (
    <View style={{ borderTopWidth: 1, borderColor: c.planned }}>
      <Rows label={name}>
        <Row name={name} note={note} end={end} />
      </Rows>
    </View>
  );
}

function ListRows<R>({ label, columns, rows, idOf, entry, onOpen, opens, chosen = null }: FullTableProps<R>) {
  const all = useMemo(() => rows.map((row) => ({ id: idOf(row), row })), [rows, idOf]);
  const keyOf = (id: string) => `row:${id}`;
  const { shown, more } = useFold(all, false, keyOf);
  const first = columns[0]!;
  return (
    <>
      <Rows label={label}>
        {shown.map(({ id, row }) => (
          <Row key={id} landing={keyOf(id)} name={first.cell(row)} here={id === chosen} {...entry(row)} {...(onOpen && (!opens || opens(row)) ? { open: { onPress: () => onOpen(row) } } : null)} />
        ))}
      </Rows>
      {more}
    </>
  );
}

/** A group's name and how many it holds, on the same line down the page whether it folds or not. One that folds is pressed anywhere on them. */
function GroupHead<R>({ group: { name, rows, fold, end }, level }: { group: TableGroup<R>; level: 2 | 3 }) {
  const { c, layout, locale, rtl, scale } = useLook();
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
  // Beside what stands at the line's other end, the name keeps its one line and the other gives way.
  const line = { flexDirection: 'row', alignItems: 'center', gap: phone ? 10 : 14, minHeight: phone ? 44 : GROUP, flexShrink: end && !phone && scale < 1.3 ? 0 : 1 } as const;
  if (!fold) return <View style={line}>{words}</View>;
  return (
    <Target to={{ onPress: fold.onFold }} aria-expanded={fold.open} ring="inside" style={line}>
      {words}
      <View style={rtl && !fold.open ? { transform: [{ scaleX: -1 }] } : undefined}>
        <Icon icon={fold.open ? CaretDownIcon : CaretRightIcon} weight="bold" size={phone ? 14 : 12} color={c.ink} />
      </View>
    </Target>
  );
}

/** What rolls, as the browser has it. */
const nodeOf = (roller: ComponentRef<typeof ScrollView> | null) => (isWeb && roller ? (roller.getScrollableNode() as unknown as HTMLElement) : null);

function AsTable<R>({ label, columns, rows, idOf, onOpen, opens, chosen = null, groups, ticks, span, total, foot: under, beyond: called, hold }: FullTableProps<R>) {
  const { c, dir, layout, locale, rtl, scale, still } = useLook();
  const foot = useFootRoom();
  const [room, setRoom] = useState<number | null>(null);
  // Come back to from a row's own page, it is in the order it was left in, with the same rows in sight.
  const own = useStays();
  const place = `table:${label}`;
  const [sort, setSort] = useState(() => (own.get(place) as Left | undefined)?.sort ?? null);
  const left = useRef<Left>({ x: 0, y: 0, ...(own.get(place) as Left | undefined), sort });
  const leaves = (now: Partial<Left>) => void own.set(place, Object.assign(left.current, now));
  const roller = useRef<ComponentRef<typeof ScrollView>>(null);
  // Its rows and the room it has get their true heights only as the page is laid out, so for a moment each new height puts it where it was again, unless a hand is on the page.
  const coming = useRef(isWeb && (left.current.x !== 0 || left.current.y !== 0));
  const comes = useCallback(() => {
    const node = nodeOf(roller.current);
    if (!node || !coming.current) return true;
    const { x, y } = left.current;
    if (Math.abs(node.scrollLeft - x) < 1 && Math.abs(node.scrollTop - y) < 1) return true;
    [node.scrollLeft, node.scrollTop] = [x, y];
    return false;
  }, []);
  useLayoutEffect(() => void comes(), [comes, room]);
  useEffect(() => onHand(() => (coming.current = false)), []);
  // The moment is over once it has stood there for as many frames as a fast device draws in it: a slow one may take seconds to give the rows their heights.
  useEffect(() => {
    const began = performance.now();
    let frame = 0;
    let drawn = 0;
    let stood = 0;
    const step = () => {
      if (!coming.current) return;
      drawn++;
      stood = comes() ? stood + 1 : 0;
      const took = performance.now() - began;
      // It may never stand there again, with fewer rows than it had.
      if (took >= COMES && (stood >= FRAMES || (drawn >= FRAMES && took >= AT_LAST))) coming.current = false;
      else frame = requestAnimationFrame(step);
    };
    if (coming.current) frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [comes]);
  // Its place is read as it goes: the last of a scroll is told a moment after it, when the table may be gone.
  useLayoutEffect(
    () => () => {
      const node = nodeOf(roller.current);
      if (node && !coming.current) own.set(place, Object.assign(left.current, { x: node.scrollLeft, y: node.scrollTop }));
    },
    [own, place],
  );
  const by = columns.find((column) => column.id === sort?.id)?.sort;
  const { shown, heads } = useMemo(() => {
    const inOrder = (all: readonly R[]) => (sort && by ? sorted(all, by, sort.down, locale) : all);
    return groups ? { shown: [], heads: groups.map((group) => ({ group, rows: group.fold?.open === false ? [] : inOrder(group.rows) })) } : { shown: inOrder(rows), heads: null };
  }, [rows, groups, sort, by, locale]);
  const inTurn = useMemo(() => (heads ? heads.flatMap(({ rows: all }) => all) : shown), [heads, shown]);
  const ids = useMemo(() => inTurn.map(idOf), [inTurn, idOf]);
  const recordOf = useMemo(() => new Map(ids.map((id, i) => [id, inTurn[i]!])), [ids, inTurn]);
  const { refused, noted, seen } = useRefused(own, `refused:${label}`, locale);
  const w = partsWords(locale).table;
  const tell = useTell();
  const area = useRef<ComponentRef<typeof View>>(null);
  useWidthOnPaper(area, setRoom);
  const changes = (id: string, column: Column<R>) => (span?.(recordOf.get(id)!) ? null : (column.change?.(recordOf.get(id)!) ?? null));
  const keys = useTableKeys(area, {
    rows: ids,
    cells: (id) => columns.filter((column, i) => i > 0 && changes(id, column)).map((column) => column.id),
    names: (id) => !!changes(id, columns[0]!),
    chosen: ticks?.chosen ?? null,
    onChoose: (all) => {
      // What spans a row isn't a record yet, so it has no tick.
      const next = new Set([...all].filter((id) => !span || !recordOf.has(id) || !span(recordOf.get(id)!)));
      ticks!.onChoose(next);
      tell(w.chosen(ids.filter((id) => next.has(id)).length));
    },
    onLetter: ({ row, cell }, letter) => {
      const change = changes(row, columns.find((column) => column.id === cell)!);
      const way = change?.as === 'one' ? change.ways.find((x) => x.key === letter) : undefined;
      if (!way || change?.as !== 'one') return false;
      if (!way.on) void noted({ row, cell }, change).onGive(way.id);
      return true;
    },
  });
  useImperativeHandle(hold, () => ({ back: keys.back }));
  const { leave } = keys;
  const onLeave = useCallback(
    (from: At, how: Leaving) => {
      seen(from);
      leave(from, how);
    },
    [seen, leave],
  );
  const about = useId();
  const beneath = useId();
  const { page } = usePageWidth();
  const touch = layout !== 'desktop';
  const wide = room ?? page.width;
  const ticked = !!ticks;
  const { least, slides, cells, wides } = useMemo(() => {
    const { widths, slides, under } = columnWidths(columns.map((column, i) => (ticked && i === 0 && column.width !== 'rest' ? column.width + TICK : column.width)), wide, scale);
    return {
      slides,
      wides: widths,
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
  const [past, setPast] = useState(0);
  const says = !!called && slides;
  /** The line over the head that says it. */
  const strip = says ? (touch ? 44 : 32) : 0;
  useAnimatedReaction(
    () => (says ? pastEdge(wides, moved.get(), wide) : 0),
    (now, was) => {
      if (now !== was) scheduleOnRN(setPast, now);
    },
    [says, wides, wide],
  );
  const slider = useAnimatedRef<Animated.ScrollView>();
  const goOn = () => {
    const next = nextOn(wides, past, far);
    const node = isWeb ? nodeOf(roller.current) : null;
    if (!node) return slider.current?.scrollTo({ x: rtl ? far - next : next, animated: !still });
    // Only this press goes there smoothly: what puts the table back in its place does it at once.
    node.style.scrollBehavior = still ? '' : 'smooth';
    node.scrollLeft = rtl ? -next : next;
    node.style.scrollBehavior = '';
  };

  const order = (next: Sort | null) => {
    setSort(next);
    leaves({ sort: next });
  };
  const told = columns.some(({ over }) => over);
  // What stands over the rows stays at the window's top while they go by under it.
  const stays = web({ position: 'sticky', top: 0, zIndex: 10 });
  const titles = (
    <View role="row" style={[{ flexDirection: 'row', minHeight: touch ? 44 : 40, backgroundColor: c.paper }, told ? null : stays]}>
      {columns.map((column, i) => {
        const on = sort?.id === column.id;
        const title = (hovered: boolean) => (
          <Words as="small" weight={on ? '600' : '500'} tone={on || hovered ? 'ink' : 'mute'} align={column.end ? 'end' : 'start'}>
            {column.title}
          </Words>
        );
        return (
          <Cell key={column.id} first={i === 0} role="columnheader" slide={slide} lit={false} line={c.planned} {...domProps({ 'aria-sort': on ? (sort!.down ? 'descending' : 'ascending') : column.sort ? 'none' : undefined })} style={cells[i]!}>
            {column.sort ? (
              <Target to={{ onPress: () => order(nextSort(sort, column.id)) }} aria-label={column.over ? `${column.over}: ${column.title}` : undefined} ring="inside" style={{ flex: 1, flexDirection: column.end ? 'row-reverse' : 'row', alignItems: 'center', gap: 5, minWidth: touch ? 44 : 24 }}>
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
  // What several columns are parts of stands once over them, with a line as wide as they are. It is heard with each of their titles.
  const head = told ? (
    <View style={[{ backgroundColor: c.paper }, stays]}>
      <View aria-hidden style={{ flexDirection: 'row' }}>
        {partsOver(columns).map(({ over, from, to }) => {
          const width = cells.slice(from, to).reduce((sum, cell) => sum + (cell.width as number), 0);
          const name = over ? (
            <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: c.hair }}>
              <Words as="small" weight="600">
                {over}
              </Words>
            </View>
          ) : null;
          return (
            <Cell key={from} first={from === 0} role="cell" slide={slide} lit={false} line="transparent" style={{ width, minHeight: OVER * scale, paddingStart: from ? PAD : MARK, paddingEnd: PAD }}>
              {name}
            </Cell>
          );
        })}
      </View>
      {titles}
    </View>
  ) : (
    titles
  );
  const drawn = (row: R) => {
    const id = idOf(row);
    const its = (at: At | null) => (at?.row === id ? at : null);
    return <TableRow key={id} id={id} row={row} columns={columns} styles={cells} touch={touch} slide={slide} on={id === chosen} onOpen={onOpen} opens={!opens || opens(row)} ticked={ticks?.chosen.has(id)} onTick={ticks ? keys.pick : undefined} tickLabel={ticks?.label} span={span} room={wide} at={its(keys.at)} stop={its(keys.stop)} open={its(keys.open)} onCell={keys.press} onLeave={onLeave} refused={refused.get(id)} noted={noted} />;
  };
  /** A group's head is as wide as the window, however wide its rows are, and stays in it while they slide. */
  const headOf = (group: TableGroup<R>) => (
    <View key={`head:${group.id}`} role="row" style={[{ backgroundColor: c.paper, paddingStart: MARK }, web({ position: 'sticky', top: (touch ? 44 : 40) + (told ? OVER * scale : 0), zIndex: 3 })]}>
      <View role="rowheader" style={[{ flexDirection: 'row', alignItems: 'center', gap: 16, width: wide, paddingEnd: slides ? EDGE : 0 }, web({ position: 'sticky', insetInlineStart: `${MARK}px` })]}>
        <GroupHead group={group} level={3} />
        {group.end ? <View style={{ marginStart: 'auto', flexShrink: 1 }}>{group.end}</View> : null}
      </View>
      <Line start={MARK} colour={c.hair} />
    </View>
  );
  const sums = total ? (
    <View role="row" style={{ flexDirection: 'row', minHeight: touch ? 52 : 44 }}>
      {columns.map((column, i) => (
        <Cell key={column.id} first={i === 0} role={i ? 'cell' : 'rowheader'} slide={slide} lit={false} line="transparent" style={cells[i]!}>
          {i ? (
            total.sums[column.id]
          ) : (
            <Words as="note" weight="600">
              {total.name}
            </Words>
          )}
        </Cell>
      ))}
    </View>
  ) : null;
  // What stands under the rows is no row of the table, so nobody hears one too many: it is the table's description.
  const last = under ? (
    <View id={beneath} style={[{ paddingStart: MARK, paddingTop: 14, width: wide }, web({ position: 'sticky', insetInlineStart: 0 })]}>
      {under}
    </View>
  ) : null;
  const count = (heads ? heads.reduce((sum, { rows: all }) => sum + all.length + 1, 0) : rows.length) + (total ? 1 : 0);
  const worked = !!onOpen;
  const table = { role: 'table' as const, 'aria-label': label, ...domProps({ 'aria-rowcount': count + 1, 'aria-describedby': [worked ? about : null, under ? beneath : null].filter(Boolean).join(' ') || undefined }) };
  return (
    <View
      ref={area}
      onLayout={(e) => {
        setRoom(e.nativeEvent.layout.width);
        comes();
      }}
      style={{ flex: 1, minHeight: 0, direction: dir }}>
      {isWeb && worked ? (
        <Words id={about} aria-hidden style={HEARD}>
          {w.keys({ changes: columns.some((column) => column.change), chooses: ticked })}
        </Words>
      ) : null}
      {says ? (
        <View style={{ minHeight: strip, alignItems: 'flex-end', justifyContent: 'center' }}>
          {past ? (
            <Target to={{ onPress: goOn }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: strip }}>
              {({ hovered }) => (
                <>
                  <Words as="note" weight="600" balance={false} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                    {called(past)}
                  </Words>
                  <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
                    <Icon icon={CaretRightIcon} weight="bold" size={12} color={c.ink} />
                  </View>
                </>
              )}
            </Target>
          ) : null}
        </View>
      ) : null}
      {isWeb ? (
        // Every row stands in the page, so a browser finds a word in any of them.
        <ScrollView
          style={[{ flex: 1, marginStart: -MARK }, web({ overflowX: 'auto', scrollPaddingInlineStart: slides ? `${cells[0]!.width as number}px` : undefined })]}
          contentContainerStyle={{ width: slides ? least : '100%', paddingBottom: foot }}
          ref={roller}
          onContentSizeChange={comes}
          onScroll={({ nativeEvent: { contentOffset: { x, y } } }) => {
            moved.set(Math.abs(x));
            // The last of a scroll is told a moment after it, and reads nought once a row was pressed meanwhile and the table is gone.
            if (!coming.current && roller.current) leaves({ x, y });
          }}
          scrollEventThrottle={16}
        >
          <View {...table}>
            {head}
            {heads
              ? heads.map(({ group, rows: all }) => (
                  <View key={group.id} role="rowgroup">
                    {headOf(group)}
                    {all.map(drawn)}
                  </View>
                ))
              : shown.map(drawn)}
            {sums}
          </View>
          {last}
        </ScrollView>
      ) : (
        <Animated.ScrollView ref={slider} horizontal scrollEnabled={slides} bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={slides} onScroll={along} scrollEventThrottle={16} style={{ flex: 1, marginStart: -MARK }}>
          <FlatList {...table} style={{ width: slides ? least : wide + MARK }} contentContainerStyle={{ paddingBottom: foot }} data={(heads ? heads.flatMap(({ group, rows: all }) => [{ group }, ...all.map((row) => ({ row }))]) : shown.map((row) => ({ row }))) as Listed<R>[]} keyExtractor={(item) => ('group' in item ? `head:${item.group.id}` : idOf(item.row))} renderItem={({ item }) => ('group' in item ? headOf(item.group) : drawn(item.row))} ListHeaderComponent={head} ListFooterComponent={sums || last ? <>{sums}{last}</> : undefined} stickyHeaderIndices={[0]} />
        </Animated.ScrollView>
      )}
      {slides ? <Animated.View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: strip, bottom: 0, end: 0, width: EDGE, zIndex: 6, backgroundImage: `linear-gradient(${rtl ? 270 : 90}deg, ${c.paper}00, ${c.paper})` }, beyond]} /> : null}
    </View>
  );
}

/** How the table was left: its order, and how far its rows had gone. */
interface Left {
  sort: Sort | null;
  x: number;
  y: number;
}

/** The row on its element, for the keyboard (`useTableKeys`). */
const lineMark = (id: string): object => (isWeb ? { dataSet: { line: id } } : {});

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
  opens: boolean;
  /** Whether it is chosen; undefined where rows can't be. */
  ticked: boolean | undefined;
  onTick: ((id: string) => void) | undefined;
  tickLabel: ((row: R) => string) | undefined;
  span: ((row: R) => ReactNode) | undefined;
  room: number;
  /** Where in this row the keyboard is, where Tab comes to, and which of its cells is being changed; null where that is another row. */
  at: At | null;
  stop: At | null;
  open: At | null;
  onCell: (row: string, column: string) => void;
  onLeave: (from: At, how: Leaving) => void;
  /** What its cells were given and the server didn't keep. */
  refused: Readonly<Record<string, Refusal>> | undefined;
  noted: (at: At, change: CellChange) => CellChange;
}

/** A row is pressed anywhere, and the one that is open has a line of ink at its start. Its name is the button that says so to the keyboard and a screen reader. */
function OneRow<R>({ id, row, columns, styles, touch, slide, on, onOpen, opens, ticked, onTick, tickLabel, span, room, at, stop, open: changing, onCell, onLeave, refused, noted }: TableRowProps<R>) {
  const { c, locale } = useLook();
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
  const open = onOpen && opens ? () => onOpen(row) : undefined;
  const press = open
    ? () => {
        (name.current as unknown as { focus?: () => void } | null)?.focus?.();
        open();
      }
    : undefined;
  const across = span?.(row);
  // Beside a name, what spans the row keeps its room, also where no other column stands to leave it any.
  const named = across && !slide ? Math.min(styles[0]!.width as number, room * SPANS) : (styles[0]!.width as number);
  const changeOf = (column: Column<R>, cell: string | null) => {
    const change = column.change?.(row) ?? null;
    return change && noted({ row: id, cell }, change);
  };
  const rename = across ? null : changeOf(columns[0]!, null);
  const misnamed = refused?.[cellKey(null)];
  const called = columns[0]!.cell(row);
  const its = rename?.said ?? (typeof called === 'string' ? called : '');
  /** A column's cell after the first: something to change where somebody here may, and what it holds. */
  const rest = (column: Column<R>) => {
    const change = changeOf(column, column.id);
    const held = holds(column, false);
    if (!change) return held;
    const mine = (at: At | null) => at?.cell === column.id;
    return (
      <ChangeCell row={id} column={column.id} title={column.title} name={its} change={change} refused={refused?.[column.id]} here={mine(at)} stop={mine(stop)} open={mine(changing)} end={!!column.end} onPress={onCell} onLeave={(how) => onLeave({ row: id, cell: column.id }, how)}>
        {held}
      </ChangeCell>
    );
  };
  const isLit = (s: object) => on || !!ticked || (!!press && !!(s as { hovered?: boolean }).hovered);
  return (
    <Pressable
      role="row"
      accessible={false}
      tabIndex={-1}
      {...lineMark(id)}
      onPress={press}
      disabled={!press}
      {...domProps({ 'aria-current': on ? 'true' : undefined, 'aria-disabled': undefined })}
      style={(s) => [{ flexDirection: 'row', minHeight: touch ? 52 : 44 }, isLit(s) ? lit : plain, web({ outlineStyle: 'none', cursor: press ? 'pointer' : 'auto' })]}
    >
      {(s) => (
        <ByArrows.Provider value={isWeb && !!onOpen}>
          {columns.slice(0, across ? 1 : undefined).map((column, i) => (
            <Cell key={column.id} first={i === 0} role={i ? 'cell' : 'rowheader'} slide={slide} lit={isLit(s)} line={c.hair} style={{ ...styles[i]!, ...(i ? null : { width: named }), paddingVertical: 6 }}>
              {i === 0 && on ? <View aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width: 2, backgroundColor: c.ink }} /> : null}
              {i === 0 && onTick && !across ? <TickBox on={!!ticked} label={tickLabel!(row)} onPress={() => onTick(id)} /> : null}
              {i > 0 ? (
                rest(column)
              ) : rename?.as === 'words' && changing?.cell === null ? (
                <Typed change={rename} refused={misnamed} label={column.title} onLeave={(how) => onLeave({ row: id, cell: null }, how)} />
              ) : open ? (
                <Target ref={name} to={{ onPress: open }} {...rowMark(id)} tabIndex={isWeb ? (stop?.cell === null ? 0 : -1) : undefined} style={{ minHeight: 24, justifyContent: 'center' }}>
                  {({ hovered }) => holds(column, true, hovered)}
                </Target>
              ) : onOpen ? (
                <GonePast id={id} stop={stop?.cell === null}>
                  {holds(column, true)}
                </GonePast>
              ) : (
                holds(column, true)
              )}
              {i === 0 && misnamed && changing?.cell !== null ? <NotKept words={partsWords(locale).table.refused({ typed: true, said: misnamed.said })} /> : null}
            </Cell>
          ))}
          {across ? (
            <View role="cell" style={{ width: room - named + MARK - (slide ? EDGE : 0), justifyContent: 'center', paddingStart: PAD, paddingVertical: 6 }}>
              {across}
            </View>
          ) : null}
          <Line start={named} colour={c.hair} />
        </ByArrows.Provider>
      )}
    </Pressable>
  );
}

/** The name of a row that opens nothing, in a table whose others do: the arrows come to it and go on, and it is only read. */
function GonePast({ id, stop, children }: { id: string; stop: boolean; children: ReactNode }) {
  const { c, focusRing, keyboard } = useLook();
  const [on, setOn] = useState(false);
  return (
    <View {...rowMark(id)} tabIndex={isWeb ? (stop ? 0 : -1) : undefined} onFocus={() => setOn(true)} onBlur={() => setOn(false)} style={[{ minHeight: 24, justifyContent: 'center' }, web({ outlineStyle: 'none' }), on && keyboard ? { borderRadius: 6, outlineStyle: 'solid', outlineWidth: focusRing, outlineColor: c.focus, outlineOffset: 3 } : null]}>
      {children}
    </View>
  );
}

/** Whether a row is chosen. Square, since a round one marks a task done. Its place is the cell's start, so the names stay under each other. */
function TickBox({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { c } = useLook();
  return (
    <View style={{ position: 'absolute', top: 0, bottom: 0, start: MARK - 8, width: TICK + 4, justifyContent: 'center' }}>
      <Target to={{ onPress }} role="checkbox" aria-checked={on} aria-label={label} ring="inside" style={{ flex: 1, maxHeight: 60, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        {({ hovered }) => (
          <View style={[{ width: 16, height: 16, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : undefined, borderWidth: 1.5, borderColor: on || hovered ? c.ink : c.control }, OWN_INKS]}>
            {on ? <Icon icon={CheckIcon} weight="bold" size={10} color={c.paper} /> : null}
          </View>
        )}
      </Target>
    </View>
  );
}

/** Drawn again only when its own record, or how it stands, has changed: not when the rows change places. */
const TableRow = memo(OneRow) as typeof OneRow;
