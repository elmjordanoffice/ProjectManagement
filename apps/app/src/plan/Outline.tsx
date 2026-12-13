/**
 * The plan as an outline: on a phone, and on a tablet held upright unless the timeline is chosen.
 * Each task with its dates, how far along it is, who does it, and a thin line showing where it sits
 * in the project. Tap a task to open it.
 *
 * It opens on today's work: the first unfinished task that should have started by now, with phases
 * whose every task is done folded to one line (UX-09). Today, at the top of the window from any row,
 * or in the command palette, comes back to it; Add task beside it opens a short sheet for a task's
 * name, phase, person and date.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useShell } from '../shell/ShellContext';
import { useTheme } from '../theme/ThemeProvider';
import { AvatarStack, Button, EmptyState, Icon, Material, Press, Segmented, Text, Tooltip, useBarActions, web } from '../ui';
import {
  CalendarCheckIcon,
  CaretDownIcon,
  CaretRightIcon,
  ChartBarHorizontalIcon,
  ClockClockwiseIcon,
  DiamondIcon,
  DownloadSimpleIcon,
  PlusIcon,
  UploadSimpleIcon,
} from '../ui/icons';
import { behindOwnWork } from '../tasks/groups';
import { usePlanActions } from './actions';
import { barTone, milestoneTone } from './barTone';
import { shortName, visibleRows, type PlanSnapshot, type PlanTask, type Viewer } from './data';
import { day } from './format';
import { dayNumber } from './scale';
import { PROGRESS_TONE, useTaskSheet } from './TaskSheet';
import { MoveUnfinishedSheet } from './MoveUnfinished';
import { PlanExportSheet, PlanImportSheet } from './Transfer';
import { TrackCard } from '../overview/TodayVisuals';
import { PlanFacts } from './PlanFacts';
import { QuickAddSheet } from './QuickAdd';
import { donePhases, todayRow, workUnder } from './outline';
import { HIDDEN, sprintDetail } from './Grid';
import { AddSprintsButton, laneSprints, NotInSprintLine, SprintRow, sprintRowsAt } from './SprintLane';
import { outlineWord, todayState, todayWash } from './todayState';
import type { PlanViewChoice } from './planView';
import { usePlanFilter } from './usePlanFilter';

/**
 * Room left above the row the outline scrolls to: the buttons floating at the top of the window, and
 * some of the row before it, so it shows that there is more.
 */
const LEAD = 128;

export function Outline({ snapshot, viewers, switcher }: { snapshot: PlanSnapshot; viewers: Viewer[]; switcher?: PlanViewChoice | null }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const actions = usePlanActions();
  const shell = useShell();
  const router = useRouter();
  const params = useLocalSearchParams<{ at?: string; add?: string }>();
  const [filter, setFilter] = usePlanFilter();
  // Phases already finished start folded; what is folded after that is the reader's choice.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => donePhases(snapshot.tasks));
  const [moveOpen, setMoveOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => visibleRows(snapshot.tasks, collapsed, filter, snapshot.myPersonId), [snapshot.tasks, collapsed, filter, snapshot.myPersonId]);
  const people = new Map(snapshot.people.map((p) => [p.id, p]));
  const hasChildren = new Set(snapshot.tasks.filter((x) => x.parentId).map((x) => x.parentId!));
  const first = dayNumber(snapshot.projectStart);
  const span = Math.max(1, dayNumber(snapshot.projectFinish) - first + 1);
  const todayAt = Math.min(1, Math.max(0, (dayNumber(snapshot.today) - first) / span));
  const target = useMemo(() => todayRow(snapshot.tasks, snapshot.today), [snapshot.tasks, snapshot.today]);
  // On a project with sprints, the sprints are rows of their own between the phases (section 17.1).
  const sprintsAt = useMemo(() => sprintRowsAt(rows, laneSprints(snapshot)), [rows, snapshot]);

  // On a phone the page scrolls; on a tablet the plan fills the window, so the outline scrolls itself.
  const ownScroll = t.layout !== 'phone';
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const listY = useRef<number | null>(null);
  const rowY = useRef(new Map<string, number>());
  // The row to bring into view once it has been laid out: today's work when the outline opens.
  const pending = useRef<{ id: string; animated: boolean } | null>(target ? { id: target.id, animated: false } : null);

  const scrollTo = useCallback(
    (id: string, animated = true) => {
      const y = rowY.current.get(id);
      if (y === undefined || listY.current === null) {
        pending.current = { id, animated };
        return;
      }
      pending.current = null;
      const at = Math.max(0, listY.current + y - LEAD);
      if (ownScroll) scroller.current?.scrollTo({ y: at, animated });
      else shell.scrollPage(at, animated);
    },
    [ownScroll, shell],
  );
  const settle = () => {
    if (pending.current) scrollTo(pending.current.id, pending.current.animated);
  };

  // A task to bring into view may sit in a folded phase: unfold the summaries above it.
  const unfoldAbove = useCallback(
    (task: PlanTask) =>
      setCollapsed((set) => {
        const next = new Set(set);
        for (const x of snapshot.tasks) if (task.wbs.startsWith(`${x.wbs}.`)) next.delete(x.id);
        return next.size === set.size ? set : next;
      }),
    [snapshot.tasks],
  );

  const goToday = useCallback(() => {
    if (!target) return;
    unfoldAbove(target);
    scrollTo(target.id);
  }, [target, unfoldAbove, scrollTo]);

  // A task just added shows once the plan has it: unfold its phase then, and it is scrolled to when laid out.
  useEffect(() => {
    const id = pending.current?.id;
    const task = id ? snapshot.tasks.find((x) => x.id === id) : undefined;
    if (task) unfoldAbove(task);
  }, [snapshot.tasks, unfoldAbove]);

  // "Go to today in the plan" and "Add a task" from the command palette arrive as ?at=today and ?add=task.
  useEffect(() => {
    if (params.at !== 'today') return;
    goToday();
    router.setParams({ at: undefined });
  }, [params.at, goToday, router]);
  useEffect(() => {
    if (params.add !== 'task') return;
    if (snapshot.canEdit) setAdding(true);
    router.setParams({ add: undefined });
  }, [params.add, snapshot.canEdit, router]);

  const addFirst = async () => {
    const id = await actions.addTask({ name: t.m.plan.newTask });
    if (id) sheet.open(id);
  };

  const canAdd = snapshot.canEdit && snapshot.tasks.length > 0;
  // On a phone, Today and Add task are buttons in the navigation bar, as iOS places a screen's actions.
  const barActions = [
    ...(target ? [{ key: 'today', label: t.m.handheld.todayLabel, icon: CalendarCheckIcon, onPress: goToday }] : []),
    ...(canAdd ? [{ key: 'add', label: t.m.plan.addTask, icon: PlusIcon, onPress: () => setAdding(true) }] : []),
  ];
  const inBar = useBarActions(barActions.length ? barActions : null);
  // Off a phone the buttons float at the top of the window while the outline scrolls under them, so
  // Today and Add task are in reach from any row (UX-09). On the web, sticky positioning holds them there.
  const floating =
    switcher || (!inBar && (target || canAdd)) ? (
      <View style={[{ alignItems: 'flex-end', zIndex: 3 }, web({ position: 'sticky', top: space[2] })]}>
        <Material level={2} borderRadius={radius.pill} variant="floating" style={{ maxWidth: '100%' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1], padding: 4 }}>
            {switcher ? <ViewSwitch choice={switcher} /> : null}
            {target && !inBar ? <Button label={t.m.handheld.today} aria-label={t.m.handheld.todayLabel} icon={CalendarCheckIcon} size="small" onPress={goToday} /> : null}
            {canAdd && !inBar ? <Button label={t.m.plan.addTask} icon={PlusIcon} size="small" variant="primary" onPress={() => setAdding(true)} /> : null}
          </View>
        </Material>
      </View>
    ) : null;

  const body = (
    <View style={{ gap: space[4] }}>
      <PlanFacts snapshot={snapshot} viewers={viewers} filter={filter} onFilter={setFilter} />
      {/* The Schedule's sentence as its timeline's title, the timeline and its note, above the tasks (section 6.9). */}
      {snapshot.tasks.length > 0 ? <TrackCard schedule /> : null}
      {floating}
      {snapshot.tasks.length === 0 ? (
        <EmptyState
          icon={ChartBarHorizontalIcon}
          title={t.m.plan.emptyTitle}
          body={snapshot.canEdit ? t.m.plan.emptyBody : t.m.plan.emptyReadOnlyBody}
          action={snapshot.canEdit ? { label: t.m.plan.emptyAction, onPress: () => void addFirst() } : undefined}
        />
      ) : null}
      {snapshot.tasks.length === 0 ? (
        snapshot.canEdit ? (
          <View style={{ alignItems: 'center' }}>
            <Button label={t.m.transfer.import} icon={UploadSimpleIcon} variant="quiet" onPress={() => setImportOpen(true)} />
          </View>
        ) : null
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
            onLayout={(e) => {
              listY.current = e.nativeEvent.layout.y;
              settle();
            }}
            style={{ borderRadius: radius.l, borderCurve: 'continuous', borderWidth: 1, borderColor: t.c.cardEdge, backgroundColor: t.c.card, overflow: 'hidden' }}
          >
            {rows.map((task, i) => (
              <Fragment key={task.id}>
              {(sprintsAt.get(`before:${task.id}`) ?? []).map((sp) => (
                <SprintRow key={sp.id} sprint={sp} level={1} />
              ))}
              <OutlineRow
                task={task}
                first={i === 0 && !sprintsAt.has(`before:${task.id}`)}
                detail={sprintDetail(t, snapshot, task)}
                assignees={task.assignees.map((a) => people.get(a.personId)?.name).filter((n): n is string => !!n)}
                expandable={hasChildren.has(task.id)}
                collapsed={collapsed.has(task.id)}
                done={task.summary ? doneCount(snapshot.tasks, task) : null}
                onLayoutY={(y) => {
                  rowY.current.set(task.id, y);
                  if (pending.current?.id === task.id) settle();
                }}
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
                today={snapshot.today}
              />
              {collapsed.has(task.id) ? null : (sprintsAt.get(`after:${task.id}`) ?? []).map((sp) => <SprintRow key={sp.id} sprint={sp} level={2} />)}
              </Fragment>
            ))}
            {(sprintsAt.get('end') ?? []).map((sp) => (
              <SprintRow key={sp.id} sprint={sp} level={1} />
            ))}
          </View>
          <NotInSprintLine snapshot={snapshot} />
          <View style={{ alignItems: 'flex-start' }}>
            <AddSprintsButton snapshot={snapshot} />
          </View>
          {snapshot.canEdit ? (
            // The outline has no toolbar, so what the plan's More menu offers beside the timeline is here.
            <View style={{ alignItems: 'flex-start', gap: space[2] }}>
              <Button label={t.m.plan.moveUnfinished} icon={ClockClockwiseIcon} variant="quiet" onPress={() => setMoveOpen(true)} />
              <Button label={t.m.transfer.import} icon={UploadSimpleIcon} variant="quiet" onPress={() => setImportOpen(true)} />
              <MoveUnfinishedSheet open={moveOpen} onClose={() => setMoveOpen(false)} />
            </View>
          ) : null}
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.transfer.export} icon={DownloadSimpleIcon} variant="quiet" onPress={() => setExportOpen(true)} />
          </View>
        </>
      )}
      {exportOpen ? <PlanExportSheet open onClose={() => setExportOpen(false)} snapshot={snapshot} zoom="months" critical={false} baseline={false} /> : null}
      {snapshot.canEdit ? (
        <>
          <PlanImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
          <QuickAddSheet
            open={adding}
            onClose={() => setAdding(false)}
            snapshot={snapshot}
            onAdded={(id) => {
              const task = snapshot.tasks.find((x) => x.id === id);
              if (task) {
                unfoldAbove(task);
                scrollTo(id);
              } else pending.current = { id, animated: true };
            }}
          />
        </>
      ) : null}
    </View>
  );

  if (!ownScroll) return body;
  return (
    <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space[10] }}>
      {body}
    </ScrollView>
  );
}

/** For a summary whose every task is done, how many tasks that is; null otherwise. */
function doneCount(tasks: PlanTask[], summary: PlanTask): number | null {
  const under = workUnder(tasks, summary);
  return under.length > 0 && under.every((x) => x.status === 'done') ? under.length : null;
}

/** Outline or timeline, on a tablet (UX-53). */
export function ViewSwitch({ choice }: { choice: PlanViewChoice }) {
  const t = useTheme();
  return (
    <Segmented
      label={t.m.handheld.planView}
      value={choice.view}
      segments={[
        { value: 'outline', label: t.m.handheld.outline },
        { value: 'timeline', label: t.m.handheld.timeline },
      ]}
      onChange={choice.setView}
    />
  );
}

function OutlineRow({
  task,
  first,
  detail,
  assignees,
  expandable,
  collapsed,
  done,
  onLayoutY,
  onToggle,
  onOpen,
  bar,
  today,
}: {
  task: PlanTask;
  first: boolean;
  /** On a project with sprints, the row's kind, sprint and estimate in words. */
  detail: string | null;
  assignees: string[];
  expandable: boolean;
  collapsed: boolean;
  /** For a finished phase, its number of tasks: folded, it reads as one line ("Start-up · Done · 3 tasks"). */
  done: number | null;
  onLayoutY: (y: number) => void;
  onToggle: () => void;
  onOpen: () => void;
  bar: { start: number; end: number; today: number };
  /** The project's today, which the today line marks. */
  today: string;
}) {
  const t = useTheme();
  // What the row is doing today: a wash across it, and its words in the row (todayState).
  const now = todayState(task, today);
  const word = outlineWord(task, today);
  const wash = todayWash(now, t.c);
  // The timeline's colour roles (docs/design-system.md section 14.2): what remains in ink-muted, what is
  // done in ink, red only for late and amber only for behind, each beside its word. The outline never
  // shows the critical path, so a critical task is drawn like any other.
  const colour = task.milestone
    ? { done: t.c.ink, late: t.c.redInk, critical: t.c.ink, plain: t.c.ink }[milestoneTone(task, false)]
    : task.summary || task.status === 'done'
      ? t.c.ink
      : task.progress === 'late'
        ? t.c.redInk
        : { done: t.c.ink, behind: t.c.amberEdge, critical: t.c.inkMuted, plan: t.c.inkMuted }[barTone(task, false)];
  const dates = task.milestone ? day(t.locale, task.start) : `${day(t.locale, task.start, 'short')} – ${day(t.locale, task.finish)}`;
  // Held up by unfinished work before it: waiting, not behind (UX-13), so no amber mark either.
  const held = task.progress === 'behind' && !behindOwnWork(task);
  const tone = held ? 'grey' : PROGRESS_TONE[task.progress];
  const dot = tone === 'red' ? t.c.red : tone === 'amber' ? t.c.amber : tone === 'green' ? t.c.green : tone === 'ink' ? t.c.ink : t.c.controlLine;
  return (
    <View
      role="listitem"
      onLayout={(e) => onLayoutY(e.nativeEvent.layout.y)}
      style={{ flexDirection: 'row', alignItems: 'stretch', borderTopWidth: first ? 0 : 1, borderColor: t.c.line, backgroundColor: wash ?? undefined }}
    >
      <View style={{ width: space[2] + (task.level - 1) * 14 }} />
      {expandable ? (
        <Press
          role="button"
          onPress={onToggle}
          aria-label={interpolate(collapsed ? t.m.plan.expand : t.m.plan.collapse, { name: task.name })}
          aria-expanded={!collapsed}
          style={{ width: t.touch ? 44 : 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          {({ hovered, focusVisible }) => (
            <>
              <Icon icon={collapsed ? CaretRightIcon : CaretDownIcon} size={16} color={t.c.inkMuted} directional={collapsed} />
              <Tooltip label={interpolate(collapsed ? t.m.plan.expand : t.m.plan.collapse, { name: task.name })} show={hovered || focusVisible} />
            </>
          )}
        </Press>
      ) : (
        <View style={{ width: 12 }} />
      )}
      {done !== null && collapsed ? (
        <Press
          role="button"
          onPress={onOpen}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[2],
            paddingVertical: space[2],
            paddingEnd: space[4],
            backgroundColor: pressed ? t.c.fill : 'transparent',
          })}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.green }} />
          <Text variant="body" weight="600" numberOfLines={1} style={{ flexShrink: 1 }} autoDirection>
            {task.name}
          </Text>
          <Text variant="footnote" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
            · {t.m.plan.progress.done} · {pluralise(t.locale, t.m.handheld.tasksCount, done)}
          </Text>
        </Press>
      ) : (
        <Press
          role="button"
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
          {/* Where there is no room, the state moves to a line of its own rather than splitting the dates. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
            <Text variant="footnote" tone="muted" tabular style={{ flexShrink: 0 }}>
              {dates}
            </Text>
            {task.milestone ? null : (
              <Text variant="footnote" tone="muted" tabular style={{ flexShrink: 0 }}>
                · {pluralise(t.locale, t.m.plan.days, task.duration)}
              </Text>
            )}
            <Text variant="footnote" weight="600" tabular style={{ marginStart: 'auto' }}>
              {word.kind === 'today' ? t.m.plan.todayState[word.state] : word.kind === 'waiting' ? t.m.tasks.waiting : t.m.plan.progress[word.progress]}
            </Text>
            {detail ? (
              <Text variant="footnote" tone="muted" style={{ flexBasis: '100%' }}>
                {detail}
              </Text>
            ) : null}
            {/* Work under way today is washed across its row, and said here for screen readers when its word is its progress. */}
            {now === 'underway' && word.kind !== 'today' ? <Text style={HIDDEN}>{t.m.plan.todayState.underway}</Text> : null}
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
      )}
    </View>
  );
}
