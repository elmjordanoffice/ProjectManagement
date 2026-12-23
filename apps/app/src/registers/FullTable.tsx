/**
 * A register's full table (docs/spaces-and-registers.md section 6): every column, in the register's
 * order, one tap from its plain list. Wide screens get the table with headings that sort, which scrolls
 * sideways with its first two columns held when a register has more than fit; a phone or a tablet,
 * where columns would not fit, gets each row as a block of labelled lines. "Open" and "All" filter the
 * rows.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Segmented, Sheet, Table, Text, useTableRoom, type TableColumn } from '../ui';
import { useLabelWidth } from '../visuals/Frame';
import { tableFit } from './tableFit';

export interface FullColumn<R> {
  key: string;
  label: string;
  /** The cell in words; empty when the row has nothing for it. */
  text: (row: R) => string;
  compare?: (a: R, b: R) => number;
  width?: number;
  /** A cell that is late or over its budget reads in red, beside its own words. */
  late?: (row: R) => boolean;
}

export function FullTable<R>({
  open,
  onClose,
  title,
  columns,
  rows,
  rowKey,
  isOpen,
  onRow,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  columns: FullColumn<R>[];
  rows: R[];
  rowKey: (row: R) => string;
  /** Whether a row is still open, for the Open filter; without it every row shows. */
  isOpen?: (row: R) => boolean;
  /** Opens a row's sheet. */
  onRow?: (row: R) => void;
}) {
  const t = useTheme();
  const room = useTableRoom(960);
  const [which, setWhich] = useState<'open' | 'all'>('open');
  const shown = isOpen && which === 'open' ? rows.filter(isOpen) : rows;
  const labelWidth = useLabelWidth();
  const fit = tableFit(
    columns.map((c) => ({ width: c.width, heading: labelWidth(c.label, 'caption') })),
    room.width,
  );
  const tableColumns: TableColumn<R>[] = columns.map((c, i) => ({
    key: c.key,
    label: c.label,
    width: c.width || i < fit.held ? fit.least[i] : undefined,
    minWidth: fit.least[i],
    flex: c.width ? undefined : i === 1 ? 2 : 1,
    compare: c.compare ?? ((a, b) => c.text(a).localeCompare(c.text(b), t.locale)),
    cell: (row): ReactNode => (
      <Text variant="footnote" autoDirection numberOfLines={4} tone={c.late?.(row) ? 'danger' : 'primary'}>
        {c.text(row)}
      </Text>
    ),
  }));
  return (
    <Sheet open={open} onClose={onClose} title={title} width={1200} detent="full">
      <View style={{ gap: space[4] }} onLayout={room.onLayout}>
        {isOpen ? (
          <Segmented
            label={t.m.registerPages.tableFilter}
            value={which}
            segments={[
              { value: 'open', label: t.m.registerPages.showOpen },
              { value: 'all', label: t.m.registerPages.showAll },
            ]}
            onChange={setWhich}
          />
        ) : null}
        {room.wide ? (
          <Table label={title} columns={tableColumns} groups={[{ key: 'all', rows: shown }]} rowKey={rowKey} onOpen={onRow} held={fit.held} />
        ) : (
          <View role="list" aria-label={title} style={{ gap: space[3] }}>
            {shown.map((row) => (
              <Card key={rowKey(row)} padding={space[4]}>
                <View role="listitem" style={{ gap: space[2] }}>
                  {columns.map((c) => {
                    const value = c.text(row);
                    if (!value) return null;
                    return (
                      <View key={c.key} style={{ gap: 2 }}>
                        <Text variant="caption" weight="600" tone="muted">
                          {c.label}
                        </Text>
                        <Text variant="footnote" autoDirection>
                          {value}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </Card>
            ))}
          </View>
        )}
      </View>
    </Sheet>
  );
}
