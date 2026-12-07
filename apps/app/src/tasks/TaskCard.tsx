/**
 * A task as a card (docs/redesign.md section 3, Tasks): its name, then who does it as avatars with
 * their names, when it is due, whether it can start, and how sure its owner is as a stone and its
 * word. My tasks shows these cards by when they are due, with the tick that marks one done; the
 * Board shows them in its status columns, with the menu that moves one. The card opens the task.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Icon, Press, Status, Text } from '../ui';
import { DiamondIcon } from '../ui/icons';
import { shortName, type PlanSnapshot, type PlanTask } from '../plan/data';
import { isolate, names, taskNames } from '../plan/format';
import { agreedDate, dueParts } from '../plan/due';
import { useTaskSheet } from '../plan/TaskSheet';
import { DetailLine } from '../commitments/DetailLine';
import type { CardEstimate } from './estimates';
import { cardWidth } from './cardWidth';
import { DoneTick, ReadyChip } from './TaskRow';

/** How much room the card leaves at its end for a button in its corner, such as the Board's menu. */
export function cornerRoom(touch: boolean): number {
  return (touch ? 44 : 32) + space[2];
}

export function TaskCard({
  snapshot,
  task,
  estimate,
  detail,
  tick = false,
  corner,
  onFill = false,
}: {
  snapshot: PlanSnapshot;
  task: PlanTask;
  /** How sure its owner is, where an owner has said. */
  estimate?: CardEstimate | null;
  /** A line under the name, such as the phase the task is in. */
  detail?: string | null;
  /** The round tick that marks it done, on My tasks. */
  tick?: boolean;
  /** A button in the card's top corner at the end, such as the Board's menu of moves. */
  corner?: ReactNode;
  /** The card sits on a filled column, as on the Board, rather than on the page. */
  onFill?: boolean;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const owners = task.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n);
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x.name]));
  const waiting = task.waitingOn.map((id) => byId.get(id)).filter((n): n is string => !!n);
  const due = agreedDate(task);
  const dates = dueParts(t.locale, t.m.tasks, due, task.finish, task.status !== 'done' && (due ?? task.finish) < snapshot.today);
  const done = task.status === 'done';
  const width = useContext(CardWidth);
  // The line under the name is the app's own: the phase's name, isolated, and what the task waits for.
  const why = [detail ? isolate(t.locale, detail) : null, !task.ready && !done && waiting.length > 0 ? interpolate(t.m.tasks.waitingFor, { names: taskNames(t.locale, waiting) }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View
      role="listitem"
      style={{
        width,
        flexDirection: 'row',
        alignItems: 'flex-start',
        borderRadius: radius.m,
        borderCurve: 'continuous',
        backgroundColor: t.c.card,
        borderWidth: onFill ? 1 : 0,
        borderColor: t.c.cardEdge,
        paddingStart: tick ? space[1] : 0,
      }}
    >
      {tick ? (
        <View style={{ paddingTop: space[1] }}>
          <DoneTick snapshot={snapshot} task={task} />
        </View>
      ) : null}
      <Press
        role="button"
        onPress={() => sheet.open(task.id)}
        ring="inner"
        style={({ hovered }) => ({
          flex: 1,
          minWidth: 0,
          minHeight: 44,
          gap: space[2],
          paddingVertical: space[3],
          paddingStart: tick ? space[1] : space[4],
          // Room for a button in the corner, beside the name and never over it.
          paddingEnd: corner ? cornerRoom(t.touch) : space[4],
          borderRadius: radius.m,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            {task.milestone ? <Icon icon={DiamondIcon} size={12} weight="fill" color={t.c.ink} /> : null}
            <Text
              variant="body"
              weight="600"
              numberOfLines={2}
              autoDirection
              style={[{ flexShrink: 1 }, done ? { textDecorationLine: 'line-through', color: t.c.inkMuted } : null]}
            >
              {task.name}
            </Text>
          </View>
          {why ? (
            <Text variant="footnote" tone="muted" numberOfLines={1}>
              {why}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space[2], rowGap: space[1] }}>
          {owners.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], flexShrink: 1, minWidth: 0 }}>
              <AvatarStack people={owners.map((n) => ({ name: n }))} size={24} max={3} />
              <Text variant="footnote" numberOfLines={1} style={{ flexShrink: 1 }}>
                {names(t.locale, owners.map(shortName))}
              </Text>
            </View>
          ) : null}
          <DetailLine parts={dates} numberOfLines={1} />
          {done ? null : <ReadyChip task={task} />}
        </View>
        {estimate && !done ? <Status tone={estimate.tone} label={estimate.label} /> : null}
      </Press>
      {corner ? <View style={{ position: 'absolute', top: t.touch ? 0 : space[1], end: t.touch ? 0 : space[1] }}>{corner}</View> : null}
    </View>
  );
}

/** The width each card in a grid takes; none outside a grid, where a card fills its column. */
const CardWidth = createContext<number | undefined>(undefined);

/** Cards side by side where there is room, as many to a row as fit; one under another on a phone. */
export function CardGrid({ label, children }: { label: string; children: ReactNode }) {
  const [row, setRow] = useState(0);
  const gap = space[2];
  return (
    <View
      role="list"
      aria-label={label}
      onLayout={(e) => setRow(Math.floor(e.nativeEvent.layout.width))}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}
    >
      <CardWidth.Provider value={row > 0 ? cardWidth(row, gap) : undefined}>{children}</CardWidth.Provider>
    </View>
  );
}
