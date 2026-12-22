/**
 * Run → Flow «التدفّق» (docs/delivery-and-agile.md sections 3.1 and 14). Three views, which fit a
 * 390-wide phone in Arabic, each asking its own question under the page's title:
 *
 * - Board, "What is on the board?": the sentence (what is in progress and what was done in the last two
 *   weeks), then the board of section 9, its columns and soft limits, showing every item not done and the
 *   done items of the last two weeks; then, for the team, today's stand-up and the retrospectives of
 *   continuous flow. With nothing on it, one empty state that leads to the backlog.
 * - Flow over time, "Is work piling up anywhere?": one stacked bar per working day from the first day of
 *   flow, titled by the column that grew most in two weeks, which it draws in ink; with too little data,
 *   what is missing and nothing drawn.
 * - Item age, "What has been in progress too long?": one bar per item in progress, oldest first, titled
 *   by the oldest, each bar opening its item; "Show as a list" is its text. Never by person.
 *
 * What each person is offered follows section 3.4 through agileNav, as Run → Sprint: the sponsor reads
 * the board and the charts, with no stand-up and no retrospective.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { FlowView as FlowViewKey } from '@almodeer/domain';
import {
  flowBoardSentence,
  flowOverTimeRows,
  flowOverTimeSoFar,
  flowOverTimeText,
  flowOverTimeTitle,
  flowRetrospectiveName,
  formatDate,
  interpolate,
  itemAgeLine,
  itemAgeLineLabel,
  itemAgeRows,
  itemAgeTitle,
  itemAgeValue,
} from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { useTRPCClient } from '../lib/trpc';
import { VisualCard } from '../overview/TodayVisuals';
import { ChartOrList, ChartSkeleton } from '../rituals/Charts';
import { StandupView } from '../rituals/Standup';
import { useAgileNav } from '../shell/nav';
import { PAGE_HREF } from '../shell/navOrder';
import { useSession } from '../state/session';
import { usePlanLive } from '../plan/data';
import { ItemSheet } from '../sprints/ItemSheet';
import { SprintBoard } from '../sprints/SprintBoard';
import { columnLabel } from '../sprints/words';
import { useTheme } from '../theme/ThemeProvider';
import { Button, EmptyState, ErrorState, Group, GroupRow, PageHeader, PageSkeleton, Segmented, Text, useToast } from '../ui';
import { KanbanIcon } from '../ui/icons';
import { FlowOverTimeChart, ItemAgeChart } from '../visuals/FlowCharts';
import { useFlowBoard, useFlowCharts, useFlowRetrospectives, useRefreshFlow, type FlowChartsPage } from './data';

export default function FlowScreen() {
  // Someone else's move on the board, or a change to an item, reaches the page as it does the sprint's.
  usePlanLive();
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; item?: string }>();
  const offer = useAgileNav();
  const views = offer?.flow?.views ?? [];
  const view: FlowViewKey = views.includes(params.view as FlowViewKey) ? (params.view as FlowViewKey) : 'board';
  const open = (id: string | null) => router.setParams({ item: id ?? undefined });
  if (!offer) return <PageSkeleton rows={5} />;
  if (!offer.flow) return <EmptyState icon={KanbanIcon} title={t.m.common.notFound} body={t.m.common.notAllowed} />;
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader compact title={t.m.flow.page} fact={t.m.flow.questions[view]} />
      <View style={{ marginTop: -space[4] }}>
        <Segmented
          label={t.m.sprints.viewsLabel}
          value={view}
          segments={views.map((v) => ({ value: v, label: t.m.flow.views[v] }))}
          onChange={(v) => router.push((v === 'board' ? '/run/flow' : `/run/flow?view=${v}`) as Href)}
          views
        />
      </View>
      {view === 'board' ? <BoardView onOpen={open} /> : null}
      {view === 'over-time' ? <OverTimeView /> : null}
      {view === 'age' ? <AgeView onOpen={open} /> : null}
      <ItemSheet itemId={params.item ?? null} onClose={() => open(null)} />
    </View>
  );
}

function BoardView({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useTheme();
  const router = useRouter();
  const board = useFlowBoard();
  const nav = useAgileNav();
  const offer = nav?.flow;
  if (board.isPending) return <PageSkeleton rows={4} />;
  if (!board.data) return <ErrorState onRetry={() => void board.refetch()} detail={board.error?.message} />;
  const b = board.data;
  const empty = b.columns.every((c) => c.items.length === 0);
  return (
    <View style={{ gap: space[4] }}>
      {empty ? (
        // One empty state, which leads to where items are added.
        <View testID="flow-board-empty">
          <EmptyState
            icon={KanbanIcon}
            title={t.m.flow.board.nothingInProgress}
            body={t.m.flow.board.empty}
            action={nav?.backlog ? { label: t.m.flow.board.toBacklog, onPress: () => router.push(PAGE_HREF.backlog as Href) } : undefined}
          />
        </View>
      ) : (
        <>
          <View style={{ gap: space[1] }}>
            <Text variant="title2" level={2} testID="flow-sentence">
              {flowBoardSentence(t.locale, { inProgress: b.inProgress, doneRecently: b.doneRecently })}
            </Text>
            <Text variant="footnote" tone="muted">
              {t.m.flow.board.showsDone}
            </Text>
          </View>
          <SprintBoard page={{ ...b, sprint: null, flow: true }} onOpen={onOpen} />
        </>
      )}
      {offer?.standup ? (
        <View style={{ gap: space[3] }}>
          <Text variant="headline" level={2}>
            {t.m.flow.standup.title}
          </Text>
          <StandupView flow />
        </View>
      ) : null}
      {offer?.retrospective ? <Retrospectives /> : null}
    </View>
  );
}

/** The retrospectives of continuous flow: each held, and, for the team lead and the managers, starting one. */
function Retrospectives() {
  const t = useTheme();
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshFlow();
  const { project } = useSession();
  const list = useFlowRetrospectives();
  const start = useMutation({
    mutationFn: () => client.flow.startRetrospective.mutate({ projectId: project!.id }),
    onSuccess: async (r) => {
      await refresh();
      toast.success(interpolate(t.m.flow.retrospective.started, { number: String(r.number) }));
      router.push(`/run/flow/retrospective/${r.number}` as Href);
    },
    onError: (e) => toast.error(saveErrorText(t, e)),
  });
  if (!list.data) return null;
  const r = list.data;
  return (
    <Group title={t.m.flow.retrospective.heading}>
      {r.retrospectives.length === 0 ? <GroupRow title={t.m.flow.retrospective.none} /> : null}
      {r.retrospectives.map((x) => (
        <GroupRow
          key={x.id}
          title={flowRetrospectiveName(t.locale, x.number)}
          subtitle={interpolate(t.m.flow.retrospective.held, { date: formatDate(t.locale, x.heldOn, 'long') })}
          href={`/run/flow/retrospective/${x.number}`}
        />
      ))}
      {r.canStart ? (
        <View style={{ padding: space[3], alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
          <Button label={t.m.flow.retrospective.start} variant="secondary" block={t.layout === 'phone'} loading={start.isPending} onPress={() => start.mutate()} />
        </View>
      ) : null}
    </Group>
  );
}

const columnNamer = (t: ReturnType<typeof useTheme>, page: FlowChartsPage) => (id: string) => {
  const c = page.columns.find((x) => x.id === id);
  return c ? columnLabel(t.locale, c) : '';
};

function OverTimeView() {
  const t = useTheme();
  const charts = useFlowCharts();
  if (charts.isPending) return <ChartSkeleton height={t.layout === 'phone' ? 160 : t.layout === 'tablet' ? 200 : 240} />;
  if (!charts.data) return <ErrorState onRetry={() => void charts.refetch()} detail={charts.error?.message} />;
  const c = charts.data;
  const name = columnNamer(t, c);
  const o = c.overTime;
  const title = flowOverTimeTitle(t.locale, { drawn: o.drawn, growth: o.growth ? { column: name(o.growth.columnId), from: o.growth.from, to: o.growth.to } : null });
  const parts = (counts: readonly number[]) => o.columns.map((col, i) => ({ column: name(col.id), count: counts[i] ?? 0 }));
  const last = o.days.at(-1);
  return (
    <VisualCard title={title} note={o.drawn ? t.m.flow.overTime.help : flowOverTimeSoFar(t.locale, o.moveDays)} testID="flow-over-time" titleTestID="flow-over-time-title">
      {o.drawn ? (
        <ChartOrList
          label={t.m.flow.views['over-time']}
          rows={flowOverTimeRows(t.locale, o.days.map((d) => ({ day: d.day, parts: parts(d.counts) })))}
          chart={
            <FlowOverTimeChart
              input={{ columns: o.columns, days: o.days, emphasis: o.growth?.columnId ?? null, since: o.since, today: c.today, todayWord: t.m.flow.overTime.today, columnName: name }}
              name={`${title} ${last ? flowOverTimeText(t.locale, o.weeks, parts(last.counts)) : ''}`}
            />
          }
        />
      ) : null}
    </VisualCard>
  );
}

function AgeView({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useTheme();
  const charts = useFlowCharts();
  if (charts.isPending) return <ChartSkeleton height={160} />;
  if (!charts.data) return <ErrorState onRetry={() => void charts.refetch()} detail={charts.error?.message} />;
  const c = charts.data;
  const name = columnNamer(t, c);
  const a = c.age;
  const oldest = a.items[0];
  const title = itemAgeTitle(t.locale, oldest ? { name: oldest.name, days: oldest.days } : null);
  const items = a.items.map((i) => ({ id: i.itemId, name: i.name, days: i.days, olderThanMost: i.olderThanMost, value: itemAgeValue(t.locale, i.days, name(i.columnId ?? '')) }));
  // Nothing in progress: what will show here and when, with no chart and no note about bars.
  if (a.items.length === 0) {
    return (
<VisualCard title={title} note={t.m.flow.age.noneBody} testID="item-age" titleTestID="item-age-title" />
    );
  }
  return (
    <VisualCard title={title} note={itemAgeLine(t.locale, a.line, a.finished)} testID="item-age" titleTestID="item-age-title">
      <View style={{ gap: space[2] }}>
        <ChartOrList
          label={t.m.flow.views.age}
          rows={itemAgeRows(t.locale, a.items.map((i) => ({ name: i.name, days: i.days, column: name(i.columnId ?? ''), olderThanMost: i.olderThanMost })))}
          chart={
            <ItemAgeChart
              input={{ items, line: a.line, lineWords: a.line !== null ? itemAgeLineLabel(t.locale, a.line) : null, older: t.m.flow.age.older }}
              name={title}
              onOpen={onOpen}
            />
          }
        />
        {/* Directly under the bars it explains. */}
        <Text variant="footnote" tone="muted">
          {t.m.flow.age.help}
        </Text>
      </View>
    </VisualCard>
  );
}
