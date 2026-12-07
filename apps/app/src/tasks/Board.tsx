/**
 * The tasks as cards in three columns by status, each card with who does it, when it is due and
 * how sure its owner is (docs/redesign.md section 3). Moving a card, from its menu, changes the task's
 * status. The filter bar can split the board into rows by person or by phase (UX-45), each row with
 * its own three columns; a task with two people on it is in both of their rows.
 *
 * A phone shows one column at a time, full width, chosen with a switch that counts each column
 * ("Not started 22 · In progress 2 · Done 4"), rather than columns scrolled sideways (UX-52).
 */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { IconButton, MenuItem, Popover, Segmented, Text, useToast, type PressRef } from '../ui';
import { DotsThreeIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { canUpdateProgress } from '../plan/TaskSheet';
import { phaseOf } from './TaskRow';
import type { Grouping } from './filters';
import type { CardEstimate } from './estimates';
import { TaskCard } from './TaskCard';

const COLUMNS = ['not_started', 'in_progress', 'done'] as const;
type Column = (typeof COLUMNS)[number];

export function Board({
  snapshot,
  tasks,
  group,
  estimates,
}: {
  snapshot: PlanSnapshot;
  tasks: PlanTask[];
  group: Grouping | null;
  /** How sure each commitment's owners are, by task. */
  estimates: ReadonlyMap<string, CardEstimate>;
}) {
  const t = useTheme();
  const count = (status: Column) => tasks.filter((x) => x.status === status).length;
  // On a phone, the column shown: work under way first, if there is any.
  const [column, setColumn] = useState<Column>(() => (count('in_progress') > 0 ? 'in_progress' : 'not_started'));
  const only = t.layout === 'phone' ? column : undefined;
  const switcher =
    t.layout === 'phone' ? (
      <Segmented
        label={t.m.handheld.boardColumn}
        value={column}
        segments={COLUMNS.map((status) => ({ value: status, label: `${t.m.task.statuses[status]} ${count(status)}` }))}
        onChange={setColumn}
      />
    ) : null;
  if (!group)
    return (
      <View style={{ gap: space[3] }}>
        {switcher}
        <Columns snapshot={snapshot} tasks={tasks} only={only} estimates={estimates} />
      </View>
    );
  const f = t.m.find.filters;
  // Rows in the plan's own order of people and phases, never ranked; empty rows are left out. A
  // person's row carries no counts: a number beside someone's name, done work included, invites the
  // comparison of people the product does not make.
  const counted = group !== 'person';
  const lanes =
    group === 'person'
      ? [
          ...snapshot.people.map((p) => ({ key: p.id, title: p.name, tasks: tasks.filter((x) => x.assignees.some((a) => a.personId === p.id)) })),
          { key: 'nobody', title: f.nobody, tasks: tasks.filter((x) => x.assignees.length === 0) },
        ]
      : [
          ...snapshot.tasks
            .filter((x) => x.parentId === null && x.summary)
            .map((p) => ({ key: p.id, title: p.name, tasks: tasks.filter((x) => phaseOf(snapshot, x)?.id === p.id) })),
          { key: 'none', title: f.notInPhase, tasks: tasks.filter((x) => !phaseOf(snapshot, x)) },
        ];
  return (
    <View style={{ gap: space[5] }}>
      {switcher}
      {lanes
        .filter((l) => l.tasks.length > 0)
        .map((l) => (
          <View key={l.key} role="region" aria-label={l.title} style={{ gap: space[2] }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], paddingHorizontal: space[1] }}>
              <Text variant="headline" level={2} autoDirection>
                {l.title}
              </Text>
              {counted ? (
                <Text variant="footnote" tone="muted" tabular>
                  {l.tasks.length}
                </Text>
              ) : null}
            </View>
            <Columns snapshot={snapshot} tasks={l.tasks} lane={l.title} counted={counted} only={only} estimates={estimates} />
          </View>
        ))}
    </View>
  );
}

/** The three status columns; in a row of the board, their names say whose or which phase's they are. */
function Columns({
  snapshot,
  tasks,
  lane,
  counted = true,
  only,
  estimates,
}: {
  snapshot: PlanSnapshot;
  tasks: PlanTask[];
  lane?: string;
  counted?: boolean;
  /** On a phone, the one column shown. */
  only?: Column;
  estimates: ReadonlyMap<string, CardEstimate>;
}) {
  const columns = COLUMNS.filter((status) => !only || status === only).map((status) => ({ status, tasks: tasks.filter((x) => x.status === status) }));
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
      {columns.map((c) => (
        <BoardColumn key={c.status} snapshot={snapshot} status={c.status} tasks={c.tasks} lane={lane} counted={counted} estimates={estimates} />
      ))}
    </View>
  );
}

function BoardColumn({
  snapshot,
  status,
  tasks,
  lane,
  counted,
  estimates,
}: {
  snapshot: PlanSnapshot;
  status: Column;
  tasks: PlanTask[];
  lane?: string;
  counted: boolean;
  estimates: ReadonlyMap<string, CardEstimate>;
}) {
  const t = useTheme();
  const name = lane ? `${lane}: ${t.m.task.statuses[status]}` : t.m.task.statuses[status];
  const tone = status === 'done' ? t.c.green : status === 'in_progress' ? t.c.selectionFill : t.c.controlLine;
  return (
    <View style={{ flex: 1, gap: space[2], padding: space[2], borderRadius: radius.l, backgroundColor: t.c.fill }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[2], paddingVertical: space[1] }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tone }} />
        <Text variant="headline" level={lane ? 3 : 2} style={{ flex: 1 }}>
          {t.m.task.statuses[status]}
        </Text>
        {counted ? (
          <Text variant="footnote" tone="muted" tabular>
            {tasks.length}
          </Text>
        ) : null}
      </View>
      <View role="list" aria-label={name} style={{ gap: space[2] }}>
        {tasks.length === 0 ? (
          <Text variant="footnote" tone="muted" style={{ padding: space[3], textAlign: 'center' }}>
            {t.m.tasks.boardEmpty}
          </Text>
        ) : (
          tasks.map((task) => <BoardCard key={task.id} snapshot={snapshot} task={task} status={status} estimate={estimates.get(task.id)} />)
        )}
      </View>
    </View>
  );
}

/**
 * One card: the task's name, then who does it, when it is due, whether it can start and how sure
 * its owner is (UX-65). Its moves are in a menu behind the button in its corner, always in view, so
 * a card moves without dragging and without a row of buttons on every card.
 */
function BoardCard({ snapshot, task, status, estimate }: { snapshot: PlanSnapshot; task: PlanTask; status: Column; estimate?: CardEstimate }) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef>(null);
  const can = canUpdateProgress(snapshot, task);
  const index = COLUMNS.indexOf(status);
  const move = async (to: Column) => {
    setMenu(false);
    const saved = await actions.setProgress(task, { status: to });
    // The toast's Undo reverts this move, even if other cards were moved since.
    if (saved && to === 'done') toast.success(interpolate(t.m.tasks.doneToast, { name: task.name }), { label: t.m.plan.undo, run: saved.undo });
  };
  const back = COLUMNS[index - 1];
  const forward = COLUMNS[index + 1];
  const b = t.m.tasks.board;
  const menuLabel = interpolate(b.menu, { name: task.name });
  return (
    <>
      <TaskCard
        snapshot={snapshot}
        task={task}
        estimate={estimate}
        onFill
        corner={can ? <IconButton ref={anchor} icon={DotsThreeIcon} label={menuLabel} aria-haspopup="menu" onPress={() => setMenu(true)} /> : undefined}
      />
      <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={menuLabel} width={260}>
        <View role="menu" aria-label={menuLabel}>
          {forward ? <MenuItem label={forward === 'done' ? b.done : b.start} onPress={() => void move(forward)} /> : null}
          {back ? <MenuItem label={interpolate(b.back, { status: t.m.task.statuses[back] })} onPress={() => void move(back)} /> : null}
        </View>
      </Popover>
    </>
  );
}
