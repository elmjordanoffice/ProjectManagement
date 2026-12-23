/**
 * All tasks as a table on a wide screen (UX-48): Task, Person, Start, Due, Status and % done in
 * columns beside each name, still grouped by phase, under headings that sort the rows inside each
 * phase. Those who change the plan choose rows from the first column, as on the stacked list, and
 * anyone who may tick a task done does so from the second.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { formatPercent, interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { byText, Icon, Press, Status, Table, Text, type TableColumn, type TableGroup } from '../ui';
import { DiamondIcon } from '../ui/icons';
import { rowState, stateTone, stateWord, type RowState } from '../plan/todayState';
import { shortName, type PlanSnapshot, type PlanTask } from '../plan/data';
import { day, names, taskNames } from '../plan/format';
import { taskDates } from '../plan/due';
import { useTaskSheet } from '../plan/TaskSheet';
import { DetailLine } from '../commitments/DetailLine';
import { ChooseBox, DoneTick, ReadyChip, type RowChoice } from './TaskRow';

const STATUS_RANK: Record<RowState, number> = { late: 0, pastPlannedDay: 1, shouldHaveStarted: 2, behind: 3, dueToday: 4, startsToday: 5, on_track: 6, waiting: 7, not_started: 8, delivered: 9, done: 10 };

/** Where the task stands: ready to start, or the one state every page gives it (`rowState`). Late work that waits says both. */
function TaskStatus({ task, today }: { task: PlanTask; today: string }) {
  const t = useTheme();
  const state = rowState(task, today);
  if ((state === 'waiting' && !task.late) || (state === 'not_started' && task.ready)) {
    // The chip keeps its own width rather than stretching across the cell.
    return (
      <View style={{ alignItems: 'flex-start' }}>
        <ReadyChip task={task} />
      </View>
    );
  }
  return <Status tone={stateTone(task, today)} label={stateWord(t.m, task, today)} />;
}

export function TaskTable({
  snapshot,
  groups,
  footer,
  choice,
}: {
  snapshot: PlanSnapshot;
  groups: { phase: PlanTask | null; tasks: PlanTask[] }[];
  /** Below a phase's rows: the way to add a task to it. */
  footer: (phase: PlanTask) => ReactNode;
  choice?: (task: PlanTask) => RowChoice;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const w = t.m.tasks.columns;
  const text = byText(t.locale);
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x.name]));
  const who = (task: PlanTask) => names(t.locale, task.assignees.map((a) => shortName(people.get(a.personId) ?? '')).filter(Boolean));
  const due = (task: PlanTask) => task.due ?? task.finish;
  const columns: TableColumn<PlanTask>[] = [
    ...(choice
      ? [{ key: 'choose', label: w.choose, labelHidden: true, width: 48, cell: (task: PlanTask) => <ChooseBox name={task.name} choice={choice(task)} hovered /> }]
      : []),
    { key: 'tick', label: w.tick, labelHidden: true, width: 48, cell: (task) => <DoneTick snapshot={snapshot} task={task} /> },
    {
      key: 'name',
      label: w.name,
      flex: 3,
      compare: (a, b) => text(a.name, b.name),
      cell: (task) => {
        const waiting = task.waitingOn.map((id) => byId.get(id)).filter((n): n is string => !!n);
        return (
          <View style={{ gap: 2 }}>
            <Press role="button" onPress={() => sheet.open(task.id)} ring="inner" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], alignSelf: 'flex-start', borderRadius: radius.s }}>
              {task.milestone ? <Icon icon={DiamondIcon} size={12} weight="fill" color={t.c.ink} /> : null}
              <Text
                variant="body"
                weight="500"
                numberOfLines={2}
                autoDirection
                style={[{ flexShrink: 1 }, task.status === 'done' ? { textDecorationLine: 'line-through', color: t.c.inkMuted } : null]}
              >
                {task.name}
              </Text>
            </Press>
            {task.waiting && waiting.length > 0 ? (
              <Text variant="footnote" tone="muted" numberOfLines={1}>
                {interpolate(t.m.tasks.waitingFor, { names: taskNames(t.locale, waiting) })}
              </Text>
            ) : null}
          </View>
        );
      },
    },
    {
      key: 'people',
      label: w.people,
      width: 150,
      compare: (a, b) => text(who(a), who(b)),
      cell: (task) => (
        <Text variant="footnote" numberOfLines={2}>
          {who(task)}
        </Text>
      ),
    },
    {
      key: 'start',
      label: w.start,
      width: 96,
      compare: (a, b) => a.start.localeCompare(b.start),
      cell: (task) => (
        <Text variant="footnote" tabular>
          {day(t.locale, task.start, 'short')}
        </Text>
      ),
    },
    {
      key: 'due',
      label: w.due,
      width: 170,
      compare: (a, b) => due(a).localeCompare(due(b)),
      cell: (task) => (
        <DetailLine numberOfLines={2} parts={taskDates(t.locale, t.m, snapshot, task)} />
      ),
    },
    { key: 'status', label: w.status, width: 150, compare: (a, b) => STATUS_RANK[rowState(a, snapshot.today)] - STATUS_RANK[rowState(b, snapshot.today)], cell: (task) => <TaskStatus task={task} today={snapshot.today} /> },
    {
      key: 'done',
      label: w.done,
      width: 96,
      compare: (a, b) => a.percentComplete - b.percentComplete,
      cell: (task) => (
        <Text variant="footnote" tabular>
          {formatPercent(t.locale, task.percentComplete / 100)}
        </Text>
      ),
    },
  ];
  const tableGroups: TableGroup<PlanTask>[] = groups.map((g) => ({
    key: g.phase?.id ?? 'top',
    title: g.phase?.name,
    rows: g.tasks,
    footer: g.phase ? footer(g.phase) : undefined,
  }));
  return (
    <Table
      label={t.m.tasks.tabs.list}
      columns={columns}
      groups={tableGroups}
      rowKey={(task) => task.id}
      onOpen={(task) => sheet.open(task.id)}
      highlighted={choice ? (task) => choice(task).chosen : undefined}
    />
  );
}
