import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../ui/Icon';
import { ArrowDownIcon, ArrowUpIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import { usePageWidth } from '../Brief';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { useFootRoom } from '../Workbench';
import type { Column, FullTableProps } from './contract';
import { columnWidths, EDGE } from './columns';
import { nextSort, sorted, type Sort } from './sort';

/** Between one column's words and the next's. */
const PAD = 12;
/** The rows start this much before their words, so the line of ink on the one that is open touches none of them. */
const MARK = 8;

/**
 * One row a record, a line between two rows and none down them. Its heading stays at the top. Where the columns need
 * more than the window has, the rest slides under the first, so what a row is called is always in sight.
 */
export function FullTable<R>({ label, columns, rows, idOf, onOpen, chosen = null }: FullTableProps<R>) {
  const { c, dir, layout, locale, scale } = useLook();
  const foot = useFootRoom();
  const [room, setRoom] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  // Whether some of it has gone under the first column.
  const [slid, setSlid] = useState(false);
  const by = columns.find((column) => column.id === sort?.id)?.sort;
  const shown = sort && by ? sorted(rows, by, sort.down, locale) : rows;
  const { page } = usePageWidth();
  const { widths, slides, under } = columnWidths(columns.map((column) => column.width), room ?? page.width, scale);
  const least = widths.reduce((sum, width) => sum + width, MARK);
  const touch = layout !== 'desktop';
  const cell = (column: Column<R>, i: number) => [
    { width: widths[i]! + (i ? 0 : MARK), justifyContent: 'center' as const, paddingStart: (i ? PAD : MARK) + (i === under && !column.end ? EDGE : 0), paddingEnd: PAD, alignItems: column.end ? ('flex-end' as const) : ('stretch' as const) },
    i === 0 && slides ? web({ position: 'sticky', insetInlineStart: 0, zIndex: 2, backgroundColor: 'inherit', backgroundImage: 'inherit' }) : null,
  ];

  const head = (
    <View role="row" style={{ flexDirection: 'row', minHeight: touch ? 44 : 40, backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.planned }}>
      {columns.map((column, i) => {
        const on = sort?.id === column.id;
        const title = (hovered: boolean) => (
          <Words as="small" weight={on ? '600' : '500'} tone={on || hovered ? 'ink' : 'mute'}>
            {column.title}
          </Words>
        );
        return (
          <View key={column.id} role="columnheader" {...domProps({ 'aria-sort': on ? (sort!.down ? 'descending' : 'ascending') : column.sort ? 'none' : undefined })} style={cell(column, i)}>
            {i === 0 && slid ? <Edge /> : null}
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
          </View>
        );
      })}
    </View>
  );
  const body = (
    <ScrollView
      style={[{ flex: 1, marginStart: -MARK }, web({ overflowX: 'auto' })]}
      contentContainerStyle={{ width: slides ? least : '100%', paddingBottom: foot }}
      stickyHeaderIndices={[0]}
      role="table"
      aria-label={label}
      onScroll={(e) => setSlid(slides && Math.abs(e.nativeEvent.contentOffset.x) > 1)}
      scrollEventThrottle={32}
      {...domProps({ 'aria-rowcount': rows.length + 1 })}
    >
      {head}
      {shown.map((row) => (
        <TableRow key={idOf(row)} cells={columns.map((column) => ({ id: column.id, end: !!column.end, holds: column.cell(row) }))} styles={columns.map(cell)} touch={touch} slid={slid} on={idOf(row) === chosen} open={onOpen ? () => onOpen(row) : undefined} />
      ))}
    </ScrollView>
  );
  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flex: 1, minHeight: 0, direction: dir }}>
      {slides && !isWeb ? (
        <ScrollView horizontal>
          <View style={{ width: least }}>{body}</View>
        </ScrollView>
      ) : (
        body
      )}
    </View>
  );
}

/** The first column's edge, while something is under it. */
function Edge() {
  const { c, rtl } = useLook();
  return <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, start: '100%', width: 10 }, web({ backgroundImage: `linear-gradient(${rtl ? -90 : 90}deg, ${c.hover}, transparent)` })]} />;
}

interface TableRowProps {
  cells: readonly { id: string; end: boolean; holds: ReactNode }[];
  styles: readonly object[];
  touch: boolean;
  slid: boolean;
  on: boolean;
  open: (() => void) | undefined;
}

/** A row is pressed anywhere, and the one that is open has a line of ink at its start. Its name is the button that says so to the keyboard and a screen reader. */
function TableRow({ cells, styles, touch, slid, on, open }: TableRowProps) {
  const { c } = useLook();
  const name = useRef<TargetNode>(null);
  const holds = ({ holds, end }: TableRowProps['cells'][number], first: boolean, under = false) =>
    typeof holds === 'string' || typeof holds === 'number' ? (
      <Words as="note" record={first} balance={false} weight={first ? '500' : undefined} figures={end} align={end ? 'end' : 'start'} style={under ? { textDecorationLine: 'underline' } : undefined}>
        {holds}
      </Words>
    ) : (
      holds
    );
  const press = open
    ? () => {
        (name.current as unknown as { focus?: () => void } | null)?.focus?.();
        open();
      }
    : undefined;
  return (
    <Pressable
      role="row"
      accessible={false}
      tabIndex={-1}
      onPress={press}
      disabled={!press}
      {...domProps({ 'aria-current': on ? 'true' : undefined, 'aria-disabled': undefined })}
      style={(s) => [
        { flexDirection: 'row', minHeight: touch ? 52 : 44, backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.hair },
        web({ outlineStyle: 'none', cursor: press ? 'pointer' : 'auto' }),
        on || ((s as { hovered?: boolean }).hovered && press) ? web({ backgroundImage: `linear-gradient(${c.hover}, ${c.hover})` }) : null,
      ]}
    >
      {cells.map((cell, i) => (
        <View key={cell.id} role={i ? 'cell' : 'rowheader'} style={[styles[i], { paddingVertical: 6 }]}>
          {i === 0 && on ? <View aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width: 2, backgroundColor: c.ink }} /> : null}
          {i === 0 && slid ? <Edge /> : null}
          {i === 0 && open ? (
            <Target ref={name} to={{ onPress: open }} style={{ minHeight: 24, justifyContent: 'center' }}>
              {({ hovered }) => holds(cell, true, hovered)}
            </Target>
          ) : (
            holds(cell, i === 0)
          )}
        </View>
      ))}
    </Pressable>
  );
}
