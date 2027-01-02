/**
 * Tasks: the same work as the Schedule, by who does it and whether it can start (docs/ui/pages/workbench.md section 2).
 * Four ways to look at it, each its own entry of the browser's history: one's own, the list by phase, the board, and
 * each person's weeks. The list and the board share one filter, which stands in the address and is kept on the device.
 */
import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { tasksWords } from '@almodeer/i18n';
import { KeptSprints } from '../flow/KeptSprints';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Act, Filter, Go, Loading, Menu, NotLoaded, NotShared, Second, Tool } from '../kit/parts';
import type { MenuWay } from '../kit/parts/contract';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useCanUndo } from '../plan/actions';
import { usePlan, usePlanLive, useSeesPlan, type PlanSnapshot } from '../plan/data';
import { QuickAddSheet } from '../plan/QuickAdd';
import { useHeard } from '../plan/said';
import { rowAfter } from '../plan/selection';
import { PickBar, SaidBar } from '../schedule/Bars';
import { AssignPanel, RemovePanel, ShiftPanel } from '../schedule/Panels';
import { useProject } from '../screens/hooks';
import { ArrowUUpLeftIcon, ArrowUUpRightIcon, CheckCircleIcon, DotsThreeIcon, FunnelSimpleIcon, PlusIcon } from '../ui/icons';
import { BoardView } from './BoardView';
import { COLUMNS, inColumn } from './board';
import { Chips, FilterButton, FilterPanel, NoneShown, PhoneShowing, Whose, WordsOver } from './FilterTools';
import { ListView } from './ListView';
import { LoadView, WeeksRow } from './LoadView';
import { MineView } from './MineView';
import { useLoad } from './useLoad';
import { usePageKeys } from './usePageKeys';
import { useTasks, type TasksPage } from './useTasks';

/** A face's place in the row of them, and what the words and the filter beside them take. */
const FACE = 38;
const BESIDE = 640;

export default function TasksScreen() {
  const { locale, m, layout } = useLook();
  const sees = useSeesPlan();
  const plan = usePlan();
  usePlanLive();
  const w = useMemo(() => tasksWords(locale, plan.data?.today ?? ''), [locale, plan.data?.today]);
  useInFrame({ name: w.name });
  if (plan.data && sees) return <Desk snapshot={plan.data} />;
  return (
    <Workbench name={w.name} flow>
      {!sees ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : plan.isError ? (
        <NotLoaded error={plan.error} onRetry={() => void plan.refetch()} />
      ) : (
        <Loading blocks={layout === 'phone' ? [{ kind: 'button' }, { kind: 'rows', count: 6 }] : [{ kind: 'button' }, { kind: 'rows', count: 8 }]} />
      )}
    </Workbench>
  );
}

/** Once a visit Deputy writes the drafts of what the reader said in comments since they last answered. */
function useDraftsReady(projectId: string, on: boolean) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!on || asked.current === projectId) return;
    asked.current = projectId;
    client.commitments.prepareDrafts
      .mutate({ projectId })
      .then((r) => (r.queued > 0 ? qc.invalidateQueries(trpc.commitments.drafts.pathFilter()) : undefined))
      // The page asks its question with a draft or without one.
      .catch(() => undefined);
  }, [projectId, on, client, qc, trpc]);
}

function Desk({ snapshot }: { snapshot: PlanSnapshot }) {
  const page = useTasks(snapshot);
  const { w, phone, view, views, go, canEdit, chosen, board, mine, filters } = page;
  const { layout, columns, window: size, scale } = useLook();
  const load = useLoad(snapshot, view === 'workload');
  const [said, hush] = useHeard(!page.taskOpen);
  const kept = !!useProject().data?.keptSprints;
  usePageKeys(page);
  useDraftsReady(snapshot.projectId, view === 'mine' && snapshot.myPersonId !== null);
  const empty = !snapshot.tasks.some((task) => !task.summary);
  // While an answer is asked for, that is the page's one action.
  const waits = chosen.size > 0 || (view === 'mine' && !!mine.lead && mine.lead.asks !== 'told');
  const AddButton = waits ? Second : Go;
  const add = () => page.setOpen('add');
  const after = kept ? (
    <View style={{ marginTop: 40 }}>
      <KeptSprints />
    </View>
  ) : null;
  // Where the list and the board have their row of words, the first of them says how many there are.
  const count = empty || (!phone && (view === 'list' || view === 'board')) ? undefined : view === 'mine' ? w.ownCount(mine.count) || undefined : w.schedule.count(w.schedule.tasks, snapshot.counts.tasks);
  const faces = Math.floor((size.width - columns.start - BESIDE * Math.max(1, scale)) / FACE);
  const row = empty ? undefined : view === 'workload' ? (
    load.error && !load.data ? undefined : (
      <WeeksRow page={page} load={load} />
    )
  ) : view === 'mine' ? undefined : phone && view === 'board' ? (
    <View style={{ flexShrink: 1 }}>
      <Filter small label={w.board.column} kinds={COLUMNS.map((id) => ({ id, words: w.schedule.statuses[id], count: inColumn(board, id) }))} chosen={page.column} onChoose={page.setColumn} />
    </View>
  ) : phone ? undefined : (
    <>
      <View style={{ flexShrink: 1 }}>
        <WordsOver page={page} />
      </View>
      <View style={{ marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {layout === 'desktop' && faces > 3 ? <Whose page={page} most={faces} /> : null}
        <FilterButton page={page} />
      </View>
    </>
  );
  const bar =
    chosen.size && canEdit ? <PickBar snapshot={snapshot} chosen={chosen} w={w.schedule} outline={false} onAssign={() => page.setOpen('assign')} onShift={() => page.setOpen('shift')} onDelete={() => page.setOpen('remove')} onClear={page.letGo} /> : null;

  return (
    <Workbench
      name={w.name}
      count={count}
      one={empty ? undefined : <PhoneShowing page={page} />}
      views={empty ? undefined : <Filter label={w.schedule.views} kinds={views.map((id) => ({ id, words: w.view[id] }))} chosen={view} onChoose={(id) => go(id)} />}
      end={
        <>
          <MoreMenu page={page} empty={empty} />
          {!canEdit ? null : phone ? (
            <Tool icon={PlusIcon} label={w.schedule.add} onPress={add} />
          ) : (
            <View style={{ marginStart: 10 }}>
              <AddButton onPress={add}>{w.schedule.add}</AddButton>
            </View>
          )}
        </>
      }
      row={row}
      foot={
        said || bar ? (
          <View style={{ gap: 8 }}>
            {said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={page.toLast} /> : null}
            {bar}
          </View>
        ) : undefined
      }
      flow={view === 'mine' || empty}
    >
      {empty ? (
        <Empty page={page} />
      ) : view === 'mine' ? (
        <MineView page={page} after={after} />
      ) : view === 'workload' ? (
        <LoadView page={page} load={load} />
      ) : (
        <>
          {phone && filters.people.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Chips page={page} />
            </View>
          ) : null}
          {!page.kept.length ? <NoneShown page={page} /> : view === 'list' ? <ListView page={page} after={after} /> : <BoardView page={page} after={after} />}
        </>
      )}
      <Panels page={page} />
    </Workbench>
  );
}

/** What is done now and then: the way back, and choosing several to change together. */
function MoreMenu({ page, empty }: { page: TasksPage; empty: boolean }) {
  const { w, canEdit, actions, several, chooseNone, chooseSeveral, phone, view, setOpen } = page;
  const s = w.schedule;
  const can = useCanUndo();
  const groups: MenuWay[][] = [
    phone && view === 'board' && !empty ? [{ words: w.narrow.title, icon: FunnelSimpleIcon, onPress: () => setOpen('filter') }] : [],
    canEdit
      ? [
          { words: s.undo, icon: ArrowUUpLeftIcon, directional: true, off: !can.undo, onPress: () => void actions.undo() },
          { words: s.redo, icon: ArrowUUpRightIcon, directional: true, off: !can.redo, onPress: () => void actions.redo() },
        ]
      : [],
    canEdit && !empty ? [{ words: several ? s.stopChoosing : s.chooseSeveral, icon: CheckCircleIcon, onPress: several ? chooseNone : chooseSeveral }] : [],
  ];
  if (!groups.some((group) => group.length)) return null;
  return (
    <View>
      <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={groups} />
    </View>
  );
}

function Empty({ page: { w, canEdit } }: { page: TasksPage }) {
  return (
    <View style={{ paddingTop: 20, gap: 6, maxWidth: 560 }}>
      <Words as="title" heading={2}>
        {w.empty.title}
      </Words>
      <Words tone="mute">{canEdit ? w.empty.body : w.empty.read}</Words>
      {canEdit ? (
        <View style={{ flexDirection: 'row' }}>
          <Act href="/plan/schedule">{w.empty.schedule}</Act>
        </View>
      ) : null}
    </View>
  );
}

function Panels({ page }: { page: TasksPage }) {
  const { open, close, snapshot, chosen, w, canEdit, land } = page;
  const some = { snapshot, chosen, w: w.schedule, onClose: close };
  return (
    <>
      {open === 'filter' ? <FilterPanel page={page} /> : null}
      {canEdit ? (
        <>
          {open === 'assign' ? <AssignPanel {...some} /> : null}
          {open === 'shift' ? <ShiftPanel {...some} /> : null}
          {open === 'remove' ? (
            <RemovePanel
              {...some}
              onDone={() => {
                const next = rowAfter(page.listed, chosen);
                close();
                page.chooseNone();
                if (next) land(`row:${next}`);
              }}
            />
          ) : null}
          <QuickAddSheet open={open === 'add'} snapshot={snapshot} onClose={close} onAdded={(id) => land(`task:${id}`)} />
        </>
      ) : null}
    </>
  );
}
