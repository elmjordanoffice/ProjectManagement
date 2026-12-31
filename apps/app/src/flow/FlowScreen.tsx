/**
 * Work in flow (docs/ui/pages/workbench.md section 3): the sprint's own board without its strip, with a limit in words on
 * each column; whether work is piling up anywhere; and what has been in progress too long. The stand-up is a view of its
 * own, and the retrospectives open from the menu. What each person is offered is the server's to say: the sponsor reads
 * the board and the two charts alone.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { AgileNav, FlowView as FlowViewKey } from '@almodeer/domain';
import { flowRetrospectiveDueText, flowRetrospectiveName, formatNumber } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Empty, Filter, Go, Loading, Menu, NotLoaded, NotSaved, NotShared, Panel, Row, Rows, Tool } from '../kit/parts';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useHeard } from '../plan/said';
import { SaidBar } from '../schedule/Bars';
import { useAgileNav } from '../shell/nav';
import { PAGE_HREF } from '../shell/navOrder';
import { ItemPanel } from '../shell/parts';
import { BoardView } from '../sprints/BoardView';
import { useBacklog } from '../sprints/data';
import { AddItemPanel } from '../sprints/Panels';
import { stuckIn } from '../sprints/pieces';
import { WorkPanels } from '../sprints/SprintScreen';
import { StandupView } from '../sprints/StandupView';
import { useSave, useWork, type Work } from '../sprints/useWork';
import { useGoOn } from '../state/goOn';
import { ClockCounterClockwiseIcon, DotsThreeIcon, KanbanIcon, PlusIcon } from '../ui/icons';
import { useFlowBoard, useFlowCharts, useFlowRetrospectives, useRefreshFlow, type FlowBoardPage } from './data';
import { FlowView } from './FlowViews';

type Way = FlowViewKey | 'standup';

export default function FlowScreen() {
  // Someone else's move, or a change to an item, reaches the page as it does the sprint's.
  usePlanLive();
  const { m, layout } = useLook();
  const nav = useAgileNav();
  const board = useFlowBoard();
  useInFrame({ name: m.flow.page });
  if (nav?.flow && board.data) return <Desk board={board.data} offer={nav.flow} />;
  return (
    <Workbench name={m.flow.page} flow>
      {nav && !nav.flow ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : board.isError ? (
        <NotLoaded error={board.error} onRetry={() => void board.refetch()} />
      ) : (
        <Loading blocks={layout === 'phone' ? [{ kind: 'button' }, { kind: 'rows', count: 4 }] : [{ kind: 'title' }, { kind: 'drawing', height: 420 }]} />
      )}
    </Workbench>
  );
}

function Desk({ board, offer }: { board: FlowBoardPage; offer: NonNullable<AgileNav['flow']> }) {
  const charts = useFlowCharts();
  const page = useWork(board, { flow: true, unit: 'items', ages: charts.data?.age });
  const { w, phone, columns, shown, items, open, setOpen, close } = page;
  const { m } = useLook();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const backlog = useBacklog();
  const [said, hush] = useHeard(!page.itemOpen);
  const views: Way[] = [...offer.views, ...(offer.standup ? (['standup'] as const) : [])];
  const asked = params.view as Way | undefined;
  const view = asked && views.includes(asked) ? asked : 'board';
  const go = (id: Way) => router.push((id === 'board' ? '/run/flow' : `/run/flow?view=${id}`) as Href);
  const empty = !items.length;
  const kindsToAdd = backlog.data?.can.add ?? [];
  const ways = [
    [
      ...(kindsToAdd.length ? [{ words: kindsToAdd.length === 1 && kindsToAdd[0] === 'bug' ? w.menu.addBug : w.menu.add, icon: PlusIcon, onPress: () => setOpen({ kind: 'add', bug: false }) }] : []),
      ...(board.can.columns ? [{ words: w.menu.columns, icon: KanbanIcon, onPress: () => setOpen({ kind: 'columns' as const }) }] : []),
    ],
    ...(offer.retrospective ? [[{ words: w.menu.retrospectives, icon: ClockCounterClockwiseIcon, onPress: () => setOpen({ kind: 'retrospectives' as const }) }]] : []),
  ].filter((group) => group.length);
  const over = phone ? <Filter small label={w.board.column} kinds={columns.filter((c) => c.items.length).map((c) => ({ id: c.id, words: w.column(c), count: c.category === 'done' ? c.items.length : c.count, calls: stuckIn(w, c) }))} chosen={shown?.id ?? ''} onChoose={page.pick} /> : null;
  return (
    <Workbench
      name={m.flow.page}
      views={<Filter label={w.views.label} kinds={views.map((id) => ({ id, words: w.views[id] }))} chosen={view} onChoose={go} />}
      end={ways.length ? <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={ways} /> : undefined}
      foot={said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={() => undefined} /> : undefined}
      flow={view !== 'board' || empty}
    >
      {view === 'standup' ? (
        <StandupView page={page} sprintId={null} />
      ) : view === 'board' ? (
        empty ? (
          <Empty title={m.flow.board.empty.title} words={m.flow.board.empty.words} start={{ words: w.toBacklog, href: PAGE_HREF.backlog }} />
        ) : (
          <BoardView page={page} before={over} />
        )
      ) : (
        <View style={{ paddingTop: 12 }}>
          <FlowView page={page} view={view} />
        </View>
      )}
      {page.itemOpen ? <ItemPanel key={page.itemOpen} itemId={page.itemOpen} onClose={() => page.openItem(null)} /> : null}
      <WorkPanels page={page} />
      {open?.kind === 'retrospectives' ? <Retrospectives page={page} /> : null}
      {open?.kind === 'add' && backlog.data ? <AddItemPanel w={w} projectId={page.projectId} backlog={backlog.data} onClose={close} /> : null}
    </Workbench>
  );
}

/** The team's own: each that was held, whether one is due, and starting one for those who run the work. */
function Retrospectives({ page }: { page: Work }) {
  const { w, close, projectId } = page;
  const { locale, m } = useLook();
  const router = useRouter();
  const atPress = useGoOn();
  const client = useTRPCClient();
  const refresh = useRefreshFlow();
  const save = useSave();
  const list = useFlowRetrospectives();
  const data = list.data;
  const start = () =>
    save.run(async () => {
      const goOn = atPress();
      const { number } = await client.flow.startRetrospective.mutate({ projectId });
      await refresh();
      goOn(() => router.push(`/run/flow/retrospective/${number}` as Href), w.fill(m.flow.retrospective.started, { number: formatNumber(locale, number) }));
    });
  return (
    <Panel
      open
      onClose={close}
      title={w.menu.retrospectives}
      sub={
        data?.due && data.since ? (
          <Words as="note" tone="mute">
            {flowRetrospectiveDueText(locale, data.since)}
          </Words>
        ) : undefined
      }
      foot={
        data?.canStart ? (
          <>
            {save.why ? <NotSaved why={save.why} /> : null}
            <Go wide waiting={save.busy} onPress={start}>
              {m.flow.retrospective.start}
            </Go>
          </>
        ) : undefined
      }
    >
      {!data ? (
        list.isError ? <NotLoaded error={list.error} onRetry={() => void list.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 2 }]} />
      ) : data.retrospectives.length ? (
        <Rows label={w.menu.retrospectives}>
          {data.retrospectives.map((r) => (
            <Row key={r.id} plain name={<>{flowRetrospectiveName(locale, r.number)}</>} note={w.fill(m.flow.retrospective.held, { date: w.long(r.heldOn) })} caret open={{ href: `/run/flow/retrospective/${r.number}` }} />
          ))}
        </Rows>
      ) : (
        <Words tone="mute">{m.flow.retrospective.none}</Words>
      )}
    </Panel>
  );
}
