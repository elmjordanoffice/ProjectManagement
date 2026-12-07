/**
 * The task list beside the timeline, as in MS Project: row number, outline, length, dates,
 * predecessors written as row numbers, people and percent done. Click a row to select it; double-
 * click a cell to change it; Enter opens the task. The last row adds a task by typing its name.
 *
 * A cell being edited keeps the task, and the rows, as they were when the edit began. Leaving it
 * unchanged saves nothing. A change goes on top of the task as it is now while the cell's own value
 * is unchanged; when that value changed meanwhile, the change is saved against the version the edit
 * began from, so a teammate's change is refused rather than silently overwritten (the person's own
 * changes do not count: see versions.ts). Typed row numbers are read against the rows as they were.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import { radius, space } from '@almodeer/tokens';
import { familyFor, useTheme } from '../theme/ThemeProvider';
import { Avatar, Icon, IconButton, Press, Text, isWeb, useToast, web } from '../ui';
import { CaretDownIcon, CaretRightIcon, ChatCircleIcon, DiamondIcon, PlusIcon, SidebarSimpleIcon } from '../ui/icons';
import { incomingLinks, usePlanActions, type PredecessorsEdit } from './actions';
import { usePlan, type PlanSnapshot, type PlanTask } from './data';
import { day, dayCompact, durationToFinish, parseDay, parseDuration, parsePercent } from './format';
import { HEADER_HEIGHT, ROW_HEIGHT } from './scale';
import { alpha } from './Timeline';

export type ColumnKey = 'row' | 'name' | 'duration' | 'start' | 'finish' | 'predecessors' | 'people' | 'done';

const FIXED: { key: Exclude<ColumnKey, 'name'>; width: number; from: number }[] = [
  { key: 'row', width: 44, from: 0 },
  { key: 'duration', width: 72, from: 0 },
  { key: 'start', width: 96, from: 440 },
  { key: 'finish', width: 96, from: 530 },
  { key: 'predecessors', width: 100, from: 660 },
  { key: 'people', width: 92, from: 760 },
  { key: 'done', width: 64, from: 840 },
];
const ORDER: ColumnKey[] = ['row', 'name', 'duration', 'start', 'finish', 'predecessors', 'people', 'done'];

/** The columns that fit in the list's width; the name takes what is left. */
export function columnsFor(width: number): { key: ColumnKey; width: number }[] {
  const fixed = FIXED.filter((c) => width >= c.from);
  const used = fixed.reduce((sum, c) => sum + c.width, 0);
  const all: { key: ColumnKey; width: number }[] = [...fixed, { key: 'name', width: Math.max(140, width - used) }];
  return ORDER.flatMap((key) => all.filter((c) => c.key === key));
}

export const GRID_MIN = 360;
export const GRID_MAX = 940;

interface GridProps {
  snapshot: PlanSnapshot;
  calendar: Calendar;
  rows: PlanTask[];
  width: number;
  selectedId: string | null;
  collapsed: Set<string>;
  linkFrom: string | null;
  onSelect: (taskId: string) => void;
  onOpen: (taskId: string) => void;
  onToggle: (taskId: string) => void;
  onLinkTo: (taskId: string) => void;
}

function columnLabels(m: ReturnType<typeof useTheme>['m']): Record<ColumnKey, string> {
  return {
    row: m.plan.colRow,
    name: m.plan.colName,
    duration: m.plan.colDuration,
    start: m.plan.colStart,
    finish: m.plan.colFinish,
    predecessors: m.plan.colPredecessors,
    people: m.plan.colPeople,
    done: m.plan.colDone,
  };
}

/** The column names, for sighted readers; each cell also carries its column's name for screen readers. */
export function GridHeader({ width }: { width: number }) {
  const t = useTheme();
  const labels = columnLabels(t.m);
  return (
    <View aria-hidden style={{ width, height: HEADER_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', paddingBottom: space[2] }}>
      {columnsFor(width).map((c) => (
        <View key={c.key} style={{ width: c.width, paddingHorizontal: space[2] }}>
          <Text variant="caption" weight="600" tone="muted" numberOfLines={1} style={c.key === 'row' ? { textAlign: 'center' } : undefined}>
            {labels[c.key]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const DOUBLE_MS = 350;

/**
 * Read by screen readers, not shown: the column a cell belongs to, since the header row is drawn for
 * the eye only. It is clipped, not faded out, since iOS leaves fully transparent views out of what
 * VoiceOver reads; on a phone or tablet its one remaining pixel has no colour.
 */
const HIDDEN = [
  { position: 'absolute', width: 1, height: 1, overflow: 'hidden' } as const,
  isWeb ? web({ clipPath: 'inset(50%)', whiteSpace: 'nowrap' }) : { color: 'transparent' },
];
const EDITABLE: ColumnKey[] = ['name', 'duration', 'start', 'finish', 'predecessors', 'done'];

export function GridRows({ snapshot, calendar, rows, width, selectedId, collapsed, linkFrom, onSelect, onOpen, onToggle, onLinkTo }: GridProps) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  // When the plan shown here was fetched: `snapshot` is that plan.
  const { dataUpdatedAt } = usePlan();
  // The task, the links into it and the rows, as they were when the edit began.
  const [editing, setEditing] = useState<{ column: ColumnKey; base: PlanTask; began: PredecessorsEdit } | null>(null);
  const lastPress = useRef<{ key: string; at: number } | null>(null);
  const columns = columnsFor(width);
  const people = new Map(snapshot.people.map((p) => [p.id, p]));
  const hasChildren = new Set(snapshot.tasks.filter((x) => x.parentId).map((x) => x.parentId!));
  const changed = useChangedRows(snapshot);

  const canEditCell = (task: PlanTask, column: ColumnKey) => {
    if (column === 'done') return !task.summary && (snapshot.canEdit || task.assignees.some((a) => a.personId === snapshot.myPersonId));
    if (!snapshot.canEdit) return false;
    if (task.summary) return column === 'name';
    if (task.milestone && column === 'finish') return false;
    return EDITABLE.includes(column);
  };

  const press = (task: PlanTask, column: ColumnKey) => {
    if (linkFrom && linkFrom !== task.id) {
      onLinkTo(task.id);
      return;
    }
    const key = `${task.id}:${column}`;
    const now = Date.now();
    const double = lastPress.current?.key === key && now - lastPress.current.at < DOUBLE_MS;
    lastPress.current = { key, at: now };
    onSelect(task.id);
    if (!double) return;
    lastPress.current = null;
    if (canEditCell(task, column)) {
      setEditing({
        column,
        base: task,
        began: { links: incomingLinks(snapshot.links, task.id), rows: new Map(snapshot.tasks.map((x) => [x.row, x.id])), shownAt: dataUpdatedAt },
      });
    } else onOpen(task.id);
  };

  const commit = async (edit: NonNullable<typeof editing>, text: string) => {
    setEditing(null);
    const { base, column } = edit;
    const value = text.trim();
    // Left as it was: nothing to save, even if the task changed elsewhere meanwhile.
    if (value === initial(base, column).trim()) return;
    const now = snapshot.tasks.find((x) => x.id === base.id);
    if (!now) return;
    // The cell's value unchanged elsewhere: this change touches only it, so it goes on top of the task
    // as it is now. Changed: saved against the version the edit began from, which the server refuses.
    const was = initial(now, column) === initial(base, column) ? now : base;
    const task = { ...now, version: was.version };
    const bad = (message: string) => toast.error(message);
    switch (column) {
      case 'name':
        if (value && value !== was.name) await actions.updateTask(task, { name: value });
        return;
      case 'duration': {
        const n = parseDuration(value);
        if (n === null) return bad(t.m.plan.errors.badNumber);
        if (n !== was.duration) await actions.updateTask(task, { duration: n });
        return;
      }
      case 'start': {
        const iso = parseDay(value);
        if (!iso) return bad(t.m.plan.errors.badDate);
        if (iso !== was.start) await actions.updateTask(task, { start: iso });
        return;
      }
      case 'finish': {
        const iso = parseDay(value);
        if (!iso) return bad(t.m.plan.errors.badDate);
        const duration = durationToFinish(calendar, now.start, iso);
        if (duration === null) return bad(t.m.plan.errors.badDate);
        if (duration !== was.duration) await actions.updateTask(task, { duration });
        return;
      }
      case 'predecessors': {
        const result = await actions.setPredecessors(task, value, edit.began);
        if (!result.ok && result.message) bad(result.message);
        return;
      }
      case 'done': {
        const n = parsePercent(value);
        if (n === null) return bad(t.m.plan.errors.badPercent);
        if (n !== was.percentComplete) await actions.setProgress(task, { percent: n });
        return;
      }
      default:
        return;
    }
  };

  const initial = (task: PlanTask, column: ColumnKey) =>
    column === 'name'
      ? task.name
      : column === 'duration'
        ? String(task.duration)
        : column === 'start'
          ? day(t.locale, task.start)
          : column === 'finish'
            ? day(t.locale, task.finish)
            : column === 'predecessors'
              ? task.predecessors
              : String(task.percentComplete);

  return (
    <View style={{ width }}>
      <View role="list" aria-label={t.m.plan.grid}>
        {rows.map((task) => {
          const selected = task.id === selectedId;
          const accent = task.progress === 'late' ? t.c.red : task.progress === 'behind' ? t.c.amber : null;
          return (
            <View
              key={task.id}
              role="listitem"
              aria-current={selected ? true : undefined}
              aria-label={interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name })}
              style={{
                height: ROW_HEIGHT,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: changed.has(task.id) ? alpha(t.c.accentFill, 0.16) : selected ? t.c.glassSelected : 'transparent',
                borderBottomWidth: 0.5,
                borderColor: t.c.line,
              }}
            >
              {columns.map((c) => {
                const edit = editing?.base.id === task.id && editing.column === c.key ? editing : null;
                return (
                  <View key={c.key} style={{ width: c.width, height: ROW_HEIGHT, justifyContent: 'center' }}>
                    {edit ? (
                      <CellEditor
                        initial={initial(edit.base, c.key)}
                        label={interpolate(t.m.plan.editCell, { column: columnLabels(t.m)[c.key], name: task.name })}
                        onCommit={(text) => void commit(edit, text)}
                        onCancel={() => setEditing(null)}
                      />
                    ) : (
                      <Press
                        onPress={() => press(task, c.key)}
                        tabIndex={c.key === 'name' && (selected || (!selectedId && task.row === 1)) ? 0 : -1}
                        aria-label={c.key === 'name' ? interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name }) : undefined}
                        ring="inner"
                        style={[{ flex: 1, height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2], gap: space[1] }, web({ userSelect: 'none' })]}
                      >
                        {c.key === 'name' ? null : <Text style={HIDDEN}>{`${interpolate(t.m.plan.cellOf, { column: columnLabels(t.m)[c.key] })} `}</Text>}
                        <Cell
                          column={c.key}
                          task={task}
                          accent={accent}
                          people={people}
                          expandable={hasChildren.has(task.id)}
                          collapsed={collapsed.has(task.id)}
                          onToggle={() => onToggle(task.id)}
                          onOpen={() => onOpen(task.id)}
                          selected={selected}
                        />
                      </Press>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
      {snapshot.canEdit ? <QuickAdd width={width} afterTaskId={null} /> : null}
    </View>
  );
}

/** Rows someone has just changed, here or elsewhere, light up for a moment so the change is seen. */
function useChangedRows(snapshot: PlanSnapshot): Set<string> {
  const seen = useRef<Map<string, number> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [changed, setChanged] = useState<Set<string>>(new Set());
  useEffect(() => {
    const previous = seen.current;
    seen.current = new Map(snapshot.tasks.map((x) => [x.id, x.version]));
    // The first snapshot is the plan as it was found, not a change.
    if (!previous) return;
    const ids = snapshot.tasks.filter((x) => previous.has(x.id) && previous.get(x.id) !== x.version).map((x) => x.id);
    if (ids.length === 0) return;
    setChanged(new Set(ids));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setChanged(new Set()), 1600);
  }, [snapshot]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return changed;
}

function Cell({
  column,
  task,
  accent,
  people,
  expandable,
  collapsed,
  onToggle,
  onOpen,
  selected,
}: {
  column: ColumnKey;
  task: PlanTask;
  accent: string | null;
  people: Map<string, PlanSnapshot['people'][number]>;
  expandable: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onOpen: () => void;
  selected: boolean;
}) {
  const t = useTheme();
  switch (column) {
    case 'row':
      return (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          {accent ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent }} /> : null}
          <Text variant="caption" tone="muted" tabular>
            {task.row}
          </Text>
        </View>
      );
    case 'name':
      return (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[1], paddingStart: (task.level - 1) * 16, minWidth: 0 }}>
          {expandable ? (
            <Press
              role="button"
              onPress={onToggle}
              aria-label={interpolate(collapsed ? t.m.plan.expand : t.m.plan.collapse, { name: task.name })}
              aria-expanded={!collapsed}
              tabIndex={-1}
              style={{ width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 4 }}
            >
              <Icon icon={collapsed ? CaretRightIcon : CaretDownIcon} size={12} color={t.c.inkMuted} directional={collapsed} />
            </Press>
          ) : (
            <View style={{ width: 18 }} />
          )}
          {task.milestone ? <Icon icon={DiamondIcon} size={12} weight="fill" color={task.critical ? t.c.red : t.c.ink} /> : null}
          <Text variant="footnote" weight={task.summary ? '600' : '400'} numberOfLines={1} style={{ flex: 1 }} autoDirection>
            {task.name}
          </Text>
          {task.commentCount > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Icon icon={ChatCircleIcon} size={12} color={t.c.inkMuted} />
              <Text variant="caption" tone="muted" tabular>
                {task.commentCount}
              </Text>
            </View>
          ) : null}
          <OpenButton name={task.name} selected={selected} onOpen={onOpen} />
        </View>
      );
    case 'duration':
      return (
        <Text variant="footnote" tone={task.summary ? 'muted' : undefined} tabular numberOfLines={1}>
          {pluralise(t.locale, t.m.plan.daysShort, task.duration)}
        </Text>
      );
    case 'start':
      return (
        <Text variant="footnote" tabular numberOfLines={1}>
          {dayCompact(t.locale, task.start)}
        </Text>
      );
    case 'finish':
      return (
        <Text variant="footnote" tabular numberOfLines={1} tone={task.deadlineMissed ? 'danger' : undefined}>
          {dayCompact(t.locale, task.finish)}
        </Text>
      );
    case 'predecessors':
      return (
        <Text variant="footnote" tone="muted" tabular numberOfLines={1}>
          {task.predecessors}
        </Text>
      );
    case 'people': {
      const names = task.assignees.map((a) => people.get(a.personId)?.name).filter((n): n is string => !!n);
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {names.slice(0, 3).map((name, i) => (
            <View key={name} style={{ marginStart: i === 0 ? 0 : -6 }}>
              <Avatar name={name} size={22} ring={t.c.card} />
            </View>
          ))}
          {names.length > 3 ? (
            <Text variant="caption" tone="muted" style={{ marginStart: 4 }}>
              +{names.length - 3}
            </Text>
          ) : null}
        </View>
      );
    }
    case 'done':
      return (
        <Text variant="footnote" tabular numberOfLines={1} tone={task.percentComplete === 100 ? 'success' : undefined}>
          {formatPercent(t.locale, task.percentComplete / 100)}
        </Text>
      );
  }
}

/**
 * Opens the task. Shown on the selected row; on the others it stays out of the Tab order (the row
 * itself opens with Enter) and appears whenever it has focus, so focus is never on something unseen.
 */
function OpenButton({ name, selected, onOpen }: { name: string; selected: boolean; onOpen: () => void }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ opacity: selected || focused ? 1 : 0.0001 }}>
      <IconButton
        icon={SidebarSimpleIcon}
        label={`${t.m.plan.open}: ${name}`}
        onPress={onOpen}
        size={26}
        tabIndex={selected ? 0 : -1}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </View>
  );
}

function CellEditor({ initial, label, onCommit, onCancel }: { initial: string; label: string; onCommit: (text: string) => void; onCancel: () => void }) {
  const t = useTheme();
  const [text, setText] = useState(initial);
  const done = useRef(false);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save) onCommit(text);
    else onCancel();
  };
  return (
    <TextInput
      value={text}
      onChangeText={setText}
      autoFocus
      selectTextOnFocus
      aria-label={label}
      onSubmitEditing={() => finish(true)}
      onBlur={() => finish(true)}
      onKeyPress={(e) => {
        if (e.nativeEvent.key === 'Escape') finish(false);
      }}
      style={[
        {
          height: ROW_HEIGHT - 6,
          marginHorizontal: 2,
          paddingHorizontal: space[2],
          borderRadius: radius.xs,
          borderWidth: 2,
          borderColor: t.c.link,
          backgroundColor: t.c.raised,
          color: t.c.ink,
          fontSize: 13,
          fontFamily: familyFor(t.locale, '400'),
          textAlign: t.isRTL ? 'right' : 'left',
        },
        web({ outlineStyle: 'none' }),
      ]}
    />
  );
}

/** Type a name and press Enter to add a task at the end; the field stays ready for the next one. */
function QuickAdd({ width, afterTaskId }: { width: number; afterTaskId: string | null }) {
  const t = useTheme();
  const actions = usePlanActions();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const add = async () => {
    const value = name.trim();
    if (!value || busy) return;
    setBusy(true);
    const id = await actions.addTask({ name: value, afterTaskId });
    setBusy(false);
    if (id) setName('');
    input.current?.focus();
  };
  return (
    <View style={{ width, height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3] }}>
      <Icon icon={PlusIcon} size={14} color={t.c.inkMuted} />
      <TextInput
        ref={input}
        value={name}
        onChangeText={setName}
        placeholder={t.m.plan.addTask}
        placeholderTextColor={t.c.inkMuted}
        aria-label={t.m.plan.addTask}
        onSubmitEditing={() => void add()}
        blurOnSubmit={false}
        editable={!busy}
        style={[
          { flex: 1, height: ROW_HEIGHT - 8, color: t.c.ink, fontSize: 13, fontFamily: familyFor(t.locale, '400'), textAlign: t.isRTL ? 'right' : 'left' },
          web({ outlineStyle: 'none' }),
        ]}
      />
    </View>
  );
}
