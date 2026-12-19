/**
 * Plan → Documents → Files (docs/knowledge-and-archive.md sections 3.2 and 4.2): "Where is that file?"
 * The sentence first, then the grid of thumbnails, what waits for the person first and then the newest,
 * up to 12 on a computer and 6 on a phone before "Show all"; groups by kind, stage or month, each giving
 * every item exactly once; filters by tag, lifecycle, who added it and words; and the full table one tap
 * deeper. The managers add files here and export the archive.
 */
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { groupItems, matchesFilters, type ArchiveGrouping, type FileLifecycle } from '@almodeer/domain';
import { filesSentence } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Icon, IconButton, PageHeader, PageSkeleton, Segmented, Text, TextField } from '../ui';
import { useScrollFade } from '../ui/scrollFade';
import { ArchiveIcon, FilesIcon, FunnelIcon, TableIcon, UploadSimpleIcon } from '../ui/icons';
import { AddFileSheet } from './AddFileSheet';
import { ArchiveGrid } from './ArchiveGrid';
import { useArchiveItems, useThumbnails, type ArchiveItem } from './data';
import { ExportPanel } from './ExportPanel';
import { FilterSelect } from './FilterSelect';
import { KeepTaskFileSheet } from './KeepTaskFileSheet';
import { itemHref, itemTitle } from './words';

const STAGE_WORD = { initiating: 'initiating', planning: 'planning', executing: 'executing', closing: 'closing' } as const;

export function FilesView({ views }: { views: React.ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  const { project } = useSession();
  const tasks = useTaskSheet();
  const index = useArchiveItems();
  const thumbs = useThumbnails();
  const [grouping, setGrouping] = useState<ArchiveGrouping | 'none'>('none');
  const [tag, setTag] = useState<string | null>(null);
  const [lifecycle, setLifecycle] = useState<FileLifecycle | null>(null);
  const [addedBy, setAddedBy] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [keeping, setKeeping] = useState<ArchiveItem | null>(null);
  const [filtering, setFiltering] = useState(false);
  const fade = useScrollFade({ horizontal: true, rtl: t.dir === 'rtl' });
  const a = t.m.archive;

  const data = index.data;
  const shown = useMemo(
    () =>
      (data?.items ?? []).filter((i) =>
        matchesFilters(
          { tags: i.tags, lifecycle: i.lifecycle, addedBy: i.addedBy, searchable: [itemTitle(t, i), i.description ?? '', i.tags.join(' '), i.fileName ?? ''].join(' ') },
          { tag, lifecycle, addedBy, words: words.trim() || null },
        ),
      ),
    [data, tag, lifecycle, addedBy, words, t],
  );
  if (index.isPending) return <PageSkeleton rows={3} />;
  if (!data) return <ErrorState onRetry={() => void index.refetch()} detail={index.error?.message} />;
  const manages = data.manages && !data.archived;
  const open = (item: ArchiveItem) => {
    const href = itemHref(item);
    if (href) router.push(href as never);
    // A manager may keep a task's file in the archive; everyone else opens its task.
    else if (item.type === 'task_file' && manages) setKeeping(item);
    else if (item.taskId) tasks.open(item.taskId);
  };
  const filtered = !!(tag || lifecycle || addedBy || words.trim());
  const limit = t.layout === 'phone' ? 6 : 12;
  const sentence = filesSentence(t.locale, { count: data.items.length, waiting: data.waiting, latestOn: data.latestOn, manages: data.manages });
  const projectTags = [...new Set(data.items.flatMap((i) => i.tags))];
  const people = [...new Set(data.items.map((i) => i.addedBy).filter((n): n is string => !!n))].sort();
  const lifecycles = [...new Set(data.items.map((i) => i.lifecycle))];

  const phone = t.layout === 'phone';
  const groupingControl = (
    <Segmented
      label={a.groupsLabel}
      value={grouping}
      segments={[
        { value: 'none' as const, label: a.groups.none },
        { value: 'kind' as const, label: a.groups.kind },
        { value: 'stage' as const, label: a.groups.stage },
        { value: 'month' as const, label: a.groups.month },
      ]}
      onChange={setGrouping}
    />
  );
  const grid = (items: ArchiveItem[], label: string) => <ArchiveGrid items={items} thumbnails={thumbs.data ?? {}} onOpen={open} label={label} />;

  return (
    <View>
      <PageHeader title={t.m.documents.title} main={manages ? { label: a.add.action, icon: UploadSimpleIcon, onPress: () => setAdding(true) } : undefined} />
      {/* The page's answer first, in a sentence (section 3.2). */}
      <Text variant="headline" weight="400" role="status" style={{ marginTop: -space[4], marginBottom: space[6] }}>
        {sentence}
      </Text>
      {views}
      {data.items.length === 0 ? (
        <EmptyState icon={FilesIcon} title={a.sentence.none} body={manages ? a.add.sharingHint : t.m.documents.emptyBody} action={manages ? { label: a.add.action, onPress: () => setAdding(true) } : undefined} />
      ) : (
        <View style={{ gap: space[4] }}>
          {phone ? (
            // On a phone the grouping scrolls sideways under an edge fade, and the full table and the
            // filters are icon buttons at its end, so the files come first.
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} {...fade.props} style={[{ flex: 1 }, fade.style]}>
                {groupingControl}
              </ScrollView>
              <IconButton icon={TableIcon} label={a.fullTable} onPress={() => router.push('/plan/documents/all')} />
              <IconButton icon={FunnelIcon} label={a.filters.label} selected={filtering || filtered} aria-expanded={filtering || filtered} onPress={() => setFiltering(!filtering)} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', flexWrap: 'wrap' }}>
              {groupingControl}
              <View style={{ flex: 1 }} />
              <Button label={a.fullTable} icon={TableIcon} variant="quiet" onPress={() => router.push('/plan/documents/all')} />
            </View>
          )}
          {phone && !filtering && !filtered ? null : (
          <Card padding={space[4]}>
            <View role="group" aria-label={a.filters.label} style={{ flexDirection: phone ? 'column' : 'row', gap: space[3], flexWrap: phone ? 'nowrap' : 'wrap', alignItems: phone ? 'stretch' : 'flex-end' }}>
              <FilterSelect label={a.filters.tag} any={a.filters.anyTag} value={tag} options={projectTags.map((x) => ({ value: x, label: x }))} onChange={setTag} />
              <FilterSelect label={a.filters.lifecycle} any={a.filters.anyLifecycle} value={lifecycle} options={lifecycles.map((l) => ({ value: l, label: a.lifecycle[l] }))} onChange={(v) => setLifecycle(v as FileLifecycle | null)} />
              <FilterSelect label={a.filters.addedBy} any={a.filters.anyone} value={addedBy} options={people.map((p) => ({ value: p, label: p }))} onChange={setAddedBy} />
              <View style={phone ? undefined : { flex: 1, minWidth: 220 }}>
                <TextField label={a.filters.words} help={a.filters.wordsHint} value={words} onChangeText={setWords} inputMode="search" />
              </View>
              {filtered ? (
                <Button
                  label={a.filters.clear}
                  variant="quiet"
                  onPress={() => {
                    setTag(null);
                    setLifecycle(null);
                    setAddedBy(null);
                    setWords('');
                  }}
                />
              ) : null}
            </View>
          </Card>
          )}
          {shown.length === 0 ? (
            <Text variant="body" tone="muted" role="status">
              {a.filters.noMatch}
            </Text>
          ) : grouping === 'none' ? (
            <Card padding={t.layout === 'phone' ? space[3] : space[5]}>
              {grid(all || filtered ? shown : shown.slice(0, limit), a.views.files)}
              {!all && !filtered && shown.length > limit ? (
                <View style={{ marginTop: space[4], flexDirection: 'row' }}>
                  <Button label={a.showAll} onPress={() => setAll(true)} />
                </View>
              ) : null}
            </Card>
          ) : (
            groupItems(shown, grouping).map((g) => {
              const name =
                grouping === 'kind'
                  ? a.kinds[g.key as keyof typeof a.kinds]
                  : grouping === 'stage'
                    ? a.stages[STAGE_WORD[g.key as keyof typeof STAGE_WORD]]
                    : new Intl.DateTimeFormat(t.locale === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${g.key}-01T00:00:00Z`));
              return (
                <Card key={g.key} padding={t.layout === 'phone' ? space[3] : space[5]}>
                  <Text variant="headline" level={2} style={{ marginBottom: space[3] }}>
                    {`${name} · ${g.items.length}`}
                  </Text>
                  {grid(g.items, name)}
                </Card>
              );
            })
          )}
          {data.manages ? <ExportPanel /> : null}
        </View>
      )}
      {manages && project ? (
        <AddFileSheet
          open={adding}
          onClose={() => setAdding(false)}
          projectId={project.id}
          mode={{ kind: 'file' }}
          parties={data.parties}
          projectTags={projectTags}
          orgTags={data.orgTags}
          onAdded={(id) => router.push(`/plan/documents/${id}`)}
        />
      ) : null}
      {keeping ? (
        <KeepTaskFileSheet
          item={keeping}
          onClose={() => setKeeping(null)}
          onOpenTask={() => {
            setKeeping(null);
            if (keeping.taskId) tasks.open(keeping.taskId);
          }}
          projectTags={projectTags}
          orgTags={data.orgTags}
        />
      ) : null}
      {data.archived ? (
        <View style={{ marginTop: space[4], flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Icon icon={ArchiveIcon} size={16} color={t.c.inkMuted} />
          <Text variant="footnote" tone="muted">
            {a.archiving.readOnly}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

