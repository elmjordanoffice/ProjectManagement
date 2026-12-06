/**
 * The plan on a phone: the outline, each task with its dates, how far along it is, who does it, and
 * a thin line showing where it sits in the project. Tap a task to open it.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Button, EmptyState, Icon, Press, Segmented, Text } from '../ui';
import { CaretDownIcon, CaretRightIcon, ChartBarHorizontalIcon, DiamondIcon, PlusIcon } from '../ui/icons';
import { usePlanActions } from './actions';
import { shortName, visibleRows, type PlanFilter, type PlanSnapshot, type PlanTask, type Viewer } from './data';
import { day } from './format';
import { dayNumber } from './scale';
import { PROGRESS_TONE, useTaskSheet } from './TaskSheet';
import { PlanFacts } from './PlanFacts';

export function Outline({ snapshot, viewers }: { snapshot: PlanSnapshot; viewers: Viewer[] }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const actions = usePlanActions();
  const [filter, setFilter] = useState<PlanFilter>('all');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const rows = useMemo(() => visibleRows(snapshot.tasks, collapsed, filter, snapshot.myPersonId), [snapshot.tasks, collapsed, filter, snapshot.myPersonId]);
  const people = new Map(snapshot.people.map((p) => [p.id, p]));
  const hasChildren = new Set(snapshot.tasks.filter((x) => x.parentId).map((x) => x.parentId!));
  const first = dayNumber(snapshot.projectStart);
  const span = Math.max(1, dayNumber(snapshot.projectFinish) - first + 1);
  const todayAt = Math.min(1, Math.max(0, (dayNumber(snapshot.today) - first) / span));

  const add = async () => {
    const id = await actions.addTask({ name: t.m.plan.newTask });
    if (id) sheet.open(id);
  };

  return (
    <View style={{ gap: space[4] }}>
      <PlanFacts snapshot={snapshot} viewers={viewers} />
      {snapshot.tasks.length === 0 ? (
        <EmptyState
          icon={ChartBarHorizontalIcon}
          title={t.m.plan.emptyTitle}
          body={snapshot.canEdit ? t.m.plan.emptyBody : t.m.plan.emptyReadOnlyBody}
          action={snapshot.canEdit ? { label: t.m.plan.emptyAction, onPress: () => void add() } : undefined}
        />
      ) : (
        <>
          <View style={{ gap: space[2] }}>
            <Segmented
              label={t.m.plan.show}
              value={filter === 'mine' && !snapshot.myPersonId ? 'all' : filter}
              segments={[
                { value: 'all', label: t.m.tasks.filters.all },
                ...(snapshot.myPersonId ? [{ value: 'mine' as const, label: t.m.tasks.filters.mine }] : []),
                { value: 'late', label: t.m.tasks.filters.late },
                { value: 'critical', label: t.m.tasks.filters.critical },
              ]}
              onChange={setFilter}
            />
            {snapshot.canEdit ? (
              <Text variant="footnote" tone="muted">
                {t.m.plan.phoneEditHint}
              </Text>
            ) : null}
          </View>
          <View
            role="list"
            aria-label={t.m.plan.grid}
            style={{ borderRadius: radius.l, borderCurve: 'continuous', borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card, overflow: 'hidden' }}
          >
            {rows.map((task, i) => (
              <OutlineRow
                key={task.id}
                task={task}
                first={i === 0}
                assignees={task.assignees.map((a) => people.get(a.personId)?.name).filter((n): n is string => !!n)}
                expandable={hasChildren.has(task.id)}
                collapsed={collapsed.has(task.id)}
                onToggle={() =>
                  setCollapsed((set) => {
                    const next = new Set(set);
                    if (next.has(task.id)) next.delete(task.id);
                    else next.add(task.id);
                    return next;
                  })
                }
                onOpen={() => sheet.open(task.id)}
                bar={{
                  start: (dayNumber(task.start) - first) / span,
                  end: (dayNumber(task.finish) + 1 - first) / span,
                  today: todayAt,
                }}
              />
            ))}
          </View>
          {snapshot.canEdit ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={t.m.plan.addTask} icon={PlusIcon} variant="secondary" onPress={() => void add()} />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

function OutlineRow({
  task,
  first,
  assignees,
  expandable,
  collapsed,
  onToggle,
  onOpen,
  bar,
}: {
  task: PlanTask;
  first: boolean;
  assignees: string[];
  expandable: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onOpen: () => void;
  bar: { start: number; end: number; today: number };
}) {
  const t = useTheme();
  const colour = task.status === 'done' ? t.c.green : task.critical && !task.summary ? t.c.red : task.summary ? t.c.ink : t.c.accentFill;
  const dates = task.milestone ? day(t.locale, task.start) : `${day(t.locale, task.start, 'short')} – ${day(t.locale, task.finish)}`;
  const tone = PROGRESS_TONE[task.progress];
  const dot = tone === 'red' ? t.c.red : tone === 'amber' ? t.c.amber : tone === 'green' ? t.c.green : tone === 'ink' ? t.c.ink : t.c.controlLine;
  return (
    <View role="listitem" style={{ flexDirection: 'row', alignItems: 'stretch', borderTopWidth: first ? 0 : 1, borderColor: t.c.line }}>
      <View style={{ width: space[2] + (task.level - 1) * 14 }} />
      {expandable ? (
        <Press
          onPress={onToggle}
          aria-label={interpolate(collapsed ? t.m.plan.expand : t.m.plan.collapse, { name: task.name })}
          aria-expanded={!collapsed}
          style={{ width: 36, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon icon={collapsed ? CaretRightIcon : CaretDownIcon} size={16} color={t.c.inkMuted} directional={collapsed} />
        </Press>
      ) : (
        <View style={{ width: 12 }} />
      )}
      <Press
        role="button"
        aria-label={interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name })}
        onPress={onOpen}
        style={({ pressed }) => ({ flex: 1, paddingVertical: space[3], paddingEnd: space[4], gap: 6, backgroundColor: pressed ? t.c.fill : 'transparent' })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          {task.milestone ? <Icon icon={DiamondIcon} size={14} weight="fill" color={colour} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />}
          <Text variant="body" weight={task.summary ? '600' : '500'} numberOfLines={2} style={{ flex: 1 }} autoDirection>
            {task.name}
          </Text>
          {assignees.length > 0 ? <AvatarStack people={assignees.map((n) => ({ name: shortName(n) }))} size={24} max={3} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Text variant="footnote" tone="muted" tabular>
            {dates}
          </Text>
          {task.milestone ? null : (
            <Text variant="footnote" tone="muted" tabular>
              · {pluralise(t.locale, t.m.plan.days, task.duration)}
            </Text>
          )}
          <View style={{ flex: 1 }} />
          <Text variant="footnote" weight="600" tabular>
            {t.m.plan.progress[task.progress]}
          </Text>
        </View>
        <View aria-hidden style={{ height: 6, borderRadius: 3, backgroundColor: t.c.fill }}>
          <View
            style={{
              position: 'absolute',
              start: `${Math.max(0, bar.start) * 100}%`,
              width: `${Math.max(1.5, (bar.end - bar.start) * 100)}%`,
              top: 0,
              bottom: 0,
              borderRadius: 3,
              backgroundColor: colour,
              opacity: task.summary ? 0.85 : 1,
            }}
          />
          <View style={{ position: 'absolute', start: `${bar.today * 100}%`, top: -3, bottom: -3, width: 2, backgroundColor: t.c.link }} />
        </View>
      </Press>
    </View>
  );
}
