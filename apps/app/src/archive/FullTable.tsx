/**
 * The archive's full table (docs/knowledge-and-archive.md section 4.2): every item the reader may read,
 * with its number, title, kind, stage, lifecycle, date, version, tags, who added it and its size, sorted
 * by any column. It is the table the export's index lists.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { fileSize, formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTaskSheet } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Card, ErrorState, PageBack, PageHeader, PageSkeleton, Table, Text, type TableColumn } from '../ui';
import { useArchiveItems, type ArchiveItem } from './data';
import { LifecycleChip } from './LifecycleChip';
import { itemHref, itemKind, itemTitle } from './words';

type Row = ArchiveItem & { n: number; name: string; kindWord: string };

const STAGE_ORDER = ['initiating', 'planning', 'executing', 'closing'];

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
  const text = (s: string) => (
    <Text variant="footnote" autoDirection numberOfLines={2}>
      {s}
    </Text>
  );
  const columns: TableColumn<Row>[] = [
    { key: 'n', label: c.number, width: 56, compare: (x, y) => x.n - y.n, cell: (r) => text(formatNumber(t.locale, r.n)) },
    { key: 'title', label: c.title, flex: 3, compare: (x, y) => x.name.localeCompare(y.name), cell: (r) => text(r.name) },
    { key: 'kind', label: c.kind, flex: 2, compare: (x, y) => x.kindWord.localeCompare(y.kindWord), cell: (r) => text(r.kindWord) },
    { key: 'stage', label: c.stage, width: 110, compare: (x, y) => STAGE_ORDER.indexOf(x.stage) - STAGE_ORDER.indexOf(y.stage), cell: (r) => text(a.stages[r.stage]) },
    { key: 'lifecycle', label: c.lifecycle, width: 120, compare: (x, y) => x.lifecycle.localeCompare(y.lifecycle), cell: (r) => <LifecycleChip lifecycle={r.lifecycle} /> },
    { key: 'date', label: c.date, width: 120, compare: (x, y) => x.datedOn.localeCompare(y.datedOn), cell: (r) => text(formatDate(t.locale, r.datedOn, 'medium')) },
    {
      key: 'version',
      label: c.version,
      width: 90,
      compare: (x, y) => (x.version ?? 0) - (y.version ?? 0),
      cell: (r) => text(r.version && r.versions ? interpolate(a.versionOf, { k: formatNumber(t.locale, r.version), n: formatNumber(t.locale, r.versions) }) : ''),
    },
    { key: 'tags', label: c.tags, flex: 1, cell: (r) => text(r.tags.join(' · ')) },
    { key: 'by', label: c.addedBy, flex: 1, compare: (x, y) => (x.addedBy ?? '').localeCompare(y.addedBy ?? ''), cell: (r) => text(r.addedBy ?? '') },
    { key: 'size', label: c.size, width: 90, compare: (x, y) => (x.size ?? 0) - (y.size ?? 0), cell: (r) => text(r.size ? fileSize(t.locale, r.size) : '') },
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
        <Table label={a.fullTableTitle} columns={columns} groups={[{ key: 'all', rows }]} rowKey={(r) => `${r.type}:${r.id}`} onOpen={open} />
      </Card>
    </View>
  );
}
