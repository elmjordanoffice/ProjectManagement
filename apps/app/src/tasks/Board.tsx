/** The tasks as cards in three columns by status. Moving a card changes the task's status. */
import { ScrollView, View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Button, Press, Text, useToast } from '../ui';
import { ArrowLeftIcon, ArrowRightIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import { shortName, type PlanSnapshot, type PlanTask } from '../plan/data';
import { day } from '../plan/format';
import { canUpdateProgress, useTaskSheet } from '../plan/TaskSheet';
import { phaseOf, ReadyChip } from './TaskRow';

const COLUMNS = ['not_started', 'in_progress', 'done'] as const;
type Column = (typeof COLUMNS)[number];

export function Board({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const leaves = snapshot.tasks.filter((x) => !x.summary);
  const columns = COLUMNS.map((status) => ({ status, tasks: leaves.filter((x) => x.status === status) }));
  const body = columns.map((c) => <BoardColumn key={c.status} snapshot={snapshot} status={c.status} tasks={c.tasks} width={phone ? 300 : undefined} />);
  if (phone) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[3], paddingEnd: space[4] }} style={{ marginHorizontal: -space[4], paddingStart: space[4] }}>
        {body}
      </ScrollView>
    );
  }
  return <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>{body}</View>;
}

function BoardColumn({ snapshot, status, tasks, width }: { snapshot: PlanSnapshot; status: Column; tasks: PlanTask[]; width?: number }) {
  const t = useTheme();
  const tone = status === 'done' ? t.c.green : status === 'in_progress' ? t.c.accentFill : t.c.controlLine;
  return (
    <View style={{ flex: width ? undefined : 1, width, gap: space[2], padding: space[2], borderRadius: radius.l, backgroundColor: t.c.fill }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[2], paddingVertical: space[1] }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tone }} />
        <Text variant="headline" level={2} style={{ flex: 1 }}>
          {t.m.task.statuses[status]}
        </Text>
        <Text variant="footnote" tone="muted" tabular>
          {tasks.length}
        </Text>
      </View>
      <View role="list" aria-label={t.m.task.statuses[status]} style={{ gap: space[2] }}>
        {tasks.length === 0 ? (
          <Text variant="footnote" tone="muted" style={{ padding: space[3], textAlign: 'center' }}>
            {t.m.tasks.boardEmpty}
          </Text>
        ) : (
          tasks.map((task) => <BoardCard key={task.id} snapshot={snapshot} task={task} status={status} />)
        )}
      </View>
    </View>
  );
}

function BoardCard({ snapshot, task, status }: { snapshot: PlanSnapshot; task: PlanTask; status: Column }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const actions = usePlanActions();
  const toast = useToast();
  const can = canUpdateProgress(snapshot, task);
  const index = COLUMNS.indexOf(status);
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const assignees = task.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n);
  const phase = phaseOf(snapshot, task)?.name;
  const late = task.progress === 'late';
  const move = async (to: Column) => {
    const ok = await actions.setProgress(task, { status: to });
    if (ok && to === 'done') toast.success(interpolate(t.m.tasks.doneToast, { name: task.name }), { label: t.m.plan.undo, run: () => void actions.undo() });
  };
  const back = COLUMNS[index - 1];
  const forward = COLUMNS[index + 1];
  return (
    <View
      role="listitem"
      style={{
        borderRadius: radius.m,
        borderCurve: 'continuous',
        backgroundColor: t.c.card,
        borderWidth: 1,
        borderColor: t.c.cardEdge,
        overflow: 'hidden',
      }}
    >
      <Press
        role="button"
        aria-label={interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name })}
        onPress={() => sheet.open(task.id)}
        ring="inner"
        style={({ hovered }) => ({ padding: space[3], gap: space[2], backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
      >
        {phase ? (
          <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
            {phase}
          </Text>
        ) : null}
        <Text variant="body" weight="600" numberOfLines={3} autoDirection>
          {task.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <ReadyChip snapshot={snapshot} task={task} />
          <View style={{ flex: 1 }} />
          {assignees.length > 0 ? <AvatarStack people={assignees.map((n) => ({ name: shortName(n) }))} size={22} max={3} /> : null}
          <Text variant="footnote" tone={late ? 'danger' : 'muted'} weight={late ? '600' : '400'} tabular>
            {interpolate(t.m.tasks.due, { date: day(t.locale, task.finish, 'short') })}
          </Text>
        </View>
      </Press>
      {can ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], borderTopWidth: 1, borderColor: t.c.line, padding: space[1] }}>
          {back ? (
            <Button
              label={t.m.task.statuses[back]}
              aria-label={interpolate(t.m.tasks.moveTo, { name: task.name, status: t.m.task.statuses[back] })}
              variant="quiet"
              size="small"
              icon={ArrowLeftIcon}
              iconDirectional
              onPress={() => void move(back)}
            />
          ) : null}
          <View style={{ flex: 1 }} />
          {forward ? (
            <Button
              label={t.m.task.statuses[forward]}
              aria-label={interpolate(t.m.tasks.moveTo, { name: task.name, status: t.m.task.statuses[forward] })}
              variant="quiet"
              size="small"
              icon={ArrowRightIcon}
              iconDirectional
              iconEnd
              onPress={() => void move(forward)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
