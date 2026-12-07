/** One task in a list: tick it done, see when it is due, whether it can start, and who does it. */
import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Icon, Press, Status, Text, useToast, Tooltip } from '../ui';
import { CheckIcon, CheckSquareIcon, DiamondIcon, HourglassIcon, SquareIcon } from '../ui/icons';
import { usePlanActions } from '../plan/actions';
import { shortName, type PlanSnapshot, type PlanTask } from '../plan/data';
import { readyWord } from './ready';
import { taskNames } from '../plan/format';
import { canUpdateProgress, useTaskSheet } from '../plan/TaskSheet';
import { agreedDate, dueParts } from '../plan/due';
import { DetailLine } from '../commitments/DetailLine';

/** The round tick of a task; checked when it is done. */
export function DoneTick({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  const done = task.status === 'done';
  const can = canUpdateProgress(snapshot, task);
  const size = t.touch ? 26 : 22;
  // The circle stays small; on a touch screen the area around it that takes the tap is a fingertip wide (UX-35).
  const box = t.touch ? 44 : size + 12;
  return (
    <Press
      role="checkbox"
      aria-checked={done}
      aria-label={interpolate(done ? t.m.tasks.reopen : t.m.tasks.markDone, { name: task.name })}
      disabled={!can}
      onPress={async () => {
        const saved = await actions.setProgress(task, { status: done ? 'not_started' : 'done' });
        // The toast's Undo reverts this tick, even if other tasks were ticked since.
        if (saved && !done) toast.success(interpolate(t.m.tasks.doneToast, { name: task.name }), { label: t.m.plan.undo, run: saved.undo });
      }}
      style={({ hovered }) => ({
        width: box,
        height: box,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: can ? 1 : 0.5,
        borderRadius: radius.pill,
        backgroundColor: hovered && can ? t.c.fill : 'transparent',
      })}
    >
      {({ hovered, focusVisible }) => (
        <>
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
          {/* A circle alone does not say what it does: its name shows on hover and focus (UX-34). */}
          {can ? <Tooltip label={interpolate(done ? t.m.tasks.reopen : t.m.tasks.markDone, { name: task.name })} show={hovered || focusVisible} /> : null}
        </>
      )}
    </Press>
  );
}

/** "Ready" when everything it waits for is done, otherwise "Waiting" (the row or the task says on what). */
export function ReadyChip({ task }: { task: PlanTask }) {
  const t = useTheme();
  const word = readyWord(task);
  if (!word) return null;
  if (word === 'ready') {
    // Neutral, not green: green means done, approved, confirmed or sure (docs/design-system.md, 3.2).
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space[2], height: 22, borderRadius: radius.pill, backgroundColor: t.c.fill }}>
        <Text variant="caption" weight="600">
          {t.m.tasks.ready}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space[2], height: 22, borderRadius: radius.pill, borderWidth: 1, borderColor: t.c.line }}>
      <Icon icon={HourglassIcon} size={12} color={t.c.inkMuted} />
      <Text variant="caption" tone="muted">
        {t.m.tasks.waiting}
      </Text>
    </View>
  );
}

/** The viewer's own word on a task they owe, as a coloured dot and its level (UX-15). */
export interface RowEstimate {
  tone: 'green' | 'amber' | 'red' | 'grey' | 'ink';
  label: string;
}

/** Choosing the row for a change to several tasks at once (UX-60), on All tasks for those who change the plan. */
export interface RowChoice {
  chosen: boolean;
  /** Shown without hovering: on a tablet, where there is no hover, or once any row is chosen. */
  always: boolean;
  onPress: (event: GestureResponderEvent) => void;
}

/**
 * The box that chooses a row. On a desktop it appears while the pointer is over the row or it has
 * focus, so the list stays quiet until a manager wants it; it is always in the Tab order, so focus
 * is never on something unseen.
 */
export function ChooseBox({ name, choice, hovered }: { name: string; choice: RowChoice; hovered: boolean }) {
  const t = useTheme();
  const shown = choice.always || choice.chosen || hovered;
  return (
    <Press
      role="checkbox"
      aria-checked={choice.chosen}
      aria-label={interpolate(t.m.plan.bulk.choose, { name })}
      onPress={choice.onPress}
      style={({ hovered: over, focused }) => ({
        width: t.touch ? 44 : 32,
        height: t.touch ? 44 : 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.s,
        opacity: shown || focused ? 1 : 0.0001,
        backgroundColor: over ? t.c.fill : 'transparent',
      })}
    >
      {({ hovered: over, focusVisible }) => (
        <>
          <Icon icon={choice.chosen ? CheckSquareIcon : SquareIcon} size={20} weight={choice.chosen ? 'fill' : 'regular'} color={choice.chosen ? t.c.link : t.c.inkMuted} />
          <Tooltip label={interpolate(t.m.plan.bulk.choose, { name })} show={over || focusVisible} />
        </>
      )}
    </Press>
  );
}

export function TaskRow({
  snapshot,
  task,
  phase,
  showPeople = true,
  estimate,
  choice,
}: {
  snapshot: PlanSnapshot;
  task: PlanTask;
  phase?: string | null;
  showPeople?: boolean;
  /** On My tasks: how sure the viewer said they are, so the list need not repeat the check-in's controls. */
  estimate?: RowEstimate | null;
  choice?: RowChoice;
}) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const sheet = useTaskSheet();
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const assignees = task.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n);
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x.name]));
  const waiting = task.waitingOn.map((id) => byId.get(id)).filter((n): n is string => !!n);
  const due = agreedDate(task);
  const dates = dueParts(t.locale, t.m.tasks, due, task.finish, task.status !== 'done' && (due ?? task.finish) < snapshot.today);
  const phone = t.layout === 'phone';
  const detail = [phase, !task.ready && task.status !== 'done' ? interpolate(t.m.tasks.waitingFor, { names: taskNames(t.locale, waiting) }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View
      role="listitem"
      onPointerEnter={choice ? () => setHovered(true) : undefined}
      onPointerLeave={choice ? () => setHovered(false) : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 52, borderRadius: radius.s, backgroundColor: choice?.chosen ? t.c.fill : 'transparent' }}
    >
      {choice ? <ChooseBox name={task.name} choice={choice} hovered={hovered} /> : null}
      <DoneTick snapshot={snapshot} task={task} />
      <Press
        role="button"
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
          {/* On a phone the dates go under the name, where "Due · planned" has room. */}
          {phone ? <DetailLine parts={dates} numberOfLines={1} /> : null}
          {phone && estimate ? <Status tone={estimate.tone} label={estimate.label} /> : null}
        </View>
        {phone || !estimate ? null : <Status tone={estimate.tone} label={estimate.label} />}
        {phone ? null : <ReadyChip task={task} />}
        {showPeople && assignees.length > 0 && !phone ? <AvatarStack people={assignees.map((n) => ({ name: shortName(n) }))} size={24} max={3} /> : null}
        {phone ? null : (
          <View style={{ minWidth: 92, alignItems: 'flex-end' }}>
            <DetailLine parts={dates} numberOfLines={1} />
          </View>
        )}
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
