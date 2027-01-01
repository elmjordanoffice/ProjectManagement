/**
 * Planning the next sprint (docs/ui/pages/workbench.md section 4): the backlog by release beside the sprint as an open
 * box, as tall as the most the team has finished lately. What is chosen stands in it, each item as tall as its points; what
 * the sprint that runs may leave behind lies at its foot, dashed. A line stands at the average. The page never stops
 * anyone and never turns red: it says how much room there is, or by how much it is over. Starting waits for the server.
 */
import { useMemo, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { Locale, SprintPageWords } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useUnderBar } from '../kit/frame/room';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { BackTo, Empty, FootBar, Go, Loading, Menu, NotLoaded, NotSaved, NotShared, Panel, Second, Tool, Unfolds } from '../kit/parts';
import type { MenuWay } from '../kit/parts/contract';
import { OnFoot } from '../kit/sheet/OnFoot';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { chosenFor, estimateOf } from '../lib/instant/kinds/planning';
import { useTRPCClient } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { usePlanLive } from '../plan/data';
import { useHeard, useSaid } from '../plan/said';
import { AddSprintsSheet, nextLine } from '../plan/SprintLane';
import { SaidBar } from '../schedule/Bars';
import { mark } from '../schedule/mark';
import { RowStyle } from '../schedule/RowStyle';
import { useAgileNav } from '../shell/nav';
import { PAGE_HREF } from '../shell/navOrder';
import { ItemPanel } from '../shell/parts';
import { useShut, useTurn } from '../state/goOn';
import { useInstant } from '../state/history';
import { useSession } from '../state/session';
import { CardStyle } from '../tasks/CardStyle';
import { useCardDrag } from '../tasks/useCardDrag';
import { ArrowsClockwiseIcon, CalendarBlankIcon, DotsThreeIcon, ListBulletsIcon, PlusIcon, UploadSimpleIcon } from '../ui/icons';
import { Measured } from '../ui/Measured';
import { web } from '../ui/web';
import { useBacklog, usePlanning, type BacklogItem, type BacklogPage, type PlanningPage } from './data';
import { DatesPanel } from './DatesPanel';
import { GoalLine } from './GoalLine';
import { Bold, HoldBox, InsideRow, LyingBox, WhoDoesWhat, type HeldIn } from './HoldBox';
import { GivePanel } from './GivePanel';
import { Chooses, GroupHead, ItemLine, Some } from './ItemRows';
import { AddItemPanel } from './Panels';
import { useLineKeys } from './useLineKeys';
import { useSave, useSprintWords, useVoices } from './useWork';
import { releaseLabel } from './words';

type Planned = PlanningPage & { sprint: NonNullable<PlanningPage['sprint']> };

export default function PlanningScreen() {
  usePlanLive();
  const { m, layout } = useLook();
  const nav = useAgileNav();
  const planning = usePlanning();
  const data = planning.data;
  const w = useSprintWords(data?.today ?? '');
  const name = data?.sprint ? w.of(w.plan, data.sprint) : w.planning.title;
  useInFrame({ name, back: { words: w.planning.back, href: '/run/sprint' } });
  if (data?.sprint) return <Desk data={data as Planned} />;
  return (
    <Workbench name={name} back={layout === 'phone' ? undefined : <BackTo words={w.planning.back} href="/run/sprint" />} flow>
      {nav && !nav.sprint ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : data ? (
        <NoneLaid data={data} w={w} />
      ) : planning.isError ? (
        <NotLoaded error={planning.error} onRetry={() => void planning.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 8 }]} />
      )}
    </Workbench>
  );
}

/** No sprint comes after the one that runs: laying out more, for whoever may. */
function NoneLaid({ data, w }: { data: PlanningPage; w: SprintPageWords }) {
  const { locale, m } = useLook();
  const [adding, setAdding] = useState(false);
  const turn = useTurn(adding, setAdding);
  const p = w.planning;
  const add = data.addSprints;
  return (
    <>
      <Empty
        title={data.active ? p.none.title : p.none.first}
        words={add ? nextLine(locale, m, add.next, add.weeks) : p.none.words}
        start={add ? { words: p.none.add, onPress: () => setAdding(true) } : { words: w.toBacklog, href: PAGE_HREF.backlog }}
      />
      {adding && add ? <AddSprintsSheet weeks={add.weeks} onClose={() => turn(false)} /> : null}
    </>
  );
}

interface Group {
  id: string;
  name: string;
  /** Its name is one a person gave it. */
  record: boolean;
  items: BacklogItem[];
  note: string;
}

/** The backlog by release, the nearest first, what has none at the end; in each the order the team keeps it in. */
function groupsOf(items: readonly BacklogItem[], releases: BacklogPage['releases'], w: SprintPageWords, locale: Locale, mode: PlanningPage['estimates']): Group[] {
  const by = new Map<string, BacklogItem[]>();
  for (const item of items) by.set(item.release?.id ?? '', [...(by.get(item.release?.id ?? '') ?? []), item]);
  const numbered = [...by].map(([id, list]) => ({ id, list, release: list[0]!.release }));
  numbered.sort((a, b) => (a.release?.number ?? Infinity) - (b.release?.number ?? Infinity));
  return numbered.map(({ id, list, release }) => {
    const unit = mode === 'points' && list.every((i) => i.estimate !== null) ? 'points' : 'items';
    const amount = w.size(unit, unit === 'items' ? list.length : list.reduce((sum, i) => sum + i.estimate!, 0));
    const due = releases.find((r) => r.id === id)?.milestone?.due;
    return {
      id,
      name: release ? releaseLabel(locale, release) : numbered.length === 1 ? w.planning.list : w.planning.noRelease,
      record: !!release?.name,
      items: list,
      note: due ? w.fill(w.planning.release, { amount, date: w.day(due) }) : amount,
    };
  });
}

/** How much room there is, or by how much it is over. It is said, and never stops anyone. */
export function roomSaid(w: SprintPageWords, { unit, average, best }: Pick<PlanningPage['guide'], 'unit' | 'average' | 'best'>, total: number): { words: string; free: number } | null {
  if (average === null) return null;
  const free = Math.round((average - total) * 10) / 10;
  const p = w.planning;
  if (free > 0) return { words: w.fill(p.room, { amount: w.whole(unit, free) }), free };
  if (free === 0) return { words: p.full, free };
  return { words: best !== null && total > best ? p.best : w.fill(p.past, { amount: w.whole(unit, -free) }), free };
}

function Desk({ data }: { data: Planned }) {
  const { sprint, active, guide, can, chosen, backlog, stillOpen, comingOver } = data;
  const { c, locale, layout, scale, window: size, float } = useLook();
  const router = useRouter();
  const client = useTRPCClient();
  const params = useLocalSearchParams<{ item?: string }>();
  const projectId = useSession().project!.id;
  const w = useSprintWords(data.today);
  const voices = useVoices(data.today);
  const p = w.planning;
  const lists = useBacklog();
  const instant = useInstant();
  const say = useSaid();
  const start = useSave();
  const [open, setOpen] = useState<'add' | 'dates' | 'sprints' | 'inside' | null>(null);
  const shut = useShut(open, setOpen);
  const [giving, setGiving] = useState<readonly BacklogItem[] | null>(null);
  const shutGiving = useShut(giving, setGiving);
  const manages = useManagesProject();
  const [turned, setTurned] = useState<Record<string, boolean>>({});
  const [tall, setTall] = useState(0);
  const [area, setArea] = useState<ComponentRef<typeof View> | null>(null);
  const itemOpen = params.item ?? null;
  const [said, hush] = useHeard(!itemOpen);
  const under = useUnderBar();
  const phone = layout === 'phone';
  // With large text there is no room for the box beside the list, so it lies over it as on a phone.
  const lies = phone || (layout === 'tablet' && scale >= 1.5);
  const narrow = size.width < 1400 * scale;
  const mayEstimate = lists.data?.can.estimate ?? false;

  const items = useMemo(() => [...chosen, ...backlog].sort((a, b) => (a.rank < b.rank ? -1 : 1)), [chosen, backlog]);
  const inIt = useMemo(() => new Set(chosen.map((i) => i.id)), [chosen]);
  const groups = useMemo(() => groupsOf(items, lists.data?.releases ?? [], w, locale, data.estimates), [items, lists.data?.releases, w, locale, data.estimates]);
  const nearest = groups[0]?.id;
  const folded = (id: string) => turned[id] ?? (id !== nearest && id !== '');

  const held: HeldIn[] = useMemo(() => {
    const counted = (i: BacklogItem) => (guide.unit === 'items' ? 1 : i.estimate);
    return [...[...stillOpen].sort((a, b) => (counted(b) ?? 0) - (counted(a) ?? 0)).map((item) => ({ item, size: counted(item), dashed: true })), ...chosen.map((item) => ({ item, size: counted(item), dashed: false }))];
  }, [stillOpen, chosen, guide.unit]);
  const total = held.reduce((sum, i) => sum + (i.size ?? 0), 0);
  const room = roomSaid(w, guide, total);
  const past = data.lastClosed.map((s) => ({ key: String(s.number), done: guide.unit === 'items' ? s.items : s.pointsTenths === null ? null : s.pointsTenths / 10, words: w.sprint(s) })).filter((s): s is { key: string; done: number; words: string } => s.done !== null);

  const put = (item: BacklogItem, into: boolean) => {
    if (!can.plan || inIt.has(item.id) === into) return;
    const { undo } = instant(chosenFor, { projectId, taskId: item.id, sprintId: into ? sprint.id : null }, item.version);
    say.success(w.named(w.of(into ? p.added : p.takenOut, sprint), item.name), { label: w.schedule.undo, run: undo });
  };
  const estimate = (item: BacklogItem, points: number | null) => {
    if (points === item.estimate) return;
    const { undo } = instant(estimateOf, { projectId, taskId: item.id, estimate: points }, item.version);
    say.success(points === null ? w.named(p.estimateGone, item.name) : w.named(p.estimated, item.name, { amount: w.size('points', points) }), { label: w.schedule.undo, run: undo });
  };
  useCardDrag<'in' | 'out'>(area, (id, to) => {
    const item = items.find((i) => i.id === id);
    if (item) put(item, to === 'in');
  });
  useLineKeys(area);

  const openItem = (id: string | null) => router.setParams({ item: id ?? undefined });
  const begin = () => start.run(() => client.sprints.start.mutate({ projectId, sprintId: sprint.id, version: sprint.version }), w.of(p.started, sprint), () => router.replace('/run/sprint' as Href));
  const starts = active ? w.of(data.today <= active.endsOn ? p.starts : p.startsOnce, active, { date: w.long(active.endsOn) }) : data.today > sprint.endsOn ? p.over : null;
  const go = data.startOffered && can.start;
  const mayAdd = (lists.data?.can.add.length ?? 0) > 0;
  const ways: MenuWay[][] = [
    [
      ...(mayAdd ? [{ words: p.menu.add, icon: PlusIcon, onPress: () => setOpen('add') }] : []),
      ...(data.days ? [{ words: p.menu.dates, icon: CalendarBlankIcon, onPress: () => setOpen('dates') }] : []),
      ...(data.addSprints ? [{ words: p.menu.sprints, icon: ArrowsClockwiseIcon, onPress: () => setOpen('sprints') }] : []),
      ...(lists.data?.can.importJira ? [{ words: p.menu.jira, icon: UploadSimpleIcon, href: '/plan/backlog?open=jira' }] : []),
    ],
    [{ words: p.menu.backlog, icon: ListBulletsIcon, href: '/plan/backlog' }],
  ];

  const goal = <GoalLine sprint={sprint} may={can.plan} projectId={projectId} w={w} />;
  const dashed = active && stillOpen.length ? w.of(p.dashed, active) : null;
  const sum = (
    <Words as="note">
      <Bold text={p.chosen} n={w.n(guide.chosen)} />
      {comingOver ? (
        <Words tone="mute">
          {w.comma}
          {w.of(comingOver.unit === guide.unit ? p.mayCome : p.mayComeCounted, { number: comingOver.from, name: active?.name ?? null }, { n: w.n(comingOver.amount), amount: w.size(comingOver.unit, comingOver.amount) })}
        </Words>
      ) : null}
    </Words>
  );
  const notes = (
    <>
      {guide.average === null ? (
        <Words as="small" tone="mute">
          {p.noAverage}
        </Words>
      ) : null}
      {dashed ? (
        <Words as="small" tone="mute">
          {dashed}
        </Words>
      ) : null}
      {guide.unit === 'items' && data.estimates === 'points' && guide.unestimated ? (
        <Words as="small" tone="mute">
          {w.count(w.left.unsized, guide.unestimated)}
        </Words>
      ) : null}
    </>
  );
  const box = { held, average: guide.average, past, unit: guide.unit, room: room?.words ?? null, sprint, w };
  const who = <WhoDoesWhat items={held} unit={guide.unit} w={w} voices={voices} onGive={manages ? setGiving : undefined} />;

  const list = items.length ? (
    <View {...mark({ column: 'out' })}>
      {groups.map((group) => {
        const shut = folded(group.id);
        return (
          <View key={group.id} role="group" aria-label={group.name}>
            <GroupHead id={group.id || 'none'} name={group.name} record={group.record} note={group.note} folded={shut} onFold={() => setTurned({ ...turned, [group.id]: !shut })} />
            <Unfolds open={!shut}>
              <Some of={group.items} w={w}>
                {(item) => {
                  const on = inIt.has(item.id);
                  return (
                    <ItemLine
                      key={item.id}
                      item={item}
                      w={w}
                      chosen={on}
                      pulled={can.plan}
                      note={item.epic && !lies ? w.own(item.epic.name) : null}
                      narrow={narrow}
                      onOpen={() => openItem(item.id)}
                      onEstimate={mayEstimate ? (points) => estimate(item, points) : undefined}
                      end={can.plan ? <Chooses on={on} label={w.named(on ? p.out : w.of(p.add, sprint), item.name)} onPress={() => put(item, !on)} /> : null}
                    />
                  );
                }}
              </Some>
            </Unfolds>
          </View>
        );
      })}
      {backlog.length ? null : (
        <Words as="note" tone="mute" style={{ paddingTop: 16 }}>
          {p.allIn}
        </Words>
      )}
    </View>
  ) : (
    <View style={{ gap: 14, paddingTop: 12, maxWidth: 460 }}>
      <View style={{ gap: 4 }}>
        <Words as="title" heading={2}>
          {p.empty.title}
        </Words>
        <Words tone="mute">{p.empty.words}</Words>
      </View>
      {mayAdd ? (
        <View style={{ flexDirection: 'row' }}>
          <Second onPress={() => setOpen('add')}>{p.empty.add}</Second>
        </View>
      ) : null}
    </View>
  );

  const startGo = (wide: boolean) => (
    <Go wide={wide} waiting={start.busy} onPress={begin}>
      {w.of(p.start, sprint)}
    </Go>
  );
  const beside = (layout === 'tablet' ? 300 : 400) * Math.min(1.3, scale);
  const failed = start.error ? <NotSaved error={start.error} why={start.why} /> : null;
  // On a phone the button is in the bar at the foot, so what became of the press stands over it.
  const below =
    go && phone ? (
      <View style={{ rowGap: 10 }}>
        {failed ? <OnFoot message>{failed}</OnFoot> : null}
        <FootBar acts={startGo(false)}>{sum}</FootBar>
      </View>
    ) : undefined;
  return (
    <Workbench
      name={w.of(w.plan, sprint)}
      count={w.span(sprint.startsOn, sprint.endsOn)}
      back={phone ? undefined : <BackTo words={p.back} href="/run/sprint" />}
      end={
        <>
          {!lies && starts ? (
            <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
              {starts}
            </Words>
          ) : null}
          <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={ways} />
          {go && !phone ? <View style={{ marginStart: 10 }}>{startGo(false)}</View> : null}
        </>
      }
      foot={said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={() => undefined} /> : below}
      flow
    >
      <RowStyle hover={c.hover} />
      <CardStyle lifted={float} over={c.ink} quiet={false} />
      {failed && !below ? <View style={{ paddingBottom: 12, maxWidth: 640 }}>{failed}</View> : null}
      {lies ? (
        <View ref={setArea}>
          <Ground of="paper" {...mark({ column: 'in' })} style={[{ paddingBottom: 12 }, scale < 1.6 ? web({ position: 'sticky', top: phone ? under : 0, zIndex: 6 }) : null]}>
            <LyingBox {...box} chosen={w.fill(p.chosen, { n: w.n(guide.chosen) })} counted={!!below} onPress={() => setOpen('inside')} />
            {notes}
          </Ground>
          {goal}
          {list}
          {starts ? (
            <Words as="note" tone="mute" style={{ paddingVertical: 20 }}>
              {starts}
            </Words>
          ) : null}
        </View>
      ) : (
        <View ref={setArea} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: layout === 'tablet' ? 32 : 56 }}>
          <View style={{ flex: 1, minWidth: 0 }}>{list}</View>
          <Measured
            onSize={({ height }) => setTall(height)}
            style={[{ width: beside, paddingBottom: 24 }, web({ position: 'sticky', top: Math.min(0, size.height - tall) })]}
          >
            <View role="region" aria-label={w.sprint(sprint)} testID="planning-summary">
              {goal}
              <View role="status" style={{ paddingTop: 16, gap: 2 }}>
                {room ? (
                  <Words as="name" weight="600" balance={false}>
                    {room.words}
                  </Words>
                ) : null}
                {sum}
              </View>
              <View {...mark({ column: 'in' })} style={{ marginTop: 14 }}>
                <HoldBox {...box} tablet={layout === 'tablet'} onOut={can.plan ? (item) => put(item, false) : undefined} />
              </View>
              <View style={{ gap: 2, marginTop: 8 }}>{notes}</View>
              {who}
            </View>
          </Measured>
        </View>
      )}

      {itemOpen ? <ItemPanel key={itemOpen} itemId={itemOpen} onClose={() => openItem(null)} /> : null}
      {giving ? <GivePanel key={giving.map((item) => item.id).join()} items={giving} projectId={projectId} w={w} onClose={shutGiving} /> : null}
      {open === 'add' && lists.data ? <AddItemPanel w={w} projectId={projectId} backlog={lists.data} onClose={shut} /> : null}
      {open === 'dates' && data.days ? <DatesPanel sprint={sprint} days={data.days} today={data.today} projectId={projectId} w={w} onClose={shut} /> : null}
      {open === 'sprints' && data.addSprints ? <AddSprintsSheet weeks={data.addSprints.weeks} onClose={shut} /> : null}
      {open === 'inside' ? (
        <Panel open onClose={shut} title={w.of(p.inside, sprint)} sub={sum}>
          <View style={{ gap: 22 }}>
            <View role="list" aria-label={w.of(p.inside, sprint)}>
              {held.map(({ item, dashed: kept }) => (
                <InsideRow key={item.id} item={item} w={w} note={kept && active ? w.of(p.ifNot, active) : null} onOut={!kept && can.plan ? () => put(item, false) : undefined} />
              ))}
            </View>
            {held.length ? who : null}
          </View>
        </Panel>
      ) : null}
    </Workbench>
  );
}
