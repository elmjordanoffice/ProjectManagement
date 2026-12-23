/**
 * Knowledge «المعرفة» (docs/knowledge-and-archive.md sections 3 and 13 to 15; decision E78): the
 * organisation's own, outside any project, as the Organisation area is, never a fifth space. Its two
 * views, Lessons and Library, are a segmented control with their own `?view=`. Each opens with its
 * answer in a sentence, then one visual (the four stage bars; the Library's five tiles), then the
 * lists. Every member of the organisation reads it; a guest is offered none of it.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { KNOWLEDGE_KINDS, type ApproachChoice, type KnowledgeKind } from '@almodeer/domain';
import {
  approachName,
  detailLine,
  formatNumber,
  interpolate,
  KNOWLEDGE_STAGES,
  librarySentence,
  orgLessonsSentence,
  pluralise,
  recordedLine,
  stageBarLabel,
  stageBarsText,
  stageBarsTitle,
  type KnowledgeStage,
  termName,
} from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Card, EmptyState, ErrorState, Group, GroupRow, PageHeader, PageSkeleton, Segmented, Tag, Text, TextField, Tile, type MainAction } from '../ui';
import { BookOpenTextIcon, PlusIcon } from '../ui/icons';
import { Chip } from '../plan/TaskSheet';
import { PartsBars, type PartsBarsRow } from '../visuals';
import { useLibrary, useOrgLessons, useReadsKnowledge, type Library, type LessonFilters } from './data';
import { KNOWLEDGE_HOME } from './place';
import { costLines, own } from './words';

const VIEWS = ['lessons', 'library'] as const;
type KnowledgeView = (typeof VIEWS)[number];

/** The page Knowledge's views share: its title, its views, and for a guest the reason it is not theirs. */
export function KnowledgePage({ view, main, children }: { view: KnowledgeView; main?: MainAction; children: ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  const reads = useReadsKnowledge();
  const k = t.m.knowledge;
  if (!reads) return <EmptyState icon={BookOpenTextIcon} title={k.title} body={k.guestsOnly} />;
  return (
    <View style={{ width: '100%' }}>
      <PageHeader title={k.title} main={main} />
      <View style={{ gap: space[5] }}>
        <Segmented
          label={k.title}
          views
          value={view}
          segments={VIEWS.map((v) => ({ value: v, label: k.views[v] }))}
          onChange={(v) => router.replace((v === 'lessons' ? KNOWLEDGE_HOME : `${KNOWLEDGE_HOME}?view=${v}`) as Href)}
        />
        {children}
      </View>
    </View>
  );
}

function Sentence({ text, testID }: { text: string; testID?: string }) {
  const t = useTheme();
  return (
    <Text variant={t.layout === 'phone' ? 'body' : 'headline'} weight="400" testID={testID}>
      {text}
    </Text>
  );
}

/** A row of choices that narrow the list: tapping the chosen one again shows all. */
function FilterRow<T extends string>({ label, values, chosen, name, onChoose }: { label: string; values: readonly T[]; chosen: T | null; name: (v: T) => string; onChoose: (v: T | null) => void }) {
  if (values.length < 2) return null;
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600" tone="muted">
        {label}
      </Text>
      <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
        {values.map((v) => (
          <Chip key={v} label={name(v)} selected={chosen === v} onPress={() => onChoose(chosen === v ? null : v)} />
        ))}
      </View>
    </View>
  );
}

/** Knowledge → Lessons: what the organisation has learned (section 3.2). */
function LessonsView() {
  const t = useTheme();
  const router = useRouter();
  const k = t.m.knowledge;
  const [filters, setFilters] = useState<LessonFilters>({ words: null, tag: null, client: null, approach: null });
  const [stage, setStage] = useState<KnowledgeStage | null>(null);
  const [words, setWords] = useState('');
  const page = useOrgLessons(filters);
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) return <ErrorState message={k.loadError} onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const d = page.data;
  const sentence = orgLessonsSentence(t.locale, d.counts);
  if (d.counts.lessons === 0) {
    return (
      <View style={{ gap: space[3] }}>
        <Sentence text={sentence} testID="knowledge-sentence" />
        <Text variant="body" tone="muted">
          {k.lessons.noneHow}
        </Text>
      </View>
    );
  }
  // Null when no lesson was recorded in a known stage: there is then nothing to compare.
  const barsTitle = stageBarsTitle(t.locale, d.stages, d.counts.lessons);
  const bars: PartsBarsRow[] = KNOWLEDGE_STAGES.map((s) => ({
    key: s,
    label: stageBarLabel(t.locale, s, d.stages[s]),
    parts: [{ key: 'lessons', count: d.stages[s], role: stage === null || stage === s ? 'ink' : 'inkMuted', name: stageBarLabel(t.locale, s, d.stages[s]) }],
  }));
  const shown = stage ? d.lessons.filter((l) => l.stage === stage) : d.lessons;
  const narrowed = d.filtered || stage !== null;
  return (
    <View style={{ gap: space[5] }}>
      <Sentence text={sentence} testID="knowledge-sentence" />
      {barsTitle ? (
        <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
          <View style={{ gap: space[3] }}>
            <Text variant="headline" level={2}>
              {barsTitle}
            </Text>
            <PartsBars tracks bars={bars} title={barsTitle} summary={stageBarsText(t.locale, d.stages)} onPartPress={(bar) => setStage((now) => (now === bar ? null : (bar as KnowledgeStage)))} />
          </View>
        </Card>
      ) : null}
      <View style={{ gap: space[3] }}>
        <TextField
          label={t.m.nav.search}
          value={words}
          onChangeText={setWords}
          onSubmitEditing={() => setFilters((f) => ({ ...f, words: words.trim() || null }))}
          onBlur={() => setFilters((f) => ({ ...f, words: words.trim() || null }))}
          maxLength={200}
        />
        <FilterRow label={k.lessons.filters.tag} values={d.choices.tags} chosen={filters.tag} name={(v) => v} onChoose={(tag) => setFilters((f) => ({ ...f, tag }))} />
        <FilterRow label={k.lessons.filters.client} values={d.choices.clients} chosen={filters.client} name={(v) => v} onChoose={(client) => setFilters((f) => ({ ...f, client }))} />
        <FilterRow
          label={k.lessons.filters.approach}
          values={d.choices.approaches as ApproachChoice[]}
          chosen={filters.approach}
          name={(v) => approachName(t.locale, v)}
          onChoose={(approach) => setFilters((f) => ({ ...f, approach }))}
        />
      </View>
      {narrowed ? (
        <Text variant="footnote" tone="muted" testID="knowledge-filtered">
          {shown.length === 0 && k.lessons.filtered.zero ? k.lessons.filtered.zero : pluralise(t.locale, k.lessons.filtered, shown.length)}
        </Text>
      ) : null}
      {shown.length > 0 ? (
        <Group label={k.lessons.list}>
          {shown.map((l) => (
            <GroupRow
              key={l.id}
              title={l.title}
              // How a cost was worked out is someone's own words: a line of its own, in its own direction.
              subtitle={[
                detailLine(t.locale, [interpolate(k.lessons.from, { project: own(t.locale, l.projectName) }), recordedLine(t.locale, l.recordedOn, l.stage), costLines(t.locale, l.costOrSaving)?.amount ?? null]),
                l.costOrSaving?.how ? own(t.locale, l.costOrSaving.how) : null,
              ]
                .filter(Boolean)
                .join('\n')}
              subtitleLines={l.costOrSaving?.how ? 4 : 2}
              onPress={() => router.push(`${KNOWLEDGE_HOME}/lessons/${l.id}` as Href)}
            />
          ))}
        </Group>
      ) : null}
    </View>
  );
}

const TILE_KINDS: readonly KnowledgeKind[] = KNOWLEDGE_KINDS;

/** Knowledge → Library: where to find how we do things (section 3.2). */
function LibraryView({ data, kind, onKind }: { data: Library; kind: KnowledgeKind | null; onKind: (k: KnowledgeKind | null) => void }) {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  const k = t.m.knowledge.library;
  const sentence = librarySentence(t.locale, data.counts);
  const total = TILE_KINDS.reduce((n, x) => n + data.counts[x], 0);
  const phone = t.layout === 'phone';
  const dueOf = (x: KnowledgeKind) => data.items.filter((i) => i.kind === x && i.due).length;
  const kinds = kind ? [kind] : TILE_KINDS;
  const managesTemplates = session.orgRole === 'owner' || session.orgRole === 'admin';
  return (
    <View style={{ gap: space[5] }}>
      <Sentence text={sentence} testID="library-sentence" />
      {total === 0 ? (
        <Text variant="body" tone="muted">
          {k.emptyHow}
        </Text>
      ) : null}
      {/* Two to a row on a phone; one row of five on a tablet and a desktop (section 3.4). */}
      <View role="list" aria-label={t.m.knowledge.views.library} style={{ flexDirection: 'row', flexWrap: phone ? 'wrap' : 'nowrap', gap: space[3] }}>
        {TILE_KINDS.map((x) => {
          const due = dueOf(x);
          const here = kind === x;
          return (
            <View key={x} role="listitem" style={{ width: phone ? '47%' : undefined, flexGrow: phone ? 0 : 1, flexBasis: phone ? undefined : 0, minWidth: phone ? undefined : 0, alignSelf: 'stretch' }}>
              {/* Every tile of the row the height of the tallest, so one with "due for a check" does not stand out by its size. */}
              <Tile padding={space[4]} onPress={() => onKind(here ? null : x)} aria-pressed={here} style={[{ flexGrow: 1 }, here ? { borderWidth: 2, borderColor: t.c.ink } : null]}>
                <View style={{ gap: space[1] }}>
                  <Text variant="footnote" weight="600" tone="muted">
                    {k.kinds[x]}
                  </Text>
                  <Text variant="title2" weight="600" tabular>
                    {formatNumber(t.locale, data.counts[x])}
                  </Text>
                  {due > 0 ? <Text variant="caption">{pluralise(t.locale, k.tileDue, due)}</Text> : null}
                </View>
              </Tile>
            </View>
          );
        })}
      </View>
      {kinds.map((x) => {
        const items = data.items.filter((i) => i.kind === x);
        return (
          <View key={x} style={{ gap: space[2] }}>
            <Text variant="headline" level={2}>
              {k.kinds[x]}
            </Text>
            {items.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {k.emptyKind[x]}
              </Text>
            ) : (
              <Group label={k.kinds[x]}>
                {items.map((i) => (
                  <GroupRow
                    key={i.id}
                    title={termName(t.locale, i)}
                    subtitle={i.answer || null}
                    subtitleAuto
                    trailing={i.due ? <Tag label={k.due} outline /> : undefined}
                    description={i.due ? k.due : undefined}
                    onPress={() => router.push(`${KNOWLEDGE_HOME}/library/${i.id}` as Href)}
                  />
                ))}
              </Group>
            )}
            {x === 'template_file' ? (
              <Text variant="footnote" tone="muted">
                {k.templatesElsewhere}
              </Text>
            ) : null}
            {x === 'template_file' && managesTemplates ? (
              <GroupRow title={k.openTemplates} href="/organisation/templates" />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function KnowledgeScreen() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; kind?: string }>();
  const view: KnowledgeView = params.view === 'library' ? 'library' : 'lessons';
  const kind = (KNOWLEDGE_KINDS as readonly string[]).includes(params.kind ?? '') ? (params.kind as KnowledgeKind) : null;
  const library = useLibrary();
  const main = view === 'library' ? { label: t.m.knowledge.library.add, icon: PlusIcon, onPress: () => router.push(`${KNOWLEDGE_HOME}/library/new${kind ? `?kind=${kind}` : ''}` as Href) } : undefined;
  return (
    <KnowledgePage view={view} main={main}>
      {view === 'lessons' ? (
        <LessonsView />
      ) : library.isPending ? (
        <PageSkeleton rows={4} />
      ) : !library.data ? (
        <ErrorState message={t.m.knowledge.loadError} onRetry={() => void library.refetch()} detail={library.error?.message} />
      ) : (
        <LibraryView data={library.data} kind={kind} onKind={(k) => router.setParams({ kind: k ?? undefined })} />
      )}
    </KnowledgePage>
  );
}
