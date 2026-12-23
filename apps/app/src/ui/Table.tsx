/**
 * A table for wide screens (UX-48): each row's facts in columns beside its name, under headings
 * that stay in view while the page scrolls and sort the rows. Phones and tablets keep their stacked
 * rows, where columns would not fit. A heading sorts its column one way, then the other, then back
 * to the list's own order, and says which way to screen readers (aria-sort). Rows can sit in
 * groups, such as phases, which a sort keeps: it orders the rows inside each group. A table with more
 * columns than fit scrolls sideways, its first columns held (`held`).
 */
import { useState, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useUnderBar } from '../kit/frame/room';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { CaretDownIcon, CaretUpDownIcon, CaretUpIcon } from './icons';
import { Press } from './Press';
import { Text } from './Text';
import { domProps, isWeb, web } from './web';
import { nextSort, sortRows, type TableSort } from './tableSort';

/** The narrowest a list can be and still read as a table; narrower, it keeps its stacked rows. */
export const TABLE_MIN = 880;

/**
 * Whether a list has room for its table, measured where it is drawn, so Deputy's panel open beside
 * the page counts too. Only on a desktop: a tablet keeps its stacked rows, as a phone does.
 */
export function useTableRoom(min = TABLE_MIN): { wide: boolean; width: number; onLayout: (e: LayoutChangeEvent) => void } {
  const t = useTheme();
  // Before the list is measured, a guess from the window: the sidebar and margins take about 360 points.
  const [width, setWidth] = useState(t.width - 360);
  return { wide: t.layout === 'desktop' && width >= min, width, onLayout: (e) => setWidth(e.nativeEvent.layout.width) };
}

export interface TableColumn<R> {
  key: string;
  label: string;
  /** A fixed width; without one the column shares what is left with the others by `flex`. */
  width?: number;
  /** The least width of a column that shares what is left, so its heading and its words can be read. */
  minWidth?: number;
  flex?: number;
  /** How two rows compare when sorted by this column; a column without one does not sort. */
  compare?: (a: R, b: R) => number;
  cell: (row: R) => ReactNode;
  /** The heading is named for screen readers only, as for a column of check boxes. */
  labelHidden?: boolean;
}

export interface TableGroup<R> {
  key: string;
  /** The group's heading, such as a phase's name, with how many rows it holds. */
  title?: string;
  rows: R[];
  /** Below the group's rows, such as a way to add one. */
  footer?: ReactNode;
}

export function Table<R>({
  label,
  columns,
  groups,
  rowKey,
  onOpen,
  highlighted,
  rowTestID,
  held = 0,
}: {
  label: string;
  columns: TableColumn<R>[];
  groups: TableGroup<R>[];
  rowKey: (row: R) => string;
  /** A pointer anywhere on a row opens it; from the keyboard, the button in its first column does. */
  onOpen?: (row: R) => void;
  /** Rows drawn as chosen. */
  highlighted?: (row: R) => boolean;
  /** A test id for each row, for checks that find a row by what it holds. */
  rowTestID?: (row: R) => string | undefined;
  /**
   * When the columns together are wider than the page: how many of the first ones stay in view while
   * the others scroll sideways beside them. The table then scrolls in a frame of its own, with its
   * headings still at the top. Each held column needs a `width`, and the rest a `width` or a `minWidth`.
   */
  held?: number;
}) {
  const t = useTheme();
  const [sort, setSort] = useState<TableSort | null>(null);
  const sortedBy = sort ? columns.find((c) => c.key === sort.key) : undefined;
  const sideways = held > 0;
  // One that scrolls sideways scrolls in a frame of its own, which no bar covers.
  const bar = useUnderBar();
  const head = sideways ? 0 : bar;
  const size = (c: TableColumn<R>) => (c.width ? { width: c.width, ...(sideways ? { flexShrink: 0 } : null) } : { flex: c.flex ?? 1, minWidth: c.minWidth ?? 0 });
  const least = columns.reduce((sum, c) => sum + (c.width ?? c.minWidth ?? 0), 0);
  // A held column keeps its place at the start, on the card's own ground, while the others pass under it.
  const hold = (i: number) =>
    i < held
      ? [{ zIndex: 1, backgroundColor: t.c.card }, web({ position: 'sticky', insetInlineStart: columns.slice(0, i).reduce((sum, c) => sum + (c.width ?? 0), 0) })]
      : null;
  const cellPad = { paddingHorizontal: space[2] };
  const full = (children: ReactNode) => (
    <View role="row">
      <View role="cell" {...domProps({ 'aria-colspan': columns.length })}>
        {children}
      </View>
    </View>
  );
  const table = (
    <View role="table" aria-label={label} style={sideways ? { minWidth: least } : undefined}>
      {/* The headings stay at the top of the window, or under a phone's bar, while the rows scroll under them. */}
      <View
        role="row"
        style={[
          { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderBottomWidth: 1, borderBottomColor: t.c.line, backgroundColor: t.c.card, zIndex: 1 },
          web({ position: 'sticky', top: head }),
          sideways ? { zIndex: 2 } : null,
        ]}
      >
        {columns.map((c, i) => {
          const direction = sort?.key === c.key ? sort.direction : undefined;
          const heading = (
            <Text variant="caption" weight="600" tone={direction ? undefined : 'muted'} numberOfLines={1} style={c.labelHidden ? { width: 1, height: 1, overflow: 'hidden', opacity: 0 } : undefined}>
              {c.label}
            </Text>
          );
          return (
            <View key={c.key} role="columnheader" {...domProps({ 'aria-sort': c.compare ? (direction ?? 'none') : undefined })} style={[size(c), { justifyContent: 'center' }, hold(i)]}>
              {c.compare ? (
                <Press
                  role="button"
                  onPress={() => setSort(nextSort(sort, c.key))}
                  ring="inner"
                  style={({ hovered }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    alignSelf: 'flex-start',
                    gap: 4,
                    minHeight: 32,
                    ...cellPad,
                    borderRadius: radius.s,
                    backgroundColor: hovered ? t.c.glassHover : 'transparent',
                  })}
                >
                  {heading}
                  <Icon icon={direction === 'ascending' ? CaretUpIcon : direction === 'descending' ? CaretDownIcon : CaretUpDownIcon} size={12} color={direction ? t.c.ink : t.c.inkMuted} />
                </Press>
              ) : (
                <View style={cellPad}>{heading}</View>
              )}
            </View>
          );
        })}
      </View>
      {groups.map((g) => (
        <View key={g.key} role="rowgroup" aria-label={g.title}>
          {g.title
            ? full(
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], paddingHorizontal: space[2], paddingTop: space[4], paddingBottom: space[1] }}>
                  <Text variant="headline" level={2} autoDirection>
                    {g.title}
                  </Text>
                  <Text variant="footnote" tone="muted" tabular>
                    {g.rows.length}
                  </Text>
                </View>,
              )
            : null}
          {sortRows(g.rows, sortedBy?.compare, sort?.direction ?? 'ascending').map((row) => (
            <Press
              key={rowKey(row)}
              role="row"
              testID={rowTestID?.(row)}
              focusable={false}
              onPress={onOpen ? () => onOpen(row) : undefined}
              style={({ hovered }) => [
                { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderTopWidth: 1, borderTopColor: t.c.line },
                { backgroundColor: highlighted?.(row) ? t.c.fill : hovered ? t.c.glassHover : 'transparent' },
                onOpen ? null : web({ cursor: 'default' }),
              ]}
            >
              {columns.map((c, i) => (
                <View key={c.key} role="cell" style={[size(c), cellPad, { paddingVertical: space[2] }, i < held ? { alignSelf: 'stretch', justifyContent: 'center' } : null, hold(i)]}>
                  {c.cell(row)}
                </View>
              ))}
            </Press>
          ))}
          {g.footer ? full(g.footer) : null}
        </View>
      ))}
    </View>
  );
  if (!sideways) return table;
  return isWeb ? <View style={web({ overflow: 'auto', maxHeight: 'calc(86dvh - 180px)' })}>{table}</View> : <ScrollView horizontal>{table}</ScrollView>;
}
