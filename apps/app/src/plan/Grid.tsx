/**
 * The task list beside the timeline, as in MS Project: row number, outline, length, dates,
 * predecessors written as row numbers, people and percent done. Click a row to select it; double-
 * click a cell to change it; Enter opens the task. The last row adds a task by typing its name.
 * Shift-click chooses the rows from the selected one to the one clicked, and Ctrl or Cmd-click adds
 * or takes out one row, for a manager to change several at once.
 *
 * A cell being edited keeps the task, and the rows, as they were when the edit began. Leaving it
 * unchanged saves nothing. A change goes on top of the task as it is now while the cell's own value
 * is unchanged; when that value changed meanwhile, the change is saved against the version the edit
 * began from, so a teammate's change is refused rather than silently overwritten (the person's own
 * changes do not count: see versions.ts). Typed row numbers are read against the rows as they were.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { TextInput, View, type GestureResponderEvent } from 'react-native';
import { doneOfText, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import { radius, space } from '@almodeer/tokens';
import { familyFor, useTheme } from '../theme/ThemeProvider';
import { Avatar, Icon, IconButton, Press, Text, isWeb, useToast, web, Tooltip } from '../ui';
import { CaretDownIcon, CaretRightIcon, ChatCircleIcon, DiamondIcon, PlusIcon, SidebarSimpleIcon } from '../ui/icons';
import { rowState, stateWord, todayState, todayWash } from './todayState';
import { incomingLinks, usePlanActions, type PredecessorsEdit } from './actions';
import { milestoneTone } from './barTone';
import { columnsFor, type ColumnKey } from './columns';
import { recordedProgress, usePlan, type PlanSnapshot, type PlanTask } from './data';
import { isDoublePress, pressedAt, type LastPress } from './doublePress';
import { day, dayCompact, durationToFinish, parseDay, parseDuration, parsePercent } from './format';
import { HEADER_HEIGHT, ROW_HEIGHT } from './scale';
import { releaseLabel, sprintLabel } from '../sprints/words';
import { alpha } from './Timeline';

interface GridProps {
  snapshot: PlanSnapshot;
  calendar: Calendar;
  rows: PlanTask[];
  width: number;
  selectedId: string | null;
  /** The rows chosen together, when there are several. */
  picked: ReadonlySet<string>;
  collapsed: Set<string>;
  linkFrom: string | null;
  /** Whether the critical path is shown; a milestone's diamond is red only while it is late (docs/design-system.md section 14.2). */
  showCritical?: boolean;
  onSelect: (taskId: string, how: PickHow) => void;
  onOpen: (taskId: string) => void;
  onToggle: (taskId: string) => void;
  onLinkTo: (taskId: string) => void;
}

/** How a click chooses rows: this row alone, the rows from the selected one to it (Shift), or this one added or taken out (Ctrl or Cmd). */
export type PickHow = 'only' | 'range' | 'toggle';

type ClickLike = GestureResponderEvent & { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };

/** What a click with these keys held does to the selection. */
export function pickHow(event: GestureResponderEvent | undefined): PickHow {
  const e = event as ClickLike | undefined;
  if (e?.shiftKey) return 'range';
  if (e?.metaKey || e?.ctrlKey) return 'toggle';
  return 'only';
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

/**
 * Read by screen readers, not shown: the column a cell belongs to, since the header row is drawn for
 * the eye only, and, in the phone outline, work under way today, which the row's wash shows. It is clipped, not faded out, since iOS leaves fully transparent views out of what
 * VoiceOver reads; on a phone or tablet its one remaining pixel has no colour.
 */
export const HIDDEN = [
  { position: 'absolute', width: 1, height: 1, overflow: 'hidden' } as const,
  isWeb ? web({ clipPath: 'inset(50%)', whiteSpace: 'nowrap' }) : { color: 'transparent' },
];
const EDITABLE: ColumnKey[] = ['name', 'duration', 'start', 'finish', 'predecessors', 'done'];

export function GridRows({ snapshot, calendar, rows, width, selectedId, picked, collapsed, linkFrom, showCritical = false, onSelect, onOpen, onToggle, onLinkTo }: GridProps) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  // When the plan shown here was fetched: `snapshot` is that plan.
  const { dataUpdatedAt } = usePlan();
  // The task, the links into it and the rows, as they were when the edit began.
  const [editing, setEditing] = useState<{ column: ColumnKey; base: PlanTask; began: PredecessorsEdit } | null>(null);
  const lastPress = useRef<LastPress>(null);
  const columns = columnsFor(width);
  const people = new Map(snapshot.people.map((p) => [p.id, p]));
  const hasChildren = new Set(snapshot.tasks.filter((x) => x.parentId).map((x) => x.parentId!));
  const changed = useChangedRows(snapshot);

  const canEditCell = (task: PlanTask, column: ColumnKey) => {
    if (column === 'done') return !task.summary && (snapshot.canEdit || task.assignees.some((a) => a.personId === snapshot.myPersonId));
    if (!snapshot.canEdit) return false;
    // A row in a sprint takes its sprint's dates, and a phase that runs in sprints its planned sprints' (section 17.1).
    if ((task.sprintDated || task.inSprints) && (column === 'duration' || column === 'start' || column === 'finish')) return false;
    if (task.summary) return column === 'name';
    if (task.milestone && column === 'finish') return false;
    return EDITABLE.includes(column);
  };

  const press = (task: PlanTask, column: ColumnKey, event?: GestureResponderEvent) => {
    if (linkFrom && linkFrom !== task.id) {
      onLinkTo(task.id);
      return;
    }
    const how = pickHow(event);
    if (how !== 'only') {
      // Choosing rows, not opening one: a quick second click with a key held edits nothing.
      lastPress.current = null;
      onSelect(task.id, how);
      return;
    }
    // On a touch screen a tap on the task's name opens it, as a finger cannot aim for the small open button (UX-53).
    if (t.touch && column === 'name') {
      lastPress.current = null;
      onSelect(task.id, 'only');
      onOpen(task.id);
      return;
    }
    const key = `${task.id}:${column}`;
    const at = pressedAt(event);
    const double = isDoublePress(lastPress.current, key, at);
    lastPress.current = { key, at };
    onSelect(task.id, 'only');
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
        if (n !== recordedProgress(was).percent) await actions.setProgress(task, { percent: n });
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
              : String(recordedProgress(task).percent);

  return (
    <View style={{ width }}>
      <View role="list" aria-label={t.m.plan.grid}>
        {rows.map((task) => {
          const selected = task.id === selectedId;
          const chosen = picked.size > 1 && picked.has(task.id);
          const accent = task.late ? t.c.red : task.behind ? t.c.amber : null;
          const diamond = { done: t.c.ink, late: t.c.redInk, atRisk: t.c.amberEdge, critical: t.c.ink, plain: t.c.ink }[milestoneTone(task, showCritical)];
          const detail = sprintDetail(t, snapshot, task);
          const rowLabel = detail ? interpolate(t.m.agilePlan.schedule.row, { label: interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name }), detail }) : interpolate(t.m.plan.rowLabel, { row: task.row, name: task.name });
          // A list item cannot carry aria-selected, so a chosen row says so in its name.
          const named = chosen ? interpolate(t.m.plan.bulk.chosenRow, { label: rowLabel }) : rowLabel;
          // What the row is doing today is said in its name as well as washed across it.
          const today = todayState(task, snapshot.today);
          const waits = ['waiting', 'delivered'].includes(rowState(task, snapshot.today));
          const said = today === 'underway' ? t.m.plan.todayState.underway : today || waits ? stateWord(t.m, task, snapshot.today) : null;
          const label = said ? interpolate(t.m.plan.rowLabelToday, { label: named, state: said }) : named;
          const wash = todayWash(today, t.c);
          return (
            <View
              key={task.id}
              role="listitem"
              aria-current={selected ? true : undefined}
              aria-label={label}
              style={{
                height: ROW_HEIGHT,
                flexDirection: 'row',
                alignItems: 'center',
                // Chosen rows take the solid fill: the selected row's glass is white on the white grid in light appearance.
                // A wash for today sits under every other mark, so a selection still reads as one.
                backgroundColor: changed.has(task.id) ? alpha(t.c.selectionFill, 0.16) : chosen ? t.c.fill : selected ? t.c.glassSelected : (wash ?? 'transparent'),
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
                        onPress={(e) => press(task, c.key, e)}
                        tabIndex={c.key === 'name' && (selected || (!selectedId && task.row === 1)) ? 0 : -1}
                        aria-label={c.key === 'name' ? label : undefined}
                        ring="inner"
                        style={[{ flex: 1, height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2], gap: space[1] }, web({ userSelect: 'none' })]}
                      >
                        {({ hovered, focusVisible }) => (
                          <>
                            {c.key === 'name' ? null : <Text style={HIDDEN}>{`${interpolate(t.m.plan.cellOf, { column: columnLabels(t.m)[c.key] })} `}</Text>}
                            <Cell
                              column={c.key}
                              task={task}
                              accent={accent}
                              diamond={diamond}
                              people={people}
                              expandable={hasChildren.has(task.id)}
                              collapsed={collapsed.has(task.id)}
                              onToggle={() => onToggle(task.id)}
                              onOpen={() => onOpen(task.id)}
                              selected={selected}
                              today={snapshot.today}
                              hint={hovered || focusVisible}
                              detail={detail}
                            />
                          </>
                        )}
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

/**
 * A row's place in work in sprints, in words (docs/delivery-and-agile.md section 17.1): an item's kind,
 * its sprint and the team's estimate; a phase that runs in sprints, the block of its planned sprints.
 * Null on every other row, and on every row of a project that runs no sprint.
 */
export function sprintDetail(t: ReturnType<typeof useTheme>, snapshot: PlanSnapshot, task: PlanTask): string | null {
  if (!snapshot.agile) return null;
  // A release shows as a mark on the milestone it delivers (section 17.1).
  const release = task.milestone ? snapshot.agile.releases.find((r) => r.milestoneId === task.id) : undefined;
  if (release) return `${releaseLabel(t.locale, release)} · ${doneOfText(t.locale, release.unit, release.done, release.scope)}`;
  if (task.inSprints) return pluralise(t.locale, t.m.agilePlan.schedule.block, task.plannedSprints ?? 0);
  if (!task.sprintDated && task.kind === 'task') return null;
  const sprint = snapshot.agile.sprints.find((x) => x.id === task.sprintId);
  const parts = [
    t.m.agile.kinds[task.kind],
    sprint ? sprintLabel(t.locale, sprint) : null,
    task.estimate !== null && task.kind !== 'epic' ? pluralise(t.locale, t.m.agile.phrases.points, task.estimate) : null,
    task.notInSprint ? pluralise(t.locale, t.m.agilePlan.schedule.epicLeft, task.notInSprint) : null,
  ].filter((x): x is string => !!x);
  return parts.join(' · ');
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
  diamond,
  people,
  expandable,
  collapsed,
  onToggle,
  onOpen,
  selected,
  today,
  hint,
  detail,
}: {
  column: ColumnKey;
  task: PlanTask;
  accent: string | null;
  diamond: string;
  people: Map<string, PlanSnapshot['people'][number]>;
  expandable: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onOpen: () => void;
  selected: boolean;
  today: string;
  /** On a project with sprints, the row's kind, sprint and estimate in words ("Story · Sprint 4 · 5 points"), on a line under the name, so the name keeps the cell's width. */
  detail: string | null;
  /** The pointer rests on the cell or the keyboard is on it. */
  hint: boolean;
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
              // As tall as the row on a touch screen, so a finger finds it.
              style={{ width: t.touch ? 32 : 18, height: t.touch ? ROW_HEIGHT : 18, alignItems: 'center', justifyContent: 'center', borderRadius: 4 }}
            >
              {({ hovered }) => (
                <>
                  <Icon icon={collapsed ? CaretRightIcon : CaretDownIcon} size={12} color={t.c.inkMuted} directional={collapsed} />
                  <Tooltip label={interpolate(collapsed ? t.m.plan.expand : t.m.plan.collapse, { name: task.name })} show={hovered} />
                </>
              )}
            </Press>
          ) : (
            <View style={{ width: t.touch ? 32 : 18 }} />
          )}
          {task.milestone ? <Icon icon={DiamondIcon} size={12} weight="fill" color={diamond} /> : null}
          {detail ? (
            // Two lines share the row's height, an Arabic line as tight as a Latin one; a pixel lower leaves room for the caption's descenders.
            <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', paddingBottom: 1 }}>
              <TaskName name={task.name} summary={task.summary} hint={hint} tight />
              <Text variant="caption" tone="muted" numberOfLines={1} style={[{ lineHeight: 16 }, UNCLIPPED]}>
                {detail}
              </Text>
            </View>
          ) : (
            <TaskName name={task.name} summary={task.summary} hint={hint} />
          )}
          {task.commentCount > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Icon icon={ChatCircleIcon} size={12} color={t.c.inkMuted} />
              <Text variant="caption" tone="muted" tabular>
                {task.commentCount}
              </Text>
            </View>
          ) : null}
          {t.touch ? null : <OpenButton name={task.name} selected={selected} onOpen={onOpen} />}
        </View>
      );
    case 'duration':
      return (
        <Text variant="footnote" tone={task.summary ? 'muted' : undefined} tabular numberOfLines={1}>
          {/* A milestone marks a moment, so it says so instead of "0d" (UX-70). */}
          {task.milestone ? t.m.plan.milestone : pluralise(t.locale, t.m.plan.daysShort, task.duration)}
        </Text>
      );
    case 'start':
      return (
        <Text variant="footnote" tabular numberOfLines={1}>
          {dayCompact(t.locale, task.start, today)}
        </Text>
      );
    case 'finish':
      return (
        <Text variant="footnote" tabular numberOfLines={1} tone={task.deadlineMissed ? 'danger' : undefined}>
          {dayCompact(t.locale, task.finish, today)}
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

/** The task's name on one line; when the column cuts it short, the whole name shows on hover and on keyboard focus (UX-33). */
/** A line cut to one keeps the glyphs that reach past its tightened height: the padding widens what it shows, the margin keeps its place. */
const UNCLIPPED = { paddingVertical: 2, marginVertical: -2 } as const;

/** The task's name on one line; `tight` when it shares the row with a caption under it. */
function TaskName({ name, summary, hint, tight = false }: { name: string; summary: boolean; hint: boolean; tight?: boolean }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    if (!hint) return;
    // Only a web page can say whether the line was cut; elsewhere there is no hover to show it on.
    const line = (box.current as unknown as HTMLElement | null)?.firstElementChild;
    setCut(!!line && line.scrollWidth > line.clientWidth + 1);
  }, [hint, name]);
  return (
    <View ref={box} style={tight ? { minWidth: 0 } : { flex: 1, minWidth: 0 }}>
      <Text variant="footnote" weight={summary ? '600' : '400'} numberOfLines={1} autoDirection style={tight ? [{ lineHeight: 18 }, UNCLIPPED] : undefined}>
        {name}
      </Text>
      <Tooltip label={name} show={hint && cut} />
    </View>
  );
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
