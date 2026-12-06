/** One task in a list: tick it done, see when it is due, whether it can start, and who does it. */
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Icon, Press, Text, useToast } from '../ui';
import { CheckIcon, DiamondIcon, HourglassIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import { shortName, type PlanSnapshot, type PlanTask } from '../plan/data';
import { day, names } from '../plan/format';
import { canUpdateProgress, useTaskSheet } from '../plan/TaskSheet';

/** The round tick of a task; checked when it is done. */
export function DoneTick({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  const done = task.status === 'done';
  const can = canUpdateProgress(snapshot, task);
  const size = t.layout === 'phone' ? 26 : 22;
  return (
    <Press
      role="checkbox"
      aria-checked={done}
      aria-label={interpolate(done ? t.m.tasks.reopen : t.m.tasks.markDone, { name: task.name })}
      disabled={!can}
      onPress={async () => {
        const ok = await actions.setProgress(task, { status: done ? 'not_started' : 'done' });
        if (ok && !done) toast.success(interpolate(t.m.tasks.doneToast, { name: task.name }), { label: t.m.plan.undo, run: () => void actions.undo() });
      }}
      style={({ hovered }) => ({
        width: size + 12,
        height: size + 12,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: can ? 1 : 0.5,
        borderRadius: radius.pill,
        backgroundColor: hovered && can ? t.c.fill : 'transparent',
      })}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: done ? 0 : 1.5,
          borderColor: t.c.controlLine,
          backgroundColor: done ? t.c.green : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {done ? <Icon icon={CheckIcon} size={size - 8} color="#FFFFFF" weight="bold" /> : null}
      </View>
    </Press>
  );
}

/** "Ready" when everything it waits for is done, otherwise what it is waiting for. */
export function ReadyChip({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  if (task.status === 'done') return null;
  if (task.ready) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space[2], height: 22, borderRadius: radius.pill, backgroundColor: t.c.fill }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.c.green }} />
        <Text variant="caption" weight="600">
          {t.m.tasks.ready}
        </Text>
      </View>
    );
  }
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x.name]));
  const waiting = task.waitingOn.map((id) => byId.get(id)).filter((n): n is string => !!n);
  return (
    <View
      aria-label={interpolate(t.m.tasks.waitingFor, { names: names(t.locale, waiting) })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space[2], height: 22, borderRadius: radius.pill, borderWidth: 1, borderColor: t.c.line }}
    >
      <Icon icon={HourglassIcon} size={12} color={t.c.inkMuted} />
      <Text variant="caption" tone="muted">
        {t.m.tasks.waiting}
      </Text>
    </View>
  );
}

export function TaskRow({ snapshot, task, phase, showPeople = true }: { snapshot: PlanSnapshot; task: PlanTask; phase?: string | null; showPeople?: boolean }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const assignees = task.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n);
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x.name]));
  const waiting = task.waitingOn.map((id) => byId.get(id)).filter((n): n is string => !!n);
  const late = task.progress === 'late';
  const phone = t.layout === 'phone';
  const detail = [phase, !task.ready && task.status !== 'done' ? interpolate(t.m.tasks.waitingFor, { names: names(t.locale, waiting) }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 52 }}>
      <DoneTick snapshot={snapshot} task={task} />
      <Press
        role="button"
        aria-label={interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name })}
        onPress={() => sheet.open(task.id)}
        ring="inner"
        style={({ hovered }) => ({
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          paddingVertical: space[2],
          paddingHorizontal: space[2],
          borderRadius: radius.s,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            {task.milestone ? <Icon icon={DiamondIcon} size={12} weight="fill" color={t.c.ink} /> : null}
            <Text
              variant="body"
              weight="500"
              numberOfLines={phone ? 2 : 1}
              autoDirection
              style={[{ flexShrink: 1 }, task.status === 'done' ? { textDecorationLine: 'line-through', color: t.c.inkMuted } : null]}
            >
              {task.name}
            </Text>
          </View>
          {detail ? (
            <Text variant="footnote" tone="muted" numberOfLines={1} autoDirection>
              {detail}
            </Text>
          ) : null}
        </View>
        {phone ? null : <ReadyChip snapshot={snapshot} task={task} />}
        {showPeople && assignees.length > 0 && !phone ? <AvatarStack people={assignees.map((n) => ({ name: shortName(n) }))} size={24} max={3} /> : null}
        <Text variant="footnote" weight={late ? '600' : '400'} tone={late ? 'danger' : 'muted'} tabular style={{ minWidth: phone ? undefined : 92, textAlign: t.isRTL ? 'left' : 'right' }}>
          {interpolate(t.m.tasks.due, { date: day(t.locale, task.finish, 'short') })}
        </Text>
      </Press>
    </View>
  );
}

/** The top-level phase a task belongs to, for context in flat lists. */
export function phaseOf(snapshot: PlanSnapshot, task: PlanTask): PlanTask | null {
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  let top: PlanTask | null = null;
  for (let p = task.parentId ? byId.get(task.parentId) : undefined; p; p = p.parentId ? byId.get(p.parentId) : undefined) top = p;
  return top;
}
