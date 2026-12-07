/**
 * The tasks as cards in three columns by status. Moving a card, from its menu, changes the task's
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
import { AvatarStack, IconButton, MenuItem, Popover, Press, Segmented, Text, useToast, type PressRef } from '../ui';
import { DotsThreeIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import { shortName, type PlanSnapshot, type PlanTask } from '../plan/data';
import { canUpdateProgress, useTaskSheet } from '../plan/TaskSheet';
import { phaseOf, ReadyChip } from './TaskRow';
import type { Grouping } from './filters';
import { agreedDate, dueParts } from '../plan/due';
import { DetailLine } from '../commitments/DetailLine';

const COLUMNS = ['not_started', 'in_progress', 'done'] as const;
type Column = (typeof COLUMNS)[number];

export function Board({ snapshot, tasks, group }: { snapshot: PlanSnapshot; tasks: PlanTask[]; group: Grouping | null }) {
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
        <Columns snapshot={snapshot} tasks={tasks} only={only} />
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
            <Columns snapshot={snapshot} tasks={l.tasks} lane={l.title} counted={counted} only={only} />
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
}: {
  snapshot: PlanSnapshot;
  tasks: PlanTask[];
  lane?: string;
  counted?: boolean;
  /** On a phone, the one column shown. */
  only?: Column;
}) {
  const columns = COLUMNS.filter((status) => !only || status === only).map((status) => ({ status, tasks: tasks.filter((x) => x.status === status) }));
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
      {columns.map((c) => (
        <BoardColumn key={c.status} snapshot={snapshot} status={c.status} tasks={c.tasks} lane={lane} counted={counted} />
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
}: {
  snapshot: PlanSnapshot;
  status: Column;
  tasks: PlanTask[];
  lane?: string;
  counted: boolean;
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
          tasks.map((task) => <BoardCard key={task.id} snapshot={snapshot} task={task} status={status} />)
        )}
      </View>
    </View>
  );
}

/**
 * One card: the task's name, then one line with who does it, when it is due and whether it can
 * start (UX-65). Its moves are in a menu behind the button in its corner, always in view, so a card
 * moves without dragging and without a row of buttons on every card.
 */
function BoardCard({ snapshot, task, status }: { snapshot: PlanSnapshot; task: PlanTask; status: Column }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const actions = usePlanActions();
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const anchor = useRef<PressRef>(null);
  const can = canUpdateProgress(snapshot, task);
  const index = COLUMNS.indexOf(status);
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const assignees = task.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n);
  const due = agreedDate(task);
  const dates = dueParts(t.locale, t.m.tasks, due, task.finish, task.status !== 'done' && (due ?? task.finish) < snapshot.today);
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
  const corner = t.touch ? 44 : 32;
  return (
    <View
      role="listitem"
      style={{
        borderRadius: radius.m,
        borderCurve: 'continuous',
        backgroundColor: t.c.card,
        borderWidth: 1,
        borderColor: t.c.cardEdge,
      }}
    >
      <Press
        role="button"
        onPress={() => sheet.open(task.id)}
        ring="inner"
        style={({ hovered }) => ({
          paddingVertical: space[2],
          paddingStart: space[3],
          // Room for the menu button in the corner, beside the name and never over it.
          paddingEnd: can ? corner + space[2] : space[3],
          gap: space[1],
          borderRadius: radius.m,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        <Text variant="body" weight="600" numberOfLines={2} autoDirection>
          {task.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          {assignees.length > 0 ? <AvatarStack people={assignees.map((n) => ({ name: shortName(n) }))} size={20} max={3} /> : null}
          <DetailLine parts={dates} numberOfLines={1} />
          <ReadyChip task={task} />
        </View>
      </Press>
      {can ? (
        <View style={{ position: 'absolute', top: t.touch ? 0 : space[1], end: t.touch ? 0 : space[1] }}>
          <IconButton ref={anchor} icon={DotsThreeIcon} label={menuLabel} aria-haspopup="menu" onPress={() => setMenu(true)} />
        </View>
      ) : null}
      <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={menuLabel} width={260}>
        <View role="menu" aria-label={menuLabel}>
          {forward ? <MenuItem label={forward === 'done' ? b.done : b.start} onPress={() => void move(forward)} /> : null}
          {back ? <MenuItem label={interpolate(b.back, { status: t.m.task.statuses[back] })} onPress={() => void move(back)} /> : null}
        </View>
      </Popover>
    </View>
  );
}
