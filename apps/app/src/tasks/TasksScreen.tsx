/**
 * Tasks: who does what, and what can start now (docs/redesign.md section 3). The page answers with
 * cards first: My tasks shows the person's own as cards by when they are due (who does each, the
 * due date and how sure its owner is), then What matters now (the next commitment, who waits on
 * whom, and a one-tap check-in on each); the Board shows the same cards in columns by status. All
 * tasks is one tap deeper: every task by phase with filters, as a table on a wide screen, where a
 * manager can choose tasks and change them together from the same selection bar as the Project
 * plan. Workload shows each person's working days week by week, with an early warning of overload.
 * All tasks and the Board share the filter bar of Commitments (UX-45), a sheet from the navigation
 * bar on a phone; each view is its own entry in the browser's history, so Back returns to the view
 * before.
 */
import { useMemo, useRef, useState } from 'react';
import { isLateOrAtRisk } from '@almodeer/domain';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, EmptyState, ErrorState, PageHeader, PageSkeleton, Segmented, Text, TextField, useTableRoom, web } from '../ui';
import { CheckSquareOffsetIcon, FunnelIcon, PlusIcon, UserPlusIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import { usePlan, usePlanLive, useSeesPlan, type PlanSnapshot, type PlanTask } from '../plan/data';
import { PlanHidden } from '../plan/PlanHidden';
import { pickHow } from '../plan/Grid';
import { SelectionBar } from '../plan/SelectionBar';
import { rangeOf, toggled } from '../plan/selection';
import { useCommitments } from '../commitments/data';
import { WhatMattersNow } from '../commitments/WhatMattersNow';
import { Board } from './Board';
import { commitmentEstimates, ownEstimates } from './estimates';
import { FilterBar, filterChoices } from './FilterBar';
import { activeCount, filterFacts, keeps, NOBODY, NO_FILTERS, sameFilters, type Filters } from './filters';
import { groupByDue } from './groups';
import { CardGrid, TaskCard } from './TaskCard';
import { phaseOf, TaskRow } from './TaskRow';
import { TaskTable } from './TaskTable';
import { useFilters, type FilterPage } from './useFilters';
import { Workload } from './Workload';
import { KeptSprints } from '../flow/KeptSprints';
import { useProject } from '../screens/hooks';

type TasksView = 'mine' | 'board' | 'list' | 'workload';
const VIEWS: TasksView[] = ['mine', 'board', 'list', 'workload'];

function Card({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        borderRadius: radius.l,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderColor: t.c.cardEdge,
        backgroundColor: t.c.card,
        paddingHorizontal: t.layout === 'phone' ? space[2] : space[4],
        paddingVertical: space[2],
      }}
    >
      {children}
    </View>
  );
}

function GroupTitle({ title, count }: { title: string; count: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], paddingHorizontal: space[1], marginTop: space[2] }}>
      <Text variant="headline" level={2}>
        {title}
      </Text>
      <Text variant="footnote" tone="muted" tabular>
        {count}
      </Text>
    </View>
  );
}

export default function TasksScreen() {
  const t = useTheme();
  const sees = useSeesPlan();
  const plan = usePlan();
  usePlanLive();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const snapshot = plan.data;
  const project = useProject();
  // Everyone starts on cards: their own, or the Board when nothing is assigned to them, as an empty
  // My tasks would only be a dead end. Every task as a table is one tap deeper.
  const hasOwn = !!snapshot && myTasks(snapshot).length > 0;
  const defaultView: TasksView = hasOwn ? 'mine' : 'board';
  const asked: TasksView = VIEWS.includes(params.view as TasksView) ? (params.view as TasksView) : defaultView;

  if (!sees) return <PlanHidden />;
  if (plan.isPending) return <PageSkeleton rows={6} />;
  if (!snapshot) return <ErrorState onRetry={() => void plan.refetch()} detail={plan.error?.message} />;
  // The server says whose workload this person sees (none for the sponsor, or for a team member not
  // yet on the team list), so the view is never offered where it would only be refused. A link that
  // asks for the workload then opens the person's usual view instead, so the selected tab always
  // matches what shows.
  const canSeeWorkload = !!snapshot.workload;
  const view: TasksView = asked === 'workload' && !canSeeWorkload ? defaultView : asked;
  const segments = [
    { value: 'mine' as const, label: t.m.tasks.tabs.mine },
    { value: 'board' as const, label: t.m.tasks.tabs.board },
    { value: 'list' as const, label: t.m.tasks.tabs.list },
    ...(canSeeWorkload ? [{ value: 'workload' as const, label: t.m.tasks.tabs.workload }] : []),
  ];

  return (
    <View style={{ gap: space[4] }}>
      {/* A working page: the compact title and what the plan holds, so the lists start higher (UX-62). */}
      <PageHeader
        compact
        title={t.m.tasks.title}
        count={[pluralise(t.locale, t.m.tasks.count, snapshot.counts.tasks), snapshot.counts.late > 0 ? pluralise(t.locale, t.m.tasks.lateCount, snapshot.counts.late) : null].filter(Boolean).join(' · ')}
      />
      <View style={{ marginTop: -space[4] }}>
        <Segmented label={t.m.tasks.title} value={view} segments={segments} onChange={(v) => router.push(`/run/tasks?view=${v}`)} views />
      </View>
      {view === 'mine' ? <MyTasks snapshot={snapshot} onSeeAll={() => router.push('/run/tasks?view=list')} /> : null}
      {view === 'list' ? <AllTasks snapshot={snapshot} /> : null}
      {view === 'board' ? <BoardView snapshot={snapshot} /> : null}
      {view === 'workload' ? <Workload snapshot={snapshot} /> : null}
      {/* The sprints kept read-only once the work no longer runs in sprints (docs/delivery-and-agile.md section 15). */}
      <KeptSprints shown={!!project.data?.keptSprints} />
    </View>
  );
}

/** The tasks assigned to the person, without the phases that group them. */
function myTasks(snapshot: PlanSnapshot): PlanTask[] {
  return snapshot.tasks.filter((x) => !x.summary && !!snapshot.myPersonId && x.assignees.some((a) => a.personId === snapshot.myPersonId));
}

function MyTasks({ snapshot, onSeeAll }: { snapshot: PlanSnapshot; onSeeAll: () => void }) {
  const t = useTheme();
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const mine = useMemo(() => myTasks(snapshot), [snapshot]);
  const commitments = useCommitments().data;
  const seeAll = { label: t.m.tasks.seeAll, onPress: onSeeAll };
  // The viewer's own last word on each task, so the cards show it as a stone rather than repeat the check-ins.
  const estimates = ownEstimates(t.locale, t.m, commitments?.commitments ?? [], commitments?.myPersonId ?? null);
  if (!snapshot.myPersonId) return <EmptyState icon={UserPlusIcon} title={t.m.tasks.notOnTeamTitle} body={t.m.tasks.notOnTeamBody} action={seeAll} />;
  if (mine.length === 0) return <EmptyState icon={CheckSquareOffsetIcon} title={t.m.tasks.emptyMineTitle} body={t.m.tasks.emptyMineBody} action={seeAll} />;
  const groups = groupByDue(mine, snapshot.today, weekStart);
  return (
    <View style={{ gap: space[4] }}>
      {groups.map((g) => (
        <View key={g.group} style={{ gap: space[2] }}>
          <GroupTitle title={t.m.tasks.groups[g.group]} count={g.tasks.length} />
          <CardGrid label={t.m.tasks.groups[g.group]}>
            {g.tasks.map((task) => (
              <TaskCard key={task.id} snapshot={snapshot} task={task} detail={phaseOf(snapshot, task)?.name} estimate={estimates.get(task.id)} tick />
            ))}
          </CardGrid>
        </View>
      ))}
      <WhatMattersNow />
    </View>
  );
}

/**
 * The filter bar's choices for a list of tasks, and the tasks it keeps. "At risk" reads the
 * commitments, so it means the same here as on the Commitments page.
 */
function useTaskFilter(snapshot: PlanSnapshot, page: Exclude<FilterPage, 'commitments'>) {
  const state = useFilters(page);
  const commitments = useCommitments().data;
  const atRisk = useMemo(() => new Set((commitments?.commitments ?? []).filter(isLateOrAtRisk).map((c) => c.taskId)), [commitments]);
  const facts = useMemo(() => filterFacts(snapshot, atRisk), [snapshot, atRisk]);
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const all = snapshot.tasks.filter((x) => !x.summary);
  const kept = all.filter((x) => keeps(facts.task(x), state.filters, snapshot.today, weekStart));
  const bar = (
    <FilterBar
      choices={filterChoices(snapshot, { nobody: true, status: page === 'tasks', group: page === 'board' })}
      filters={state.filters}
      onChange={state.set}
      saved={state.saved}
      onSave={state.save}
      onRemove={state.remove}
      shown={kept.length}
      total={all.length}
    />
  );
  return { filters: state.filters, kept, bar };
}

/** What an empty filtered list says. Nothing waiting for someone to take it on is good news, so it says so (UX-71). */
function NoMatch({ filters }: { filters: Filters }) {
  const t = useTheme();
  return sameFilters(filters, { ...NO_FILTERS, people: [NOBODY], group: filters.group }) ? (
    <EmptyState icon={CheckSquareOffsetIcon} title={t.m.tasks.allAssignedTitle} body={t.m.tasks.allAssignedBody} />
  ) : (
    <EmptyState icon={FunnelIcon} title={t.m.tasks.noMatchTitle} body={t.m.tasks.noMatchBody} />
  );
}

/** The Board with the filter bar; Status is left out, as the columns are the status. */
function BoardView({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const { filters, kept, bar } = useTaskFilter(snapshot, 'board');
  const commitments = useCommitments().data;
  const estimates = useMemo(() => commitmentEstimates(t.locale, t.m, commitments?.commitments ?? []), [t.locale, t.m, commitments]);
  return (
    <View style={{ gap: space[3] }}>
      {bar}
      {activeCount(filters) > 0 && kept.length === 0 ? (
        <NoMatch filters={filters} />
      ) : (
        <Board snapshot={snapshot} tasks={kept} group={filters.group} estimates={estimates} />
      )}
    </View>
  );
}

function AllTasks({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const { filters, kept, bar } = useTaskFilter(snapshot, 'tasks');
  const filtered = activeCount(filters) > 0;
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const anchor = useRef<string | null>(null);
  // Choosing tasks is for those who change the plan, on a tablet or a desktop; a phone has no room for the bar.
  const canChoose = snapshot.canEdit && t.layout !== 'phone';
  const room = useTableRoom();
  const leaves = kept;
  // Phases are the top-level summary tasks; tasks at the top level sit in a group of their own.
  const phases = snapshot.tasks.filter((x) => x.parentId === null && x.summary);
  const groups = [
    ...phases.map((p) => ({ phase: p as PlanTask | null, tasks: leaves.filter((x) => phaseOf(snapshot, x)?.id === p.id) })),
    { phase: null, tasks: leaves.filter((x) => x.parentId === null) },
  ].filter((g) => g.tasks.length > 0 || (!filtered && g.phase && snapshot.canEdit));
  // Only tasks still listed count as chosen: changing the filter or a task deleted elsewhere drops them out.
  const order = groups.flatMap((g) => g.tasks.map((x) => x.id));
  const chosen = new Set(order.filter((id) => picked.has(id)));
  const choose = (id: string, range: boolean) => {
    setPicked(range ? new Set([...chosen, ...rangeOf(order, anchor.current, id)]) : toggled(chosen, id));
    anchor.current = id;
  };

  return (
    <View style={{ gap: space[3] }} onLayout={room.onLayout}>
      {/* What the view is for; a phone says it on Run's home instead, under the page's name. */}
      {t.layout === 'phone' ? null : (
        <Text variant="footnote" tone="muted">
          {t.m.tasks.listIntro}
        </Text>
      )}
      {bar}
      {snapshot.tasks.length === 0 ? (
        <EmptyState icon={CheckSquareOffsetIcon} title={t.m.plan.emptyTitle} body={snapshot.canEdit ? t.m.plan.emptyBody : t.m.plan.emptyReadOnlyBody} />
      ) : groups.length === 0 ? (
        <NoMatch filters={filters} />
      ) : room.wide ? (
        // On a wide screen, one table with the phases as its groups (UX-48).
        <Card>
          <TaskTable
            snapshot={snapshot}
            groups={groups}
            footer={(phase) => (snapshot.canEdit ? <AddToPhase phase={phase} /> : null)}
            choice={canChoose ? (task) => ({ chosen: chosen.has(task.id), always: true, onPress: (e) => choose(task.id, pickHow(e) === 'range') }) : undefined}
          />
        </Card>
      ) : (
        groups.map((g) => (
          <View key={g.phase?.id ?? 'top'} style={{ gap: space[2] }}>
            {g.phase ? <GroupTitle title={g.phase.name} count={g.tasks.length} /> : null}
            <Card>
              {g.tasks.length > 0 ? (
                <View role="list" aria-label={g.phase?.name ?? t.m.tasks.tabs.list}>
                  {g.tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      snapshot={snapshot}
                      task={task}
                      choice={
                        canChoose
                          ? { chosen: chosen.has(task.id), always: t.layout === 'tablet' || chosen.size > 0, onPress: (e) => choose(task.id, pickHow(e) === 'range') }
                          : undefined
                      }
                    />
                  ))}
                </View>
              ) : null}
              {snapshot.canEdit && g.phase ? <AddToPhase phase={g.phase} /> : null}
            </Card>
          </View>
        ))
      )}
      {/* Stays at the foot of the window while the list scrolls under it. */}
      {canChoose && chosen.size > 0 ? (
        <View style={[{ alignItems: 'center', zIndex: 2 }, web({ position: 'sticky', bottom: space[3] })]}>
          <SelectionBar snapshot={snapshot} selected={chosen} onClear={() => setPicked(new Set())} deleting={deleting} onDeleting={setDeleting} />
        </View>
      ) : null}
    </View>
  );
}

/** Adds a task at the end of a phase by typing its name. */
function AddToPhase({ phase }: { phase: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const label = interpolate(t.m.tasks.addToPhase, { phase: phase.name });
  if (!open) {
    return (
      <View style={{ alignItems: 'flex-start', paddingVertical: space[1] }}>
        <Button label={label} variant="quiet" size="small" icon={PlusIcon} onPress={() => setOpen(true)} />
      </View>
    );
  }
  const add = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const id = await actions.addTask({ name: name.trim(), parentId: phase.id });
    setBusy(false);
    if (id) setName('');
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2], paddingVertical: space[2] }}>
      <View style={{ flex: 1 }}>
        <TextField label={label} labelHidden placeholder={t.m.tasks.taskName} value={name} onChangeText={setName} autoFocus onSubmitEditing={() => void add()} blurOnSubmit={false} />
      </View>
      <Button label={t.m.tasks.add} size="small" loading={busy} disabled={!name.trim()} onPress={() => void add()} />
      <Button label={t.m.common.done} size="small" variant="secondary" onPress={() => setOpen(false)} />
    </View>
  );
}
