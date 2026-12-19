/**
 * The archive's full table (docs/knowledge-and-archive.md section 4.2): every item the reader may read,
 * with its number, title, kind, stage, lifecycle, date, version, tags, who added it and its size, sorted
 * by any column. It is the table the export's index lists. A computer shows the columns, with the tags
 * under the title; a tablet keeps number, title, kind, stage, lifecycle and date, with the version,
 * size, who added it and the tags under the title; a phone stacks each item in a row of its own.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { fileSize, formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTaskSheet } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Card, ErrorState, PageBack, PageHeader, PageSkeleton, Press, Table, Text, type TableColumn } from '../ui';
import { useArchiveItems, type ArchiveItem } from './data';
import { LifecycleChip } from './LifecycleChip';
import { itemHref, itemKind, itemTitle } from './words';

type Row = ArchiveItem & { n: number; name: string; kindWord: string };

const STAGE_ORDER = ['initiating', 'planning', 'executing', 'closing'];

/**
 * On a phone each item is a stacked row: its title, then its kind, stage and date, then its lifecycle
 * chip, since ten columns cannot sit side by side on a phone (section 3.4).
 */
function StackedRows({ rows, label, onOpen }: { rows: Row[]; label: string; onOpen: (r: Row) => void }) {
  const t = useTheme();
  const a = t.m.archive;
  return (
    <View role="list" aria-label={label}>
      {rows.map((r, i) => (
        <View key={`${r.type}:${r.id}`} role="listitem" style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.c.line }}>
          {/* Named by what the row shows, in its order (WCAG 2.5.3). */}
          <Press
            role="link"
            onPress={() => onOpen(r)}
            ring="inner"
            style={({ hovered }) => ({ paddingVertical: space[3], paddingHorizontal: space[4], gap: 4, minHeight: 44, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
          >
            <Text variant="body" weight="600" autoDirection>
              {r.name}
            </Text>
            <Text variant="footnote" tone="muted">
              {[formatDate(t.locale, r.datedOn, 'medium'), r.kindWord, a.stages[r.stage]].join(' · ')}
            </Text>
            <View style={{ flexDirection: 'row', marginTop: 2 }}>
              <LifecycleChip lifecycle={r.lifecycle} />
            </View>
          </Press>
        </View>
      ))}
    </View>
  );
}

export function FullTable() {
  const t = useTheme();
  const router = useRouter();
  const tasks = useTaskSheet();
  const index = useArchiveItems();
  const a = t.m.archive;
  const c = a.columns;
  const back = <PageBack label={t.m.nav.documents} onPress={() => router.navigate('/plan/documents')} />;
  if (index.isPending) return <PageSkeleton rows={8} />;
  if (!index.data) return <ErrorState onRetry={() => void index.refetch()} detail={index.error?.message} />;
  const rows: Row[] = index.data.items.map((i, n) => ({ ...i, n: n + 1, name: itemTitle(t, i), kindWord: itemKind(t, i) }));
  const text = (s: string, lines = 2) => (
    <Text variant="footnote" autoDirection numberOfLines={lines}>
      {s}
    </Text>
  );
  const version = (r: Row) => (r.version && r.versions ? interpolate(a.versionOf, { k: formatNumber(t.locale, r.version), n: formatNumber(t.locale, r.versions) }) : '');
  const size = (r: Row) => (r.size ? fileSize(t.locale, r.size) : '');
  const tablet = t.layout === 'tablet';
  // A tablet keeps the five columns that tell items apart; the rest go on a line under the title.
  const detail = (r: Row) => (tablet ? [version(r), size(r), r.addedBy ?? '', r.tags.join(' · ')] : [r.tags.join(' · ')]).filter(Boolean).join(' · ');
  const title: TableColumn<Row> = {
    key: 'title',
    label: c.title,
    flex: 1,
    compare: (x, y) => x.name.localeCompare(y.name),
    cell: (r) => (
      <View style={{ gap: 2, minWidth: 0 }}>
        <Text variant="footnote" weight="600" autoDirection numberOfLines={2}>
          {r.name}
        </Text>
        {detail(r) ? (
          <Text variant="caption" tone="muted" autoDirection numberOfLines={2}>
            {detail(r)}
          </Text>
        ) : null}
      </View>
    ),
  };
  const columns: TableColumn<Row>[] = [
    { key: 'n', label: c.number, width: tablet ? 44 : 52, compare: (x, y) => x.n - y.n, cell: (r) => text(formatNumber(t.locale, r.n)) },
    title,
    { key: 'kind', label: c.kind, width: tablet ? 116 : 150, compare: (x, y) => x.kindWord.localeCompare(y.kindWord), cell: (r) => text(r.kindWord) },
    { key: 'stage', label: c.stage, width: tablet ? 92 : 104, compare: (x, y) => STAGE_ORDER.indexOf(x.stage) - STAGE_ORDER.indexOf(y.stage), cell: (r) => text(a.stages[r.stage]) },
    { key: 'lifecycle', label: c.lifecycle, width: tablet ? 108 : 116, compare: (x, y) => x.lifecycle.localeCompare(y.lifecycle), cell: (r) => <LifecycleChip lifecycle={r.lifecycle} /> },
    { key: 'date', label: c.date, width: tablet ? 100 : 116, compare: (x, y) => x.datedOn.localeCompare(y.datedOn), cell: (r) => text(formatDate(t.locale, r.datedOn, 'medium')) },
    ...(tablet
      ? []
      : [
          { key: 'version', label: c.version, width: 112, compare: (x: Row, y: Row) => (x.version ?? 0) - (y.version ?? 0), cell: (r: Row) => text(version(r)) },
          { key: 'by', label: c.addedBy, width: 120, compare: (x: Row, y: Row) => (x.addedBy ?? '').localeCompare(y.addedBy ?? ''), cell: (r: Row) => text(r.addedBy ?? '', 1) },
          { key: 'size', label: c.size, width: 76, compare: (x: Row, y: Row) => (x.size ?? 0) - (y.size ?? 0), cell: (r: Row) => text(size(r), 1) },
        ]),
  ];
  const open = (r: Row) => {
    const href = itemHref(r);
    if (href) router.push(href as never);
    else if (r.taskId) tasks.open(r.taskId);
  };
  return (
    <View style={{ gap: space[2] }}>
      {back}
      <PageHeader title={a.fullTableTitle} compact count={pluralise(t.locale, a.phrases.files, rows.length)} />
      <Card padding={0}>
        {t.layout === 'phone' ? (
          <StackedRows rows={rows} label={a.fullTableTitle} onOpen={open} />
        ) : (
          <Table label={a.fullTableTitle} columns={columns} groups={[{ key: 'all', rows }]} rowKey={(r) => `${r.type}:${r.id}`} onOpen={open} />
        )}
      </Card>
    </View>
  );
}
