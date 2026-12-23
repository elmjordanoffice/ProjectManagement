/**
 * Plan → Backlog (docs/delivery-and-agile.md section 6.2): "What is next, and how much is left?" The
 * sentence over the release bars, then every item in the backlog's order, grouped: the current
 * sprint's, the next sprint's, those not in a sprint, and the done ones folded. Epics and Releases are
 * views of their own. A row opens the item (`?item=`); for those who order the backlog, its "⋯" menu
 * and Alt with an arrow move it, and on a pointer its grip drags it. The managers' "⋯" holds "Import
 * from Jira" (section 16.3). A client's or vendor's representative reads the items shared with their
 * party instead.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { BacklogMove } from '@almodeer/domain';
import { backlogSentenceText, countedInItemsText, doneOfText, epicsSentenceText, formatDate, interpolate, isolate, pluralise, releasesSentenceText, releaseTitle } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { VelocityCard } from '../rituals/Charts';
import { PartsBars } from '../visuals/PartsBars';
import { Button, Card, EmptyState, ErrorState, MoreActions, PageHeader, Press, Segmented, Text, useToast } from '../ui';
import { ListNumbersIcon, PlusIcon, UploadSimpleIcon } from '../ui/icons';
import { useAgileNav } from '../shell/nav';
import { FootAction } from '../shell/FootAction';
import { BacklogSkeleton } from './Skeletons';
import { AddEpicSheet, AddItemSheet } from './AddItemSheet';
import { ExportBacklog } from './ExportBacklog';
import { sprintsErrorText, useBacklog, useReadsShared, useRefreshSprints, type BacklogItem, type BacklogPage } from './data';
import { ItemRow, OrderedRows } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import { JiraBanner, JiraImportSheet } from './JiraImport';
import { ReleaseSheet } from './ReleaseSheet';
import { SharedBacklogScreen } from './SharedBacklogScreen';
import { clauseLabel, releaseLabel, sprintLabel } from './words';
import { usePlanLive } from '../plan/data';

type View_ = 'backlog' | 'epics' | 'releases';
const VIEWS: View_[] = ['backlog', 'epics', 'releases'];

export function GroupTitle({ title, count }: { title: string; count?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], paddingHorizontal: space[1], marginTop: space[2] }}>
      <Text variant="headline" level={2} autoDirection>
        {title}
      </Text>
      {count !== undefined ? (
        <Text variant="footnote" tone="muted" tabular>
          {count}
        </Text>
      ) : null}
    </View>
  );
}

export default function BacklogScreen() {
  // Someone else's change to the backlog shows here as it is made (the plan's channel).
  usePlanLive();
  const shared = useReadsShared();
  return shared ? <SharedBacklogScreen /> : <TeamBacklog />;
}

function TeamBacklog() {
  const t = useTheme();
  const router = useRouter();
  const { projectRole, project } = useSession();
  const params = useLocalSearchParams<{ view?: string; item?: string }>();
  const offer = useAgileNav();
  const page = useBacklog();
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const view: View_ = VIEWS.includes(params.view as View_) ? (params.view as View_) : 'backlog';
  const open = (id: string | null) => router.setParams({ item: id ?? undefined });
  if (!offer || (offer.backlog && page.isPending)) return <BacklogSkeleton />;
  if (!offer.backlog) return <EmptyState icon={ListNumbersIcon} title={t.m.common.notFound} body={t.m.common.notAllowed} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  const notDone = p.groups.notInSprint.length + (p.groups.next?.items.length ?? 0) + (p.groups.current?.items.length ?? 0);
  const w = t.m.agile;
  // Adding is the page's main action: in the header on a wider screen, a labelled button at the foot of a phone's
  // screen (section 6.2), and in the empty state's place when the backlog holds nothing yet.
  const add = p.can.add.length > 0 ? { label: p.can.add.length === 1 ? t.m.sprints.backlog.add.openBug : t.m.sprints.backlog.add.open, icon: PlusIcon, onPress: () => setAdding(true) } : null;
  // A backlog with nothing in it has nothing to count or export: its empty state says what belongs there.
  const nothing = p.sentence.case === 'empty';
  const empty = view === 'backlog' && nothing;
  const phone = t.layout === 'phone';
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader
        compact
        title={w.pages.backlog}
        count={nothing ? undefined : pluralise(t.locale, t.m.sprints.backlog.count, notDone)}
        main={add && !phone && !empty ? add : undefined}
        // The managers, the team lead and the sponsor export the backlog once it holds something (section 6.2); the managers
        // import from Jira, into an empty backlog too (section 16.3).
        action={
          (!nothing && (p.can.estimate || projectRole === 'sponsor')) || p.can.importJira ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              {!nothing && (p.can.estimate || projectRole === 'sponsor') ? <ExportBacklog /> : null}
              {p.can.importJira ? <MoreActions label={t.m.jira.menu} actions={[{ key: 'jira', label: t.m.jira.open, icon: UploadSimpleIcon, onPress: () => setImporting(true) }]} /> : null}
            </View>
          ) : undefined
        }
      />
      <View style={{ marginTop: -space[4] }}>
        <Segmented
          label={t.m.sprints.viewsLabel}
          value={view}
          segments={VIEWS.map((v) => ({ value: v, label: w.backlogViews[v] }))}
          onChange={(v) => router.push(`/plan/backlog?view=${v}` as Href)}
          views
        />
      </View>
      {p.can.importJira && project ? <JiraBanner projectId={project.id} /> : null}
      {view === 'backlog' ? <BacklogView page={p} onOpen={open} onAdd={add?.onPress} /> : null}
      {view === 'epics' ? <EpicsView page={p} onOpen={open} /> : null}
      {view === 'releases' ? <ReleasesView page={p} /> : null}
      <FootAction main={empty ? null : add} />
      <AddItemSheet open={adding} onClose={() => setAdding(false)} page={p} />
      <ItemSheet itemId={params.item ?? null} onClose={() => open(null)} />
      {p.can.importJira ? <JiraImportSheet open={importing} onClose={() => setImporting(false)} /> : null}
    </View>
  );
}

/** The release bars (section 6.2): one per release not yet delivered, done of all on one scale, with its due and likely dates in words on its own row. */
function ReleaseBars({ page }: { page: BacklogPage }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.sprints.backlog.bars;
  const date = (d: string) => formatDate(t.locale, d, 'medium');
  if (page.bars.length === 0)
    return (
      <Text variant="footnote" tone="muted">
        {t.m.agile.backlog.noRelease}
      </Text>
    );
  const bars = page.bars.map((b) => {
    const name = releaseLabel(t.locale, b.release);
    const dates = [b.due ? interpolate(w.due, { date: date(b.due) }) : null, b.likely ? interpolate(w.likely, { date: date(b.likely) }) : w.tooEarly].filter((x): x is string => !!x).join(' · ');
    return {
      key: b.releaseId,
      label: `${name}: ${doneOfText(t.locale, b.unit, b.done, b.scope)}`,
      // Its due and likely dates on its own row, under its bar; "Likely after its due date" in red under them when it is.
      note: [{ text: dates }, ...(b.afterDue ? [{ text: t.m.agile.backlog.afterDue, tone: 'danger' as const }] : [])],
      parts: [
        { key: 'done', count: b.done, role: 'ink' as const, name: `${name}: ${doneOfText(t.locale, b.unit, b.done, b.scope)}` },
        { key: 'left', count: Math.max(0, b.scope - b.done), role: 'inkMuted' as const, name },
      ],
    };
  });
  return (
    <PartsBars
      bars={bars}
      title={w.label}
      summary={bars.map((b) => [b.label, ...b.note.map((n) => n.text)].join(' · ')).join('. ')}
      onPartPress={(key) => router.push(`/plan/backlog/releases/${page.bars.find((b) => b.releaseId === key)!.release.number}` as Href)}
    />
  );
}

function BacklogView({ page, onOpen, onAdd }: { page: BacklogPage; onOpen: (id: string) => void; onAdd?: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [showDone, setShowDone] = useState(false);
  const first = page.firstRelease;
  // An empty backlog asks those who may import to add the first item or bring Jira's in (section 6.2).
  const sentence =
    page.sentence.case === 'empty' && page.can.importJira
      ? t.m.jira.emptyImport
      : backlogSentenceText(
          t.locale,
          page.sentence.case === 'open' && page.sentence.release && first ? { ...page.sentence, release: { ...page.sentence.release, name: releaseLabel(t.locale, first) } } : page.sentence,
          page.can.add.length > 0,
        );
  // A forecast counts items when an item it counts has no estimate, and says how many have none (decision E48).
  const unestimated = useMemo(() => page.releases.find((r) => r.forecast.case !== 'delivered')?.forecast.unestimated ?? 0, [page]);
  const move = useMutation({
    mutationFn: (m: { id: string; move: BacklogMove } | { id: string; to: number }) => client.backlog.move.mutate({ projectId: project!.id, taskId: m.id, ...('move' in m ? { move: m.move } : { to: m.to }) }),
    onSuccess: async () => {
      await refresh();
      toast.success(t.m.sprints.backlog.row.moved);
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const list = (items: readonly BacklogItem[], label: string) =>
    items.length === 0 ? (
      <Text variant="footnote" tone="muted" style={{ paddingHorizontal: space[3], paddingVertical: space[2] }}>
        {t.m.sprints.backlog.nothingInGroup}
      </Text>
    ) : (
      <OrderedRows
        items={items}
        label={label}
        order={page.can.order}
        onMove={(item, m) => move.mutate({ id: item.id, move: m })}
        onPlace={(item, to) => move.mutate({ id: item.id, to })}
        onOpen={(item) => onOpen(item.id)}
      />
    );
  const groups = [
    page.groups.current ? { key: 'current', title: sprintLabel(t.locale, page.groups.current.sprint), items: page.groups.current.items } : null,
    page.groups.next ? { key: 'next', title: sprintLabel(t.locale, page.groups.next.sprint), items: page.groups.next.items } : null,
    { key: 'not', title: t.m.agile.backlog.groups.notInSprint, items: page.groups.notInSprint },
  ].filter((g): g is { key: string; title: string; items: BacklogItem[] } => !!g);
  // An empty backlog teaches what belongs in it, with the one next step, adding, as its button (docs/design-system.md section 9).
  if (page.sentence.case === 'empty')
    return (
      <View testID="backlog-sentence">
        <EmptyState
          icon={ListNumbersIcon}
          title={t.m.agile.backlog.empty}
          body={t.m.sprints.backlog.emptyBody}
          action={onAdd ? { label: page.can.add.length === 1 ? t.m.sprints.backlog.add.openBug : t.m.sprints.backlog.add.open, onPress: onAdd } : undefined}
        />
      </View>
    );
  return (
    <View style={{ gap: space[4] }}>
      <VisualCard title={sentence} note={unestimated > 0 ? countedInItemsText(t.locale, unestimated) : undefined} testID="backlog-sentence">
        <ReleaseBars page={page} />
      </VisualCard>
      {groups.map((g) => (
        <View key={g.key} style={{ gap: space[2] }}>
          <GroupTitle title={g.title} count={g.items.length} />
          <Card padding={space[2]}>{list(g.items, g.title)}</Card>
        </View>
      ))}
      {page.groups.done.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <GroupTitle title={t.m.agile.backlog.groups.done} count={page.groups.done.length} />
          <View style={{ alignItems: 'flex-start' }}>
            <Button
              label={showDone ? t.m.sprints.backlog.doneToggle.hide : pluralise(t.locale, t.m.sprints.backlog.doneToggle.show, page.groups.done.length)}
              variant="quiet"
              size="small"
              aria-expanded={showDone}
              onPress={() => setShowDone(!showDone)}
            />
          </View>
          {showDone ? <Card padding={space[2]}>{list(page.groups.done, t.m.agile.backlog.groups.done)}</Card> : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The Epics view's answer and its visual (section 6.2): how many epics are done, over one bar per epic
 * of its own done of all, each labelled "{epic}: {done} of {total} points", so an epic counted in
 * items is never measured against one counted in points. Tapping a bar opens the epic's stories.
 */
function EpicBars({ page, onOpen }: { page: BacklogPage; onOpen: (id: string) => void }) {
  const t = useTheme();
  const shown = page.epics.filter((e) => e.scope > 0);
  const done = page.epics.filter((e) => e.scope > 0 && e.done >= e.scope).length;
  const bars = shown.map((e) => {
    const label = `${t.locale === 'ar' ? isolate(e.name) : e.name}: ${doneOfText(t.locale, e.unit, e.done, e.scope)}`;
    // Each bar is its own epic's whole, done of all.
    const part = (n: number) => Math.round((1000 * n) / e.scope);
    return {
      key: e.id,
      label,
      parts: [
        { key: 'done', count: part(e.done), role: 'ink' as const, name: label },
        { key: 'left', count: part(Math.max(0, e.scope - e.done)), role: 'inkMuted' as const, name: label },
      ],
    };
  });
  return (
    <VisualCard title={epicsSentenceText(t.locale, { total: page.epics.length, done })} testID="epics-sentence">
      {bars.length > 0 ? <PartsBars bars={bars} title={t.m.agile.backlogViews.epics} summary={bars.map((b) => b.label).join('. ')} onPartPress={(key) => onOpen(key)} /> : null}
    </VisualCard>
  );
}

function EpicsView({ page, onOpen }: { page: BacklogPage; onOpen: (id: string) => void }) {
  const t = useTheme();
  const w = t.m.sprints.backlog.epics;
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <View style={{ gap: space[3] }}>
      {page.epics.length > 0 ? <EpicBars page={page} onOpen={setOpen} /> : null}
      {page.can.addEpic ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={t.m.agile.backlog.addEpic} icon={PlusIcon} variant="quiet" onPress={() => setAdding(true)} />
        </View>
      ) : null}
      {page.epics.length === 0 ? (
        <EmptyState icon={ListNumbersIcon} title={t.m.agile.backlogViews.epics} body={w.none} />
      ) : (
        <View role="list" aria-label={t.m.agile.backlogViews.epics} style={{ gap: space[3] }}>
          {page.epics.map((e) => (
            <Card key={e.id} padding={space[2]}>
              <View role="listitem">
                <Press
                  role="button"
                  aria-expanded={open === e.id}
                  onPress={() => setOpen(open === e.id ? null : e.id)}
                  ring="inner"
                  style={({ hovered }) => ({ padding: space[3], borderRadius: radius.s, gap: 4, backgroundColor: hovered ? t.c.surface : 'transparent' })}
                >
                  <Text variant="headline" level={3} autoDirection>
                    {e.name}
                  </Text>
                  <Text variant="footnote" tone="muted" tabular>
                    {[
                      e.scope === 0 && e.items.length === 0 ? w.noItems : doneOfText(t.locale, e.unit, e.done, e.scope),
                      e.release ? interpolate(w.mostlyIn, { release: releaseLabel(t.locale, e.release) }) : null,
                      e.unit === 'items' && e.unestimated > 0 && page.estimates === 'points' ? countedInItemsText(t.locale, e.unestimated) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Press>
                {open === e.id ? (
                  <View role="list" aria-label={e.name}>
                    {e.items.map((item) => (
                      <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} onOpen={() => onOpen(item.id)} />
                    ))}
                  </View>
                ) : null}
              </View>
            </Card>
          ))}
        </View>
      )}
      <AddEpicSheet open={adding} onClose={() => setAdding(false)} page={page} />
    </View>
  );
}

function ReleasesView({ page }: { page: BacklogPage }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.sprints.backlog.releases;
  const [adding, setAdding] = useState(false);
  const date = (d: string) => formatDate(t.locale, d, 'long');
  // The view's answer first: when each release is likely done (section 8.4); done per sprint, which each forecast rests on, after the releases.
  const sentence = releasesSentenceText(
    t.locale,
    page.releases.map((r) => ({ name: releaseLabel(t.locale, r), case: r.forecast.case, likely: r.forecast.likely, due: r.milestone?.due ?? null })),
  );
  return (
    <View style={{ gap: space[4] }}>
      {page.releases.length > 0 ? (
        <Text variant="title2" level={2} testID="releases-sentence">
          {sentence}
        </Text>
      ) : null}
      {page.can.setRelease ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={t.m.agile.backlog.addRelease} icon={PlusIcon} variant="quiet" onPress={() => setAdding(true)} />
        </View>
      ) : null}
      {page.releases.length === 0 ? (
        <Text variant="body" tone="muted">
          {t.m.agile.backlog.noRelease}
        </Text>
      ) : (
        <View role="list" aria-label={t.m.agile.backlogViews.releases} style={{ gap: space[3] }}>
          {page.releases.map((r) => {
            const name = releaseLabel(t.locale, r);
            const forecast = { ...r.forecast, name };
            return (
              <View key={r.id} role="listitem">
                <Press
                  role="link"
                  onPress={() => router.push(`/plan/backlog/releases/${r.number}` as Href)}
                  ring="outer"
                  style={({ hovered }) => ({
                    padding: space[4],
                    gap: space[1],
                    borderRadius: radius.l,
                    borderWidth: 1,
                    borderColor: t.c.cardEdge,
                    backgroundColor: hovered ? t.c.surface : t.c.card,
                  })}
                >
                  <Text variant="headline" level={2} autoDirection>
                    {name}
                  </Text>
                  <Text variant="body">{releaseTitle(t.locale, forecast, r.milestone?.due ?? null)}</Text>
                  <Text variant="footnote" tone="muted" tabular>
                    {[
                      r.milestone ? `${t.locale === 'ar' ? isolate(r.milestone.name) : r.milestone.name} · ${r.milestone.due ? (r.milestone.source ? interpolate(w.due, { date: date(r.milestone.due), clause: clauseLabel(t.locale, r.milestone.source) }) : interpolate(w.dueNoClause, { date: date(r.milestone.due) })) : ''}` : w.noMilestone,
                      r.plannedOn ? interpolate(t.m.agile.release.plannedOn, { date: date(r.plannedOn) }) : w.notPlanned,
                    ].join(' · ')}
                  </Text>
                  <Text variant="footnote" tabular>
                    {[
                      doneOfText(t.locale, r.forecast.unit, r.forecast.done, r.forecast.scope),
                      r.deliveredOn ? interpolate(w.delivered, { date: date(r.deliveredOn) }) : w.notDelivered,
                      r.items > 0 ? (r.notAccepted > 0 ? pluralise(t.locale, w.notAccepted, r.notAccepted) : w.allAccepted) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Press>
              </View>
            );
          })}
        </View>
      )}
      <VelocityCard figures={page.velocity} chart={page.velocityChart} testID="velocity-sentence" />
      <ReleaseSheet open={adding} onClose={() => setAdding(false)} milestones={page.milestones} release={null} nextNumber={(page.releases.at(-1)?.number ?? 0) + 1} />
    </View>
  );
}
