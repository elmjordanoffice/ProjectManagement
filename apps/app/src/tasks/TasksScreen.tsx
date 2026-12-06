/**
 * Tasks: who does what, and what can start now. My tasks opens with What matters now (the next
 * commitment, who waits on whom, and a one-tap check-in on each), then the tasks by when they are
 * due; all tasks by phase with filters; a board by status; and each person's workload week by
 * week, in working days, with an early warning of overload.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, EmptyState, ErrorState, PageHeader, PageSkeleton, Segmented, Text, TextField } from '../ui';
import { CheckSquareOffsetIcon, FunnelIcon, PlusIcon, UserPlusIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import { usePlan, usePlanLive, useSeesPlan, type PlanSnapshot, type PlanTask } from '../plan/data';
import { PlanHidden } from '../plan/PlanHidden';
import { Chip } from '../plan/TaskSheet';
import { WhatMattersNow } from '../commitments/WhatMattersNow';
import { Board } from './Board';
import { groupByDue } from './groups';
import { phaseOf, TaskRow } from './TaskRow';
import { Workload } from './Workload';

type TasksView = 'mine' | 'list' | 'board' | 'workload';
const VIEWS: TasksView[] = ['mine', 'list', 'board', 'workload'];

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
  const defaultView: TasksView = snapshot?.canEdit ? 'list' : 'mine';
  const view: TasksView = VIEWS.includes(params.view as TasksView) ? (params.view as TasksView) : defaultView;

  if (!sees) return <PlanHidden />;
  if (plan.isPending) return <PageSkeleton rows={6} />;
  if (!snapshot) return <ErrorState onRetry={() => void plan.refetch()} detail={plan.error?.message} />;
  // The server says whose workload this person sees (none for the sponsor, or for a team member not
  // yet on the team list), so the view is never offered where it would only be refused. A link that
  // asks for the workload then opens My tasks instead, so the selected tab always matches what shows.
  const canSeeWorkload = !!snapshot.workload;
  const shown: TasksView = view === 'workload' && !canSeeWorkload ? 'mine' : view;
  const segments = [
    { value: 'mine' as const, label: t.m.tasks.tabs.mine },
    { value: 'list' as const, label: t.m.tasks.tabs.list },
    { value: 'board' as const, label: t.m.tasks.tabs.board },
    ...(canSeeWorkload ? [{ value: 'workload' as const, label: t.m.tasks.tabs.workload }] : []),
  ];

  return (
    <View style={{ gap: space[4] }}>
      <PageHeader title={t.m.tasks.title} subtitle={t.m.tasks.subtitle} />
      <View style={{ marginTop: -space[4] }}>
        <Segmented label={t.m.tasks.title} value={shown} segments={segments} onChange={(v) => router.setParams({ view: v })} />
      </View>
      {shown === 'mine' ? <MyTasks snapshot={snapshot} /> : null}
      {shown === 'list' ? <AllTasks snapshot={snapshot} /> : null}
      {shown === 'board' ? <Board snapshot={snapshot} /> : null}
      {shown === 'workload' ? <Workload snapshot={snapshot} /> : null}
    </View>
  );
}

function MyTasks({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const mine = useMemo(
    () => snapshot.tasks.filter((x) => !x.summary && !!snapshot.myPersonId && x.assignees.some((a) => a.personId === snapshot.myPersonId)),
    [snapshot],
  );
  if (!snapshot.myPersonId) return <EmptyState icon={UserPlusIcon} title={t.m.tasks.notOnTeamTitle} body={t.m.tasks.notOnTeamBody} />;
  if (mine.length === 0) return <EmptyState icon={CheckSquareOffsetIcon} title={t.m.tasks.emptyMineTitle} body={t.m.tasks.emptyMineBody} />;
  const groups = groupByDue(mine, snapshot.today, weekStart);
  return (
    <View style={{ gap: space[3] }}>
      <WhatMattersNow />
      {groups.map((g) => (
        <View key={g.group} style={{ gap: space[2] }}>
          <GroupTitle title={t.m.tasks.groups[g.group]} count={g.tasks.length} />
          <Card>
            <View role="list" aria-label={t.m.tasks.groups[g.group]}>
              {g.tasks.map((task) => (
                <TaskRow key={task.id} snapshot={snapshot} task={task} phase={phaseOf(snapshot, task)?.name} showPeople={false} />
              ))}
            </View>
          </Card>
        </View>
      ))}
    </View>
  );
}

type Filter = 'all' | 'mine' | 'late' | 'critical' | 'unassigned' | 'waiting';

function matches(task: PlanTask, filter: Filter, myPersonId: string | null): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'mine':
      return !!myPersonId && task.assignees.some((a) => a.personId === myPersonId);
    case 'late':
      return task.progress === 'late' || task.progress === 'behind';
    case 'critical':
      return task.critical;
    case 'unassigned':
      return task.assignees.length === 0;
    case 'waiting':
      return task.status !== 'done' && !task.ready;
  }
}

function AllTasks({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const [filter, setFilter] = useState<Filter>('all');
  const filters: Filter[] = ['all', ...(snapshot.myPersonId ? (['mine'] as const) : []), 'late', 'critical', 'unassigned', 'waiting'];
  const leaves = snapshot.tasks.filter((x) => !x.summary && matches(x, filter, snapshot.myPersonId));
  // Phases are the top-level summary tasks; tasks at the top level sit in a group of their own.
  const phases = snapshot.tasks.filter((x) => x.parentId === null && x.summary);
  const groups = [
    ...phases.map((p) => ({ phase: p as PlanTask | null, tasks: leaves.filter((x) => phaseOf(snapshot, x)?.id === p.id) })),
    { phase: null, tasks: leaves.filter((x) => x.parentId === null) },
  ].filter((g) => g.tasks.length > 0 || (filter === 'all' && g.phase && snapshot.canEdit));

  return (
    <View style={{ gap: space[3] }}>
      <View role="radiogroup" aria-label={t.m.plan.show} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1], alignItems: 'center' }}>
        <FunnelIcon size={16} color={t.c.inkMuted} />
        {filters.map((f) => (
          <Chip key={f} label={t.m.tasks.filters[f]} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>
      {snapshot.tasks.length === 0 ? (
        <EmptyState icon={CheckSquareOffsetIcon} title={t.m.plan.emptyTitle} body={snapshot.canEdit ? t.m.plan.emptyBody : t.m.plan.emptyReadOnlyBody} />
      ) : groups.length === 0 ? (
        <EmptyState icon={FunnelIcon} title={t.m.tasks.noMatchTitle} body={t.m.tasks.noMatchBody} />
      ) : (
        groups.map((g) => (
          <View key={g.phase?.id ?? 'top'} style={{ gap: space[2] }}>
            {g.phase ? <GroupTitle title={g.phase.name} count={g.tasks.length} /> : null}
            <Card>
              {g.tasks.length > 0 ? (
                <View role="list" aria-label={g.phase?.name ?? t.m.tasks.tabs.list}>
                  {g.tasks.map((task) => (
                    <TaskRow key={task.id} snapshot={snapshot} task={task} />
                  ))}
                </View>
              ) : null}
              {snapshot.canEdit && g.phase ? <AddToPhase phase={g.phase} /> : null}
            </Card>
          </View>
        ))
      )}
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
