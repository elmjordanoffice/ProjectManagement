/**
 * The sprint that runs (docs/ui/pages/workbench.md section 3): the board, the burndown and the stand-up, under one line
 * that says how much of it is done, a brick a point. It opens on the board. On its last day the page's one action becomes
 * closing it; until then planning the next one is an outline. What each person is offered is the server's to say: the
 * sponsor reads the board and the burndown, and meets no stand-up and no retrospective.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { AgileNav, SprintView } from '@almodeer/domain';
import type { CountUnitWord } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Empty, Filter, Go, Loading, Menu, NotLoaded, NotShared, Second, Tool } from '../kit/parts';
import type { MenuWay } from '../kit/parts/contract';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { usePlanLive } from '../plan/data';
import { useHeard } from '../plan/said';
import { SaidBar } from '../schedule/Bars';
import { useAgileNav } from '../shell/nav';
import { PAGE_HREF } from '../shell/navOrder';
import { ItemPanel } from '../shell/parts';
import { ArrowsClockwiseIcon, CheckCircleIcon, ClockCounterClockwiseIcon, DotsThreeIcon, KanbanIcon, PlusIcon, XIcon } from '../ui/icons';
import { BoardView } from './BoardView';
import { Strip } from './Bricks';
import { ClosePanel } from './ClosePanel';
import { ColumnsPanel } from './ColumnsPanel';
import { useBacklog, useBoard, useSprint, type BoardPage, type SprintPage } from './data';
import { GivePanel } from './GivePanel';
import { barsOf, LeftView, Records } from './LeftView';
import { OwnerPanel } from './OwnerPanel';
import { AddItemPanel, AnswersPanel, CancelPanel, FullPanel, MeansPanel, PastPanel, PastRows } from './Panels';
import { Goal, stuckIn } from './pieces';
import { PastDrawing, useTall } from './Points';
import { StandupView } from './StandupView';
import { useSprintWords, useWork, type Work } from './useWork';

type Offer = NonNullable<AgileNav['sprint']>;
type Running = SprintPage & { sprint: NonNullable<SprintPage['sprint']>; burndown: NonNullable<SprintPage['burndown']> };

export default function SprintScreen() {
  // Someone else's change to an item, a column or the sprint shows as it is made.
  usePlanLive();
  const nav = useAgileNav();
  const { m, layout } = useLook();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const sprint = useSprint();
  const board = useBoard();
  const w = useSprintWords(sprint.data?.today ?? '');
  const data = sprint.data;
  useInFrame({ name: data?.sprint ? w.sprint(data.sprint) : w.page });
  if (nav?.sprint && data && board.data) {
    if (data.sprint && data.burndown) return <Desk data={data as Running} board={board.data} offer={nav.sprint} />;
    return <NoneRuns data={data} />;
  }
  const failed = sprint.isError ? sprint : board.isError ? board : null;
  return (
    <Workbench name={w.page} flow>
      {nav && !nav.sprint ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : failed ? (
        <NotLoaded error={failed.error} onRetry={() => void Promise.all([sprint.refetch(), board.refetch()])} />
      ) : (
        <Loading blocks={layout === 'phone' ? [{ kind: 'button' }, { kind: 'rows', count: 4 }] : view === 'sprint' ? [{ kind: 'title' }, { kind: 'drawing', height: 360, ...(layout === 'desktop' ? { beside: 356 } : null) }, { kind: 'rows', count: 3 }] : [{ kind: 'title' }, { kind: 'drawing', height: 420 }]} />
      )}
    </Workbench>
  );
}

/** How much of what stands on the board is done, in the unit the sprint is counted in. */
export function tallyOf(items: Work['items'], unit: CountUnitWord) {
  const size = (item: Work['items'][number]) => (unit === 'points' ? (item.estimate ?? 0) : 1);
  const total = items.reduce((sum, i) => sum + size(i), 0);
  const done = items.reduce((sum, i) => sum + (i.status === 'done' ? size(i) : 0), 0);
  return { done: Math.round(done * 10) / 10, total: Math.round(total * 10) / 10 };
}

function Desk({ data, board, offer }: { data: Running; board: BoardPage; offer: Offer }) {
  const { sprint, burndown } = data;
  const { unit } = burndown;
  const page = useWork(board, { flow: false, unit });
  const { w, phone, items, columns, shown, open, setOpen, close } = page;
  const { layout, scale } = useLook();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const backlog = useBacklog();
  const [said, hush] = useHeard(!page.itemOpen);
  const views = offer.views;
  const asked = params.view as SprintView | undefined;
  const view: SprintView = asked && views.includes(asked) ? asked : 'board';
  const go = (id: SprintView) => router.push((id === 'board' ? '/run/sprint' : `/run/sprint?view=${id}`) as Href);
  const togo = w.togo(burndown.daysToGo, burndown.case === 'past_end');
  const tally = tallyOf(items, unit);
  const tablet = layout === 'tablet';
  const closing = data.closeOffered && data.can.close;
  const plans = data.can.plan && data.next;
  const planNext = plans ? w.of(w.plan, plans) : null;
  const toPlan = () => router.push('/run/sprint/next' as Href);
  const rituals = { retrospective: offer.retrospective, records: offer.review === 'record' };
  const kinds = views.map((id) => ({ id, words: w.views[id] }));
  const switcher = views.length > 1 ? <Filter label={w.views.label} small={tablet} kinds={kinds} chosen={view} onChoose={go} /> : undefined;
  const span = w.span(sprint.startsOn, sprint.endsOn);
  const strip = tally.total > 0 ? <StripOf page={page} unit={unit} tally={tally} togo={togo} over={burndown.case === 'past_end'} /> : null;
  const goal = sprint.goal ? (
    <Goal w={w} small={!phone}>
      {sprint.goal}
    </Goal>
  ) : null;
  const wide = scale < 1.5;
  const row =
    phone || (!goal && !strip && !tablet) ? undefined : (
      <>
        {tablet ? switcher : <View style={{ flexShrink: 1, minWidth: 0 }}>{goal}</View>}
        {strip ? <View style={wide ? { marginStart: 'auto', flexGrow: 1, maxWidth: 560, minWidth: 0 } : { width: '100%' }}>{strip}</View> : null}
      </>
    );
  const kindsToAdd = backlog.data?.can.add ?? [];
  const ways: MenuWay[][] = [
    [
      ...(phone && planNext && !closing ? [{ words: planNext, icon: ArrowsClockwiseIcon, onPress: toPlan }] : []),
      ...(kindsToAdd.length ? [{ words: kindsToAdd.length === 1 && kindsToAdd[0] === 'bug' ? w.menu.addBug : w.menu.add, icon: PlusIcon, onPress: () => setOpen({ kind: 'add', bug: false }) }] : []),
      ...(data.can.columns ? [{ words: w.menu.columns, icon: KanbanIcon, onPress: () => setOpen({ kind: 'columns' as const }) }] : []),
      ...(closing && planNext ? [{ words: planNext, icon: ArrowsClockwiseIcon, onPress: toPlan }] : []),
      ...(data.can.close && !closing ? [{ words: w.of(w.close, sprint), note: w.fill(w.menu.closeFrom, { date: w.day(sprint.endsOn) }), icon: CheckCircleIcon, onPress: () => setOpen({ kind: 'close' as const }) }] : []),
    ],
    [
      { words: sprint.recorded.review || offer.review === 'read' ? w.records.openReview : w.records.review, onPress: () => router.push(`/run/sprint/${sprint.number}/review` as Href) },
      ...(offer.retrospective ? [{ words: sprint.recorded.retrospective ? w.records.openRetrospective : w.records.retrospective, onPress: () => router.push(`/run/sprint/${sprint.number}/retrospective` as Href) }] : []),
      { words: w.menu.past, icon: ClockCounterClockwiseIcon, onPress: () => setOpen({ kind: 'past' as const }) },
    ],
    ...(data.can.cancel ? [[{ words: w.menu.cancel, icon: XIcon, quiet: true, onPress: () => setOpen({ kind: 'cancel' as const }) }]] : []),
  ].filter((group) => group.length);
  const over = phone ? (
    <View style={{ gap: 6 }}>
      {strip}
      {tally.total > 0 ? <TallyWords w={w} unit={unit} tally={tally} togo={togo} over={burndown.case === 'past_end'} as="body" /> : togo ? <Words tone={burndown.case === 'past_end' ? 'lateInk' : 'mute'}>{togo}</Words> : null}
      {goal}
    </View>
  ) : tablet && goal ? (
    <View style={{ paddingBottom: 6 }}>{goal}</View>
  ) : null;
  const records = <Records data={{ today: data.today, sprint, ...rituals }} w={w} />;
  const height = useTall();
  // What the sprints before it finished, where this one holds nothing yet.
  const bars = barsOf(data, w.sprint).filter((bar) => bar.href);
  return (
    <Workbench
      name={w.sprint(sprint)}
      count={phone || strip ? span : [span, togo].filter(Boolean).join(w.comma)}
      views={tablet ? undefined : switcher}
      end={
        <>
          <View>
            <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={ways} />
          </View>
          {closing && !phone ? (
            <View style={{ marginStart: 10 }}>
              <Go landing="close" onPress={() => setOpen({ kind: 'close' })}>
                {w.of(w.close, sprint)}
              </Go>
            </View>
          ) : planNext && !phone ? (
            <View style={{ marginStart: 10 }}>
              <Second onPress={toPlan}>{planNext}</Second>
            </View>
          ) : null}
        </>
      }
      row={row}
      foot={said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={() => undefined} /> : undefined}
      flow={view !== 'board' || !items.length}
    >
      {closing && phone ? (
        <View style={{ marginTop: 4, marginBottom: 14 }}>
          <Go wide landing="close" onPress={() => setOpen({ kind: 'close' })}>
            {w.of(w.close, sprint)}
          </Go>
        </View>
      ) : null}
      {view !== 'standup' && !items.length ? (
        <View style={{ gap: 40 }}>
          <Empty title={w.left.noItems.title} words={w.left.noItems.words} start={data.can.plan ? { words: w.toBacklog, href: PAGE_HREF.backlog } : undefined} />
          {bars.length ? <PastDrawing bars={bars} average={data.velocity.average} unit={data.velocity.unit} w={w} scale={{ most: Math.max(1, ...bars.flatMap((b) => [b.planned ?? 0, b.done])), height }} /> : null}
          {records}
        </View>
      ) : view === 'board' ? (
        <BoardView
          page={page}
          before={
            <>
              {over}
              {phone ? (
                <View style={{ marginTop: over ? -8 : 0 }}>
                  <Filter small label={w.board.column} kinds={columns.filter((c) => c.count).map((c) => ({ id: c.id, words: w.column(c), count: c.count, calls: stuckIn(w, c) }))} chosen={shown?.id ?? ''} onChoose={page.pick} />
                </View>
              ) : null}
            </>
          }
          after={records}
        />
      ) : (
        <>
          {over}
          {view === 'standup' ? <StandupView page={page} sprintId={sprint.id} /> : <LeftView page={page} data={{ ...data, ...rituals }} />}
        </>
      )}
      {page.itemOpen ? <ItemPanel key={page.itemOpen} itemId={page.itemOpen} onClose={() => page.openItem(null)} /> : null}
      <WorkPanels page={page} />
      {open?.kind === 'close' ? <ClosePanel page={page} sprint={sprint} retrospective={offer.retrospective} /> : null}
      {open?.kind === 'cancel' ? <CancelPanel page={page} sprint={sprint} /> : null}
      {open?.kind === 'past' ? <PastPanel page={page} past={data.past} /> : null}
      {open?.kind === 'add' && backlog.data ? <AddItemPanel w={w} projectId={page.projectId} backlog={backlog.data} onClose={close} /> : null}
    </Workbench>
  );
}

/** The panels a sprint and work in flow share. */
export function WorkPanels({ page }: { page: Work }) {
  const { open } = page;
  return (
    <>
      {open?.kind === 'full' ? <FullPanel page={page} item={open.item} to={open.to} /> : null}
      {open?.kind === 'give' ? <GivePanel items={[open.item]} projectId={page.projectId} w={page.w} onClose={page.close} /> : null}
      {open?.kind === 'answers' ? <AnswersPanel page={page} /> : null}
      {open?.kind === 'owner' ? <OwnerPanel projectId={page.projectId} w={page.w} onClose={page.close} /> : null}
      {open?.kind === 'means' ? <MeansPanel page={page} /> : null}
      {open?.kind === 'columns' ? <ColumnsPanel page={page} /> : null}
    </>
  );
}

/** "12 of 21 points done, 2 working days to go": how the sprint stands, in one line. */
function TallyWords({ w, unit, tally, togo, over, as }: { w: Work['w']; unit: CountUnitWord; tally: { done: number; total: number }; togo: string; over: boolean; as: 'body' | 'note' }) {
  return (
    <Words as={as} weight="600">
      {w.doneOf(w.tally, unit, tally.done, tally.total)}
      {togo ? (
        <>
          {w.comma}
          <Words weight="400" tone={over ? 'lateInk' : 'mute'}>
            {togo}
          </Words>
        </>
      ) : null}
    </Words>
  );
}

/** Those words and one brick a point. On a phone they stand under it. */
function StripOf({ page, unit, tally, togo, over }: { page: Work; unit: CountUnitWord; tally: { done: number; total: number }; togo: string; over: boolean }) {
  const { w, items, phone } = page;
  const sized = useMemo(() => items.map((i) => ({ points: i.estimate ?? 0, done: i.status === 'done' })), [items]);
  if (phone) return <Strip items={sized} points={unit === 'points'} />;
  return (
    <Strip
      items={sized}
      points={unit === 'points'}
      most={400}
      words={
        <TallyWords w={w} unit={unit} tally={tally} togo={togo} over={over} as="note" />
      }
    />
  );
}

/** No sprint runs: when the next one can start, and what the last ones finished. */
function NoneRuns({ data }: { data: SprintPage }) {
  const w = useSprintWords(data.today);
  const height = useTall();
  const { next, velocity, past, can, today } = data;
  const bars = useMemo(() => barsOf(data, w.sprint), [data, w]);
  const most = Math.max(1, ...bars.flatMap((b) => [b.planned ?? 0, b.done]));
  const says = next ? w.of(next.startsOn <= today ? w.none.nextNow : w.none.next, next, { date: w.long(next.startsOn) }) : w.none.noNext;
  return (
    <Workbench name={w.page} flow>
      <View style={{ gap: 40, maxWidth: 680 }}>
        <Empty title={w.none.title} words={says} start={!can.plan ? undefined : next ? { words: w.of(w.plan, next), href: '/run/sprint/next' } : { words: w.toBacklog, href: PAGE_HREF.backlog }} />
        {bars.length ? <PastDrawing bars={bars} average={velocity.average} unit={velocity.unit} w={w} scale={{ most, height }} /> : null}
        {past.length ? (
          <View style={{ gap: 6 }}>
            <Words weight="600" heading={2}>
              {w.pastList.title}
            </Words>
            <PastRows w={w} past={past} />
          </View>
        ) : null}
      </View>
    </Workbench>
  );
}
