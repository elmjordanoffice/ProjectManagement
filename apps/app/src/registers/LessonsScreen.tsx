/**
 * Plan → Decisions and lessons → Lessons (docs/spaces-and-registers.md sections 3.3, 6.7 and 12):
 * lessons learned, written down while they are fresh. The view opens on how many lessons are recorded
 * and the date of the latest, with each lesson as a dot on its date, today marked; then the plain
 * list, the full table and the export. The decision log is the page's first view, beside Lessons.
 */
import { useState } from 'react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { dateWindow } from '@almodeer/charts';
import { detailLine, formatDate, interpolate, lessonsSentence } from '@almodeer/i18n';
import type { CostOrSaving } from '@almodeer/domain';
import { costLine, costLines, own } from '../knowledge/words';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { ErrorState, PageSkeleton } from '../ui';
import { PlusIcon } from '../ui/icons';
import { DateDots, type DateDot } from '../visuals';
import { linksOf } from './compute';
import { useClauses, useEntries, useLinks, type Entry } from './data';
import { EntryForm } from './EntryForm';
import { EntrySheet } from './EntrySheet';
import { ExportSheet } from './ExportSheet';
import { FullTable, type FullColumn } from './FullTable';
import { AnswerCard, DraftsGroup, RegisterShell, RowsGroup } from './Page';
import { viewHref, type RegisterView } from './views';
import { entryLine, personWord, statusWord, sourcesText } from './words';

export function LessonsScreen({ offered }: { offered: readonly RegisterView[] }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string }>();
  const { projectRole } = useSession();
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  const entries = useEntries('lessons');
  const links = useLinks();
  const clauses = useClauses();
  const [adding, setAdding] = useState(false);
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  if (entries.isPending) return <PageSkeleton rows={3} />;
  if (!entries.data) return <ErrorState message={p.loadError} onRetry={() => void entries.refetch()} detail={entries.error?.message} />;
  const lessons = [...entries.data.entries].sort((a, b) => b.raisedOn.localeCompare(a.raisedOn));
  const today = entries.data.today ?? '';
  const latest = lessons[0]?.raisedOn ?? null;
  const sentence = lessonsSentence(w, { total: lessons.length, latest });
  const open = (id: string) => router.setParams({ entry: id });
  const window = dateWindow(
    lessons.map((e) => e.raisedOn),
    today,
  );
  const dots: DateDot[] = lessons.map((e) => ({
    id: e.id,
    on: e.raisedOn,
    filled: e.status === 'applied',
    late: false,
    name: interpolate(p.lessons.dot, { label: `${e.label ?? ''} ${e.title}`.trim(), date: formatDate(t.locale, e.raisedOn), state: statusWord(w, e.kind, e.status) }),
  }));
  const f = (e: Entry, key: string) => {
    const v = (e.fields as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : '';
  };
  const drawnFrom = (e: Entry) => linksOf(links.data?.links ?? [], e.id, (o) => o.type === 'register_entry' || o.type === 'decision').map((l) => l.end.label ?? '');
  const columns: FullColumn<Entry>[] = [
    { key: 'number', label: p.columns.number, text: (e) => e.label ?? '', width: 72 },
    { key: 'happened', label: p.fields.whatHappened, text: (e) => f(e, 'whatHappened') || e.title },
    { key: 'learned', label: p.fields.learned, text: (e) => f(e, 'learned') },
    { key: 'next', label: p.fields.nextTime, text: (e) => f(e, 'nextTime') },
    { key: 'owner', label: p.columns.owner, text: (e) => personWord(w, e.owner) },
    { key: 'status', label: p.columns.status, text: (e) => statusWord(w, e.kind, e.status) },
    { key: 'from', label: p.columns.drawnFrom, text: (e) => drawnFrom(e).join(', ') },
    { key: 'cost', label: t.m.knowledge.costOrSaving.label, text: (e) => costLine(t.locale, (e.fields as { costOrSaving?: CostOrSaving | null }).costOrSaving) ?? '' },
    { key: 'tags', label: t.m.knowledge.tags.label, text: (e) => e.tags.join(t.locale === 'ar' ? '، ' : ', ') },
    { key: 'scope', label: t.m.knowledge.scope.question, text: (e) => t.m.knowledge.scope[e.scope === 'organisation' ? 'shared' : 'kept'] },
    { key: 'raised', label: p.columns.raisedOn, text: (e) => formatDate(t.locale, e.raisedOn), compare: (a, b) => a.raisedOn.localeCompare(b.raisedOn) },
    { key: 'sources', label: p.columns.sources, text: (e) => sourcesText(w, e, clauses.data?.clauses) },
  ];
  return (
    <RegisterShell
      title={p.pages.decisions}
      register={p.names.lessons}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view="lessons"
      onView={(v) => router.push(viewHref('decisions', v, offered) as Href)}
      main={manages ? { label: p.add.lesson, icon: PlusIcon, onPress: () => setAdding(true) } : undefined}
    >
      <AnswerCard sentence={sentence} note={lessons.length ? undefined : p.lessons.emptyHow} onTable={lessons.length ? () => setTable(true) : undefined} onExport={lessons.length ? () => setExporting(true) : undefined} testID="register-answer">
        {dots.length > 0 ? <DateDots dots={dots} from={window.from} to={window.to} today={today} title={sentence} summary={dots.map((d) => d.name).join('; ')} onDotPress={open} /> : null}
      </AnswerCard>
      <RowsGroup
        label={p.names.lessons}
        rows={lessons.map((e) => ({
          id: e.id,
          title: e.title,
          // Who may learn from it and what it cost or saved, beside the register's own line (docs/knowledge-and-archive.md section 13).
          // How a cost was worked out is the manager's own words, often in the other language: a line of its own, set apart.
          ...((cost) => ({
            subtitle: [detailLine(t.locale, [entryLine(w, e), t.m.knowledge.scope[e.scope === 'organisation' ? 'shared' : 'kept'], cost?.amount ?? null]), cost?.how ? own(t.locale, cost.how) : null].filter(Boolean).join('\n'),
            subtitleLines: cost?.how ? 4 : 2,
          }))(costLines(t.locale, (e.fields as { costOrSaving?: CostOrSaving | null }).costOrSaving)),
        }))}
        onOpen={open}
      />
      {manages ? <DraftsGroup table="register_entry" drafts={entries.data.drafts.map((d) => ({ id: d.id, version: d.version, title: d.title, subtitle: null, byDeputy: d.origin === 'deputy' }))} onOpen={open} /> : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.lessons })} columns={columns} rows={lessons} rowKey={(e) => e.id} isOpen={(e) => e.open} onRow={(e) => (setTable(false), open(e.id))} />
      <ExportSheet open={exporting} register="lessons" onClose={() => setExporting(false)} />
      {adding ? <EntryForm open kind="lesson" onClose={() => setAdding(false)} /> : null}
      <EntrySheet entryId={params.entry ?? null} onClose={() => router.setParams({ entry: undefined })} />
    </RegisterShell>
  );
}
