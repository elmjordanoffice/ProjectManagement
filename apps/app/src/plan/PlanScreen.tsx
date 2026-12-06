/**
 * The project plan: the first page a project manager sees. The task list and the timeline side by
 * side, one row per task, kept current as others change it. On a phone, an outline of the plan
 * with each task's dates and progress; tapping a task opens it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, ScrollView, View } from 'react-native';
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
import { useCalendar, usePlan, usePlanLive, useSeesPlan, visibleRows, type PlanFilter, type PlanSnapshot, type PlanTask } from './data';
import { GRID_MAX, GRID_MIN, GridHeader, GridRows } from './Grid';
import { Outline } from './Outline';
import { ROW_HEIGHT, makeScale, type Zoom } from './scale';
import { useTaskSheet } from './TaskSheet';
import { LTR, TimelineBody, TimelineHeader } from './Timeline';
import { Toolbar, outlineKeys } from './Toolbar';
import { PlanFacts } from './PlanFacts';
import { PlanHidden } from './PlanHidden';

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
  const t = useTheme();
  const sees = useSeesPlan();
  const plan = usePlan();
  const { viewers } = usePlanLive();
  const snapshot = plan.data;

  if (!sees) return <PlanHidden />;
  if (plan.isPending) return <PageSkeleton rows={6} />;
  if (!snapshot) return <ErrorState onRetry={() => void plan.refetch()} detail={plan.error?.message} />;
  if (t.layout === 'phone') return <Outline snapshot={snapshot} viewers={viewers} />;
  return <PlanDesk snapshot={snapshot} viewers={viewers} />;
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

function PlanDesk({ snapshot, viewers }: { snapshot: PlanSnapshot; viewers: { userId: string; name: string }[] }) {
  const t = useTheme();
  const actions = usePlanActions();
  const sheet = useTaskSheet();
  const toast = useToast();
  const calendar = useCalendar(snapshot)!;
  const [zoom, setZoom] = useState<Zoom>(() => (ZOOMS.includes(local.get('planZoom') as Zoom) ? (local.get('planZoom') as Zoom) : 'months'));
  const [gridWidth, setGridWidth] = useState(() => {
    const stored = Number(local.get('planGrid'));
    return stored >= GRID_MIN && stored <= GRID_MAX ? stored : t.layout === 'tablet' ? 380 : 550;
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<PlanFilter>('all');
  const [showCritical, setShowCritical] = useState(false);
  const [showBaseline, setShowBaseline] = useState(false);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PlanTask | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewport, setViewport] = useState(0);
  const timeline = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowsArea = useRef<ComponentRef<typeof View>>(null);
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const scrolledFor = useRef<string | null>(null);

  const rows = useMemo(() => visibleRows(snapshot.tasks, collapsed, filter, snapshot.myPersonId), [snapshot.tasks, collapsed, filter, snapshot.myPersonId]);
  const selected = snapshot.tasks.find((x) => x.id === selectedId) ?? null;
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const scale = useMemo(() => {
    const dates = [snapshot.projectStart, snapshot.today, snapshot.projectFinish];
    if (snapshot.contractFinish) dates.push(snapshot.contractFinish);
    for (const x of snapshot.tasks) {
      if (x.deadline) dates.push(x.deadline);
      if (x.baseline) dates.push(x.baseline.start, x.baseline.finish);
    }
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

  const selectRow = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (!id) return;
      const index = rows.findIndex((r) => r.id === id);
      if (index >= 0) body.current?.scrollTo({ y: Math.max(0, index * ROW_HEIGHT - ROW_HEIGHT * 3), animated: true });
    },
    [rows],
  );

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
    if (sheet.openId || calendarOpen || confirmDelete || document.querySelector('[aria-modal="true"]')) return;
    const mod = e.metaKey || e.ctrlKey;
    const index = rows.findIndex((r) => r.id === selectedId);
    if (e.key === 'Escape') {
      if (linkFrom) setLinkFrom(null);
      else setSelectedId(null);
      return;
    }
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && snapshot.canEdit) {
      e.preventDefault();
      void actions.undo();
      return;
    }
    if (e.altKey && e.shiftKey && selected && snapshot.canEdit) {
      const outline = outlineKeys(t.isRTL);
      if (e.key === outline.indent) void actions.indent(selected);
      else if (e.key === outline.outdent) void actions.outdent(selected);
      else if (e.key === 'ArrowUp') void actions.move(selected, 'up');
      else if (e.key === 'ArrowDown') void actions.move(selected, 'down');
      else return;
      e.preventDefault();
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
      if (next) selectRow(next.id);
    } else if (e.key === 'Enter' && selected) {
      e.preventDefault();
      e.stopPropagation();
      sheet.open(selected.id);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected && snapshot.canEdit) {
      e.preventDefault();
      setConfirmDelete(selected);
    }
  };
  useEffect(() => {
    if (!isWeb) return;
    const handler = (e: KeyboardEvent) => keys.current(e);
    // Capture phase: Enter on a focused row opens the task rather than pressing the row.
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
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

  const compact = t.layout === 'tablet' || t.width < 1280;
  const linkSource = snapshot.tasks.find((x) => x.id === linkFrom);

  return (
    <View style={{ flex: 1, gap: space[3], minHeight: 0 }}>
      <PlanFacts snapshot={snapshot} viewers={viewers} />
      <Toolbar
        snapshot={snapshot}
        selectedId={selectedId}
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
        onIndent={() => selected && void actions.indent(selected)}
        onOutdent={() => selected && void actions.outdent(selected)}
        onMove={(direction) => selected && void actions.move(selected, direction)}
        onLink={() => setLinkFrom((v) => (v ? null : selectedId))}
        onUndo={() => void actions.undo()}
        onToday={() => scrollToDay(snapshot.today)}
        onSaveBaseline={() => void actions.saveBaseline().then((ok) => ok && setShowBaseline(true))}
        onCalendar={() => setCalendarOpen(true)}
        compact={compact}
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
          <ScrollView ref={body} stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: space[6] }}>
            <View style={{ flexDirection: 'row', backgroundColor: t.c.card, borderBottomWidth: 1, borderColor: t.c.line }}>
              <View style={{ width: gridWidth, borderEndWidth: 1, borderColor: t.c.line }}>
                <GridHeader width={gridWidth} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <TimelineHeader scale={scale} today={snapshot.today} weekStart={weekStart} scrollX={scrollX} />
              </View>
            </View>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ width: gridWidth, borderEndWidth: 1, borderColor: t.c.line }}>
                <GridRows
                  snapshot={snapshot}
                  calendar={calendar}
                  rows={rows}
                  width={gridWidth}
                  selectedId={selectedId}
                  collapsed={collapsed}
                  linkFrom={linkFrom}
                  onSelect={setSelectedId}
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
                    linkFrom={linkFrom}
                    onSelect={setSelectedId}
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
            void actions.deleteTask(task);
          }
        }}
      />
      {snapshot.canEdit ? <CalendarSheet snapshot={snapshot} open={calendarOpen} onClose={() => setCalendarOpen(false)} /> : null}
    </View>
  );
}

