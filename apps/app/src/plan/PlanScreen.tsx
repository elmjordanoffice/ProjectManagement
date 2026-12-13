/**
 * The project plan: the first page a project manager sees. The task list and the timeline side by
 * side, one row per task, kept current as others change it. On a phone, an outline of the plan
 * with each task's dates and progress; tapping a task opens it.
 *
 * A manager can choose several rows (Shift or Ctrl/Cmd and click, Shift and the arrow keys) and
 * change them at once from the selection bar, and paste rows copied from a spreadsheet as new tasks.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { local } from '../lib/local';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  PageSkeleton,
  Press,
  Text,
  isWeb,
  useToast,
  web,
} from '../ui';
import { ChartBarHorizontalIcon, WarningCircleIcon } from '../ui/icons';
import { usePlanActions } from './actions';
import { CalendarSheet } from './CalendarSheet';
import { MoveUnfinishedSheet } from './MoveUnfinished';
import { ContractMilestonesOffer } from './ContractMilestones';
import { PlanExportSheet, PlanImportSheet } from './Transfer';
import { useCalendar, usePlan, usePlanLive, useSeesPlan, visibleRows, type PlanSnapshot, type PlanTask } from './data';
import { usePlanFilter } from './usePlanFilter';
import { GRID_MAX, GRID_MIN, defaultGridWidth } from './columns';
import { GridHeader, GridRows, type PickHow } from './Grid';
import { Outline, ViewSwitch } from './Outline';
import { usePlanView, type PlanViewChoice } from './planView';
import { ROW_HEIGHT, makeScale, type Zoom } from './scale';
import { useTaskSheet } from './TaskSheet';
import { LTR, TimelineBody, TimelineHeader } from './Timeline';
import { Toolbar, outlineKeys } from './Toolbar';
import { TrackCard } from '../overview/TodayVisuals';
import { PlanFacts } from './PlanFacts';
import { PlanHidden } from './PlanHidden';
import { PasteSheet } from './PasteSheet';
import { SelectionBar } from './SelectionBar';
import { laneSprints, NotInSprintLine, SprintLaneBody, SprintLaneHead } from './SprintLane';
import { rangeOf, toggled, topMost } from './selection';

function issueText(m: ReturnType<typeof useTheme>['m'], snapshot: PlanSnapshot, issue: PlanSnapshot['issues'][number]): string {
  const name = (id: string | undefined) => snapshot.tasks.find((x) => x.id === id)?.name ?? '';
  const linkTask = (linkId: string) => snapshot.links.find((l) => l.id === linkId)?.successorId;
  switch (issue.code) {
    case 'link_conflict':
      return interpolate(m.plan.issues.link_conflict, { name: name(issue.taskId) });
    case 'summary_link':
      return interpolate(m.plan.issues.summary_link, { name: name(linkTask(issue.linkId)) });
    case 'summary_constraint':
      return interpolate(m.plan.issues.summary_constraint, { name: name(issue.taskId) });
    default:
      return m.plan.issues[issue.code];
  }
}

export default function PlanScreen() {
  const sees = useSeesPlan();
  const plan = usePlan();
  const { viewers } = usePlanLive();
  const snapshot = plan.data;

  if (!sees) return <PlanHidden />;
  if (plan.isPending) return <PageSkeleton rows={6} />;
  if (!snapshot) return <ErrorState onRetry={() => void plan.refetch()} detail={plan.error?.message} />;
  return <PlanView snapshot={snapshot} viewers={viewers} />;
}

/** The outline or the task list and timeline, as the screen and the reader's choice have it (UX-53). */
function PlanView({ snapshot, viewers }: { snapshot: PlanSnapshot; viewers: { userId: string; name: string }[] }) {
  const choice = usePlanView();
  const switcher = choice.canSwitch ? choice : null;
  if (choice.view === 'outline') return <Outline snapshot={snapshot} viewers={viewers} switcher={switcher} />;
  return <PlanDesk snapshot={snapshot} viewers={viewers} switcher={switcher} />;
}

function Issues({ snapshot, onSelect }: { snapshot: PlanSnapshot; onSelect: (taskId: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (snapshot.issues.length === 0) return null;
  return (
    <View style={{ gap: space[1] }}>
      <Press
        role="button"
        aria-expanded={open}
        onPress={() => setOpen((v) => !v)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], alignSelf: 'flex-start', paddingVertical: space[1] }}
      >
        <Icon icon={WarningCircleIcon} size={16} color={t.c.amberEdge} />
        <Text variant="footnote" weight="600">
          {pluralise(t.locale, t.m.plan.issuesTitle, snapshot.issues.length)}
        </Text>
      </Press>
      {open
        ? snapshot.issues.map((issue, i) => {
            const taskId = 'taskId' in issue ? issue.taskId : 'linkId' in issue ? snapshot.links.find((l) => l.id === issue.linkId)?.successorId : undefined;
            return (
              <Press key={i} onPress={() => taskId && onSelect(taskId)} style={{ paddingStart: space[6], paddingVertical: 2 }}>
                <Text variant="footnote" tone="muted">
                  {issueText(t.m, snapshot, issue)}
                </Text>
              </Press>
            );
          })
        : null}
    </View>
  );
}

const ZOOMS: Zoom[] = ['weeks', 'months', 'quarters'];
const NONE: ReadonlySet<string> = new Set();
/** Room under the last row for the selection bar that floats over the plan's foot. */
const BAR_ROOM = 56;
/** The toolbar fits on one row with every label from this width, and with icons alone from the next. */
const TOOLBAR_LABELS = 1100;
const TOOLBAR_ICONS = 820;

/** Text pasted from a spreadsheet: tab-separated cells, or a single line, as plain text. */
function pastedText(e: ClipboardEvent): string {
  return e.clipboardData?.getData('text/plain') ?? '';
}

function PlanDesk({ snapshot, viewers, switcher }: { snapshot: PlanSnapshot; viewers: { userId: string; name: string }[]; switcher: PlanViewChoice | null }) {
  const t = useTheme();
  const actions = usePlanActions();
  const sheet = useTaskSheet();
  const toast = useToast();
  const calendar = useCalendar(snapshot)!;
  const [zoom, setZoom] = useState<Zoom>(() => (ZOOMS.includes(local.get('planZoom') as Zoom) ? (local.get('planZoom') as Zoom) : 'months'));
  const [gridWidth, setGridWidth] = useState(() => {
    const stored = Number(local.get('planGrid'));
    return stored >= GRID_MIN && stored <= GRID_MAX ? stored : defaultGridWidth(t.layout, t.width);
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Several rows chosen together; the row clicked first is where a Shift range starts.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);
  const [deletingMany, setDeletingMany] = useState(false);
  const [paste, setPaste] = useState<{ text: string; afterTaskId: string | null } | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [filter, setFilter] = usePlanFilter();
  const [showCritical, setShowCritical] = useState(false);
  // The width the plan has beside the sidebar, for how much of the toolbar shows.
  const [room, setRoom] = useState(0);
  const [showBaseline, setShowBaseline] = useState(false);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PlanTask | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [viewport, setViewport] = useState(0);
  const timeline = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowsArea = useRef<ComponentRef<typeof View>>(null);
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const scrolledFor = useRef<string | null>(null);

  const rows = useMemo(() => visibleRows(snapshot.tasks, collapsed, filter, snapshot.myPersonId), [snapshot.tasks, collapsed, filter, snapshot.myPersonId]);
  const selected = snapshot.tasks.find((x) => x.id === selectedId) ?? null;
  // Only rows still shown count as chosen: a row folded away, filtered out or deleted elsewhere drops out.
  const chosen = useMemo(() => {
    const shown = new Set(rows.map((r) => r.id));
    const live = new Set([...picked].filter((id) => shown.has(id)));
    return live.size > 1 ? live : NONE;
  }, [picked, rows]);
  // What the toolbar and the outline keys act on: the chosen rows, or the selected one.
  const acting = useMemo(() => (chosen.size > 1 ? chosen : selectedId ? new Set([selectedId]) : NONE), [chosen, selectedId]);
  const tops = topMost(snapshot.tasks, acting);
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const scale = useMemo(() => {
    const dates = [snapshot.projectStart, snapshot.today, snapshot.projectFinish];
    if (snapshot.contractFinish) dates.push(snapshot.contractFinish);
    for (const x of snapshot.tasks) {
      if (x.deadline) dates.push(x.deadline);
      if (x.baseline) dates.push(x.baseline.start, x.baseline.finish);
    }
    for (const s of laneSprints(snapshot)) dates.push(s.startsOn, s.endsOn);
    dates.sort();
    return makeScale({ zoom, from: dates[0]!, to: dates[dates.length - 1]!, rtl: t.isRTL, weekStart });
  }, [snapshot, zoom, t.isRTL, weekStart]);

  const scrollToDay = useCallback(
    (iso: string, animated = true) => {
      if (!viewport) return;
      const x = scale.span(iso, iso).x;
      // Today sits a quarter of the way in from where time starts.
      const target = t.isRTL ? x - viewport * 0.75 : x - viewport * 0.25;
      timeline.current?.scrollTo({ x: Math.max(0, Math.min(target, scale.width - viewport)), animated });
    },
    [scale, viewport, t.isRTL],
  );

  // Open on today, and again when the zoom changes.
  useEffect(() => {
    const key = `${zoom}:${viewport > 0}`;
    if (!viewport || scrolledFor.current === key) return;
    scrolledFor.current = key;
    scrollToDay(snapshot.today, false);
  }, [zoom, viewport, scrollToDay, snapshot.today]);

  // "Go to today in the plan" from the command palette arrives as ?at=today, also while the plan is already open.
  const params = useLocalSearchParams<{ at?: string }>();
  const router = useRouter();
  useEffect(() => {
    if (params.at !== 'today' || !viewport) return;
    scrollToDay(snapshot.today);
    router.setParams({ at: undefined });
  }, [params.at, viewport, scrollToDay, snapshot.today, router]);

  const scrollToRow = useCallback(
    (id: string) => {
      const index = rows.findIndex((r) => r.id === id);
      if (index >= 0) body.current?.scrollTo({ y: Math.max(0, index * ROW_HEIGHT - ROW_HEIGHT * 3), animated: true });
    },
    [rows],
  );

  const selectRow = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      setPicked(new Set());
      anchor.current = id;
      if (id) scrollToRow(id);
    },
    [scrollToRow],
  );

  // Choosing several rows is for those who change the plan: nothing on the selection bar is open to anyone else.
  const choose = useCallback(
    (id: string, how: PickHow) => {
      if (how === 'only' || !snapshot.canEdit) {
        setSelectedId(id);
        setPicked(new Set());
        anchor.current = id;
        return;
      }
      if (how === 'range') {
        setPicked(new Set(rangeOf(rows.map((r) => r.id), anchor.current ?? selectedId, id)));
        setSelectedId(id);
        return;
      }
      const next = toggled(chosen.size > 1 ? chosen : selectedId ? new Set([selectedId]) : NONE, id);
      setPicked(next);
      setSelectedId(next.has(id) ? id : ([...next].pop() ?? null));
      anchor.current = id;
    },
    [snapshot.canEdit, rows, selectedId, chosen],
  );

  const clearChosen = useCallback(() => setPicked(new Set()), []);

  const addTask = useCallback(
    async (milestone: boolean) => {
      const id = await actions.addTask({ name: milestone ? t.m.plan.newMilestone : t.m.plan.newTask, afterTaskId: selectedId, milestone });
      if (id) {
        setSelectedId(id);
        sheet.open(id);
      }
    },
    [actions, selectedId, sheet, t],
  );

  const linkTo = useCallback(
    async (targetId: string) => {
      const from = linkFrom;
      setLinkFrom(null);
      if (!from || from === targetId) return;
      const target = snapshot.tasks.find((x) => x.id === targetId);
      if (target?.summary) {
        toast.error(t.m.plan.errors.summaryLink);
        return;
      }
      await actions.addLink({ predecessorId: from, successorId: targetId });
    },
    [linkFrom, snapshot.tasks, actions, toast, t],
  );

  // The keyboard works the plan as it does in MS Project, while focus is not in a text field. The
  // keys that act on the selected row (arrows, Enter, Delete) do so only while focus is on the task
  // list or the timeline, or nowhere in particular: on a toolbar button or a link they keep their
  // usual meaning, so Enter presses the button rather than opening the task.
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const area = rowsArea.current as unknown as HTMLElement | null;
    const onRows = !target || target === document.body || target === document.documentElement || !!area?.contains(target);
    if (sheet.openId || calendarOpen || moveOpen || exportOpen || importOpen || confirmDelete || deletingMany || paste || document.querySelector('[aria-modal="true"]')) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    const index = rows.findIndex((r) => r.id === selectedId);
    if (e.key === 'Escape') {
      if (linkFrom) setLinkFrom(null);
      else if (chosen.size > 1) clearChosen();
      else setSelectedId(null);
      return;
    }
    // Redo is Ctrl+Shift+Z (Cmd+Shift+Z on a Mac) or Ctrl+Y, as in Office.
    if (snapshot.canEdit && ((mod && e.shiftKey && key === 'z') || (e.ctrlKey && !e.shiftKey && key === 'y'))) {
      e.preventDefault();
      void actions.redo();
      return;
    }
    if (mod && !e.shiftKey && key === 'z' && snapshot.canEdit) {
      e.preventDefault();
      void actions.undo();
      return;
    }
    if (e.altKey && e.shiftKey && tops.length > 0 && snapshot.canEdit) {
      const outline = outlineKeys(t.isRTL);
      if (e.key === outline.indent) void actions.indent(tops);
      else if (e.key === outline.outdent) void actions.outdent(tops);
      else if (e.key === 'ArrowUp') void actions.move(tops, 'up');
      else if (e.key === 'ArrowDown') void actions.move(tops, 'down');
      else return;
      e.preventDefault();
      return;
    }
    if (mod && !e.shiftKey && !e.altKey && key === 'a' && onRows && snapshot.canEdit && rows.length > 1) {
      e.preventDefault();
      setPicked(new Set(rows.map((r) => r.id)));
      if (!selectedId) setSelectedId(rows[0]!.id);
      return;
    }
    if (e.altKey || mod) return;
    if (e.key === 'Insert' && snapshot.canEdit) {
      e.preventDefault();
      void addTask(false);
      return;
    }
    if (!onRows) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = rows[Math.max(0, Math.min(rows.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)))] ?? rows[0];
      if (!next) return;
      if (e.shiftKey && snapshot.canEdit) {
        // Shift and an arrow grows or shrinks the chosen rows from where the selection started.
        setPicked(new Set(rangeOf(rows.map((r) => r.id), anchor.current ?? selectedId ?? next.id, next.id)));
        setSelectedId(next.id);
        scrollToRow(next.id);
      } else selectRow(next.id);
    } else if (e.key === 'Enter' && selected) {
      e.preventDefault();
      e.stopPropagation();
      sheet.open(selected.id);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && snapshot.canEdit) {
      if (chosen.size > 1) {
        e.preventDefault();
        setDeletingMany(true);
      } else if (selected) {
        e.preventDefault();
        setConfirmDelete(selected);
      }
    }
  };
  useEffect(() => {
    if (!isWeb) return;
    const handler = (e: KeyboardEvent) => keys.current(e);
    // Capture phase: Enter on a focused row opens the task rather than pressing the row.
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, []);

  // Rows copied from Excel or another spreadsheet, pasted while the task list has focus, become new
  // tasks after the selected row, once the manager has seen what they would add.
  const pasted = useRef<(e: ClipboardEvent) => void>(() => undefined);
  pasted.current = (e: ClipboardEvent) => {
    if (!snapshot.canEdit) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const area = rowsArea.current as unknown as HTMLElement | null;
    const onRows = !target || target === document.body || target === document.documentElement || !!area?.contains(target);
    if (!onRows || sheet.openId || paste || document.querySelector('[aria-modal="true"]')) return;
    const text = pastedText(e);
    if (!text.trim()) return;
    e.preventDefault();
    setPaste({ text, afterTaskId: selectedId });
  };
  useEffect(() => {
    if (!isWeb) return;
    const handler = (e: ClipboardEvent) => pasted.current(e);
    document.addEventListener('paste', handler);
    return () => document.removeEventListener('paste', handler);
  }, []);

  // Dragging the line between the list and the timeline changes how much each gets.
  const gridWidthRef = useRef(gridWidth);
  gridWidthRef.current = gridWidth;
  const rtlRef = useRef(t.isRTL);
  rtlRef.current = t.isRTL;
  const startWidth = useRef(gridWidth);
  const splitter = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          startWidth.current = gridWidthRef.current;
        },
        onPanResponderMove: (_, g) => {
          const next = Math.round(Math.max(GRID_MIN, Math.min(GRID_MAX, startWidth.current + (rtlRef.current ? -g.dx : g.dx))));
          setGridWidth(next);
        },
        onPanResponderRelease: () => local.set('planGrid', String(gridWidthRef.current)),
      }),
    [],
  );

  // The toolbar's labels go first, then Critical path, Baseline and Show move under More, by the room
  // the page actually has, so it stays on one row (UX-47). Before the page is measured, the window decides.
  const compact = t.layout === 'tablet' || (room > 0 ? room < TOOLBAR_LABELS : t.width < 1280);
  const tight = !t.touch && room > 0 && room < TOOLBAR_ICONS;
  const linkSource = snapshot.tasks.find((x) => x.id === linkFrom);

  return (
    <View style={{ flex: 1, gap: space[3], minHeight: 0 }} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <PlanFacts
        snapshot={snapshot}
        viewers={viewers}
        filter={filter}
        onFilter={setFilter}
        actions={switcher ? <ViewSwitch choice={switcher} /> : undefined}
      />
      {/* The Schedule's sentence as its timeline's title, the timeline and its note, above the grid (section 6.9). */}
      {snapshot.tasks.length > 0 ? <TrackCard schedule /> : null}
      {snapshot.canEdit ? <ContractMilestonesOffer /> : null}
      <Toolbar
        snapshot={snapshot}
        selectedId={selectedId}
        picked={acting}
        zoom={zoom}
        onZoom={(z) => {
          setZoom(z);
          local.set('planZoom', z);
        }}
        showCritical={showCritical}
        onCritical={() => setShowCritical((v) => !v)}
        showBaseline={showBaseline}
        onBaseline={() => setShowBaseline((v) => !v)}
        filter={filter}
        onFilter={setFilter}
        linking={!!linkFrom}
        onAddTask={() => void addTask(false)}
        onAddMilestone={() => void addTask(true)}
        onIndent={() => void actions.indent(tops)}
        onOutdent={() => void actions.outdent(tops)}
        onMove={(direction) => void actions.move(tops, direction)}
        onLink={() => setLinkFrom((v) => (v ? null : selectedId))}
        onUndo={() => void actions.undo()}
        onRedo={() => void actions.redo()}
        onToday={() => scrollToDay(snapshot.today)}
        onSaveBaseline={() => void actions.saveBaseline().then((ok) => ok && setShowBaseline(true))}
        onCalendar={() => setCalendarOpen(true)}
        onMoveUnfinished={() => setMoveOpen(true)}
        onExport={() => setExportOpen(true)}
        onImport={() => setImportOpen(true)}
        compact={compact}
        tight={tight}
      />
      {linkSource ? (
        <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
          <Text variant="footnote" weight="600" style={{ color: t.c.link }}>
            {interpolate(t.m.plan.linkHint, { name: linkSource.name })}
          </Text>
          <Button label={t.m.plan.linkStop} size="small" variant="secondary" onPress={() => setLinkFrom(null)} />
        </View>
      ) : null}
      <Issues snapshot={snapshot} onSelect={selectRow} />
      <NotInSprintLine snapshot={snapshot} />

      {snapshot.tasks.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            icon={ChartBarHorizontalIcon}
            title={t.m.plan.emptyTitle}
            body={snapshot.canEdit ? t.m.plan.emptyBody : t.m.plan.emptyReadOnlyBody}
            action={snapshot.canEdit ? { label: t.m.plan.emptyAction, onPress: () => void addTask(false) } : undefined}
          />
        </View>
      ) : (
        <View
          ref={rowsArea}
          style={{
            flex: 1,
            minHeight: 0,
            borderRadius: radius.l,
            borderCurve: 'continuous',
            borderWidth: 1,
            borderColor: t.c.cardEdge,
            backgroundColor: t.c.card,
            overflow: 'hidden',
          }}
        >
          <ScrollView ref={body} stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: chosen.size > 1 ? space[6] + BAR_ROOM : space[6] }}>
            <View style={{ backgroundColor: t.c.card, borderBottomWidth: 1, borderColor: t.c.line }}>
              <View style={{ flexDirection: 'row' }}>
                <View style={{ width: gridWidth, borderEndWidth: 1, borderColor: t.c.line }}>
                  <GridHeader width={gridWidth} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <TimelineHeader scale={scale} today={snapshot.today} weekStart={weekStart} scrollX={scrollX} />
                </View>
              </View>
              {/* On a project with sprints, the lane of sprints sits above the phases (section 17.1). */}
              {laneSprints(snapshot).length > 0 || snapshot.agile?.approach === 'agile' ? (
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ width: gridWidth, borderEndWidth: 1, borderColor: t.c.line }}>
                    <SprintLaneHead snapshot={snapshot} width={gridWidth} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SprintLaneBody snapshot={snapshot} scale={scale} scrollX={scrollX} />
                  </View>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ width: gridWidth, borderEndWidth: 1, borderColor: t.c.line }}>
                <GridRows
                  snapshot={snapshot}
                  calendar={calendar}
                  rows={rows}
                  width={gridWidth}
                  selectedId={selectedId}
                  picked={chosen}
                  collapsed={collapsed}
                  linkFrom={linkFrom}
                  showCritical={showCritical}
                  onSelect={choose}
                  onOpen={sheet.open}
                  onToggle={(id) =>
                    setCollapsed((set) => {
                      const next = new Set(set);
                      if (next.has(id)) next.delete(id);
                      else next.add(id);
                      return next;
                    })
                  }
                  onLinkTo={(id) => void linkTo(id)}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }} onLayout={(e) => setViewport(e.nativeEvent.layout.width)}>
                <ScrollView
                  ref={timeline}
                  horizontal
                  {...LTR}
                  style={{ direction: 'ltr' }}
                  showsHorizontalScrollIndicator
                  scrollEventThrottle={16}
                  onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
                  // Focusable, so the timeline scrolls with the left and right arrow keys too.
                  role="region"
                  tabIndex={0}
                  aria-label={t.m.plan.timeline}
                >
                  <TimelineBody
                    snapshot={snapshot}
                    calendar={calendar}
                    rows={rows}
                    scale={scale}
                    showCritical={showCritical}
                    showBaseline={showBaseline}
                    selectedId={selectedId}
                    picked={chosen}
                    linkFrom={linkFrom}
                    onSelect={(id) => choose(id, 'only')}
                    onOpen={sheet.open}
                    onLinkTo={(id) => void linkTo(id)}
                  />
                </ScrollView>
              </View>
            </View>
          </ScrollView>
          <View
            {...splitter.panHandlers}
            aria-hidden
            style={[
              { position: 'absolute', top: 0, bottom: 0, start: gridWidth - 4, width: 8, zIndex: 2 },
              web({ cursor: 'col-resize', touchAction: 'none' }),
            ]}
          />
        </View>
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        title={confirmDelete ? interpolate(t.m.plan.deleteTitle, { name: confirmDelete.name }) : ''}
        body={
          confirmDelete
            ? (() => {
                const under = snapshot.tasks.filter((x) => x.wbs.startsWith(`${confirmDelete.wbs}.`)).length;
                return under > 0 ? pluralise(t.locale, t.m.plan.deleteBodyChildren, under) : t.m.plan.deleteBody;
              })()
            : undefined
        }
        confirmLabel={t.m.plan.delete}
        destructive
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const task = confirmDelete;
          setConfirmDelete(null);
          if (task) {
            setSelectedId(null);
            void actions.deleteTasks([task]);
          }
        }}
      />
      {/* Floats over the foot of the plan, outside the task list, so the rows do not jump when it appears and its buttons keep their own keys. */}
      {snapshot.canEdit && chosen.size > 1 ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: space[3], alignItems: 'center', paddingHorizontal: space[3] }}>
          <SelectionBar snapshot={snapshot} selected={chosen} onClear={clearChosen} deleting={deletingMany} onDeleting={setDeletingMany} />
        </View>
      ) : null}
      {paste ? <PasteSheet snapshot={snapshot} text={paste.text} afterTaskId={paste.afterTaskId} onClose={() => setPaste(null)} /> : null}
      {snapshot.canEdit ? <CalendarSheet snapshot={snapshot} open={calendarOpen} onClose={() => setCalendarOpen(false)} /> : null}
      {snapshot.canEdit ? <MoveUnfinishedSheet open={moveOpen} onClose={() => setMoveOpen(false)} /> : null}
      {exportOpen ? (
        <PlanExportSheet open onClose={() => setExportOpen(false)} snapshot={snapshot} zoom={zoom} critical={showCritical} baseline={showBaseline} />
      ) : null}
      {snapshot.canEdit ? <PlanImportSheet open={importOpen} onClose={() => setImportOpen(false)} /> : null}
    </View>
  );
}

