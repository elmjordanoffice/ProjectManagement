/**
 * The timeline beside the task list: a bar per task on a calendar, links drawn as arrows, the
 * baseline as a ghost under each bar, today as a line. A project manager drags a bar to move it,
 * its end to change its length, or the dot at its end onto another task to link them; the engine
 * shows where everything would land before anything is saved.
 */
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View, type GestureResponderHandlers, type PanResponderInstance } from 'react-native';
import Svg, { G, Line, Path, Rect } from 'react-native-svg';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { constraintForMove, type Calendar, type ScheduleResult } from '@almodeer/schedule';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text, domProps, useToast, web } from '../ui';
import { usePlanActions } from './actions';
import { previewSchedule, shortName, type PlanSnapshot, type PlanTask, type Preview } from './data';
import { day as fmtDay } from './format';
import { arrowPath, BAR_HEIGHT, dayNumber, HEADER_HEIGHT, isoOf, ROW_HEIGHT, route, ticks, type Scale } from './scale';

/**
 * The timeline lays itself out left to right and mirrors dates by hand for Arabic, so the bars and
 * the link arrows (drawn in the same coordinates) always agree. On the web, `dir` makes the
 * logical sides resolve left to right inside it; `direction` does the same on iOS and Android.
 */
export const LTR = domProps({ dir: 'ltr' });

/** A colour at some opacity; the theme's colours are #rrggbb. */
export function alpha(hex: string, a: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  return `${hex}${Math.round(a * 255)
    .toString(16)
    .padStart(2, '0')}`;
}

export function TimelineHeader({ scale, today, weekStart, scrollX }: { scale: Scale; today: string; weekStart: number; scrollX: Animated.Value }) {
  const t = useTheme();
  const { top, bottom } = useMemo(() => ticks(scale, t.locale, weekStart), [scale, t.locale, weekStart]);
  const todaySpan = scale.span(today, today);
  const translateX = useMemo(() => Animated.multiply(scrollX, -1), [scrollX]);
  return (
    <View aria-hidden {...LTR} style={{ height: HEADER_HEIGHT, overflow: 'hidden', direction: 'ltr' }}>
      <Animated.View style={{ width: scale.width, height: HEADER_HEIGHT, transform: [{ translateX }] }}>
        {top.map((tick) => (
          <View
            key={`t${tick.day}`}
            style={{
              position: 'absolute',
              start: tick.x,
              width: tick.width,
              top: 0,
              height: 26,
              justifyContent: 'center',
              paddingHorizontal: space[2],
              borderStartWidth: 1,
              borderColor: t.c.line,
              overflow: 'hidden',
            }}
          >
            <Text variant="footnote" weight="600" numberOfLines={1}>
              {tick.label}
            </Text>
          </View>
        ))}
        {bottom.map((tick) => (
          <View
            key={`b${tick.day}`}
            style={{
              position: 'absolute',
              start: tick.x,
              width: tick.width,
              top: 26,
              height: 26,
              alignItems: 'center',
              justifyContent: 'center',
              borderStartWidth: scale.zoom === 'weeks' ? 0 : 1,
              borderColor: t.c.line,
              overflow: 'hidden',
            }}
          >
            <Text variant="caption" tone="muted" numberOfLines={1} tabular>
              {tick.label}
            </Text>
          </View>
        ))}
        {scale.zoom === 'weeks' ? (
          <View
            style={{
              position: 'absolute',
              start: todaySpan.x + todaySpan.width / 2 - 11,
              top: 28,
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: t.c.link,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="caption" weight="600" tone="onButton" tabular>
              {bottom.find((b) => b.day === dayNumber(today))?.label ?? ''}
            </Text>
          </View>
        ) : (
          <View
            style={{
              position: 'absolute',
              start: todaySpan.x + todaySpan.width / 2 - 24,
              width: 48,
              bottom: 3,
              height: 18,
              borderRadius: radius.pill,
              backgroundColor: t.c.link,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="caption" weight="600" tone="onButton" numberOfLines={1}>
              {t.m.plan.today}
            </Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

interface Drag {
  taskId: string;
  kind: 'move' | 'resize' | 'link';
  dx: number;
  dy: number;
  originY: number;
}

interface TimelineBodyProps {
  snapshot: PlanSnapshot;
  calendar: Calendar;
  rows: PlanTask[];
  scale: Scale;
  showCritical: boolean;
  showBaseline: boolean;
  selectedId: string | null;
  linkFrom: string | null;
  onSelect: (taskId: string) => void;
  onOpen: (taskId: string) => void;
  onLinkTo: (taskId: string) => void;
}

const DOUBLE_TAP_MS = 350;

export function TimelineBody({
  snapshot,
  calendar,
  rows,
  scale,
  showCritical,
  showBaseline,
  selectedId,
  linkFrom,
  onSelect,
  onOpen,
  onLinkTo,
}: TimelineBodyProps) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  const [drag, setDrag] = useState<Drag | null>(null);
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const height = Math.max(rows.length, 1) * ROW_HEIGHT;
  const rowOf = useMemo(() => new Map(rows.map((r, i) => [r.id, i])), [rows]);
  const people = useMemo(() => new Map(snapshot.people.map((p) => [p.id, p])), [snapshot.people]);
  const editable = snapshot.canEdit;
  const sign = scale.rtl ? -1 : 1;

  /** What a drag would change, in days, and the engine's answer for the whole plan. */
  const computePending = (d: Drag | null) => {
    if (!d || d.kind === 'link') return null;
    const task = snapshot.tasks.find((x) => x.id === d.taskId);
    if (!task) return null;
    const delta = Math.round((d.dx * sign) / scale.px);
    if (delta === 0) return null;
    let preview: Preview;
    if (d.kind === 'move') {
      const moved = isoOf(dayNumber(task.start) + delta);
      const start = task.mode === 'manual' ? (calendar.isWorkday(moved) ? moved : calendar.nextWorkday(moved)) : constraintForMove(task.milestone, moved, calendar).date;
      if (start === task.start) return null;
      preview = { taskId: task.id, start };
    } else {
      const finish = isoOf(dayNumber(task.finish) + delta);
      const duration = Math.max(1, calendar.workdaysBetween(task.start, isoOf(dayNumber(finish) + 1)));
      if (duration === task.duration) return null;
      preview = { taskId: task.id, duration };
    }
    return { task, preview, result: previewSchedule(snapshot, calendar, preview) };
  };
  // Recomputed only when the drag crosses into another day, not on every pixel.
  const dragKey = drag && drag.kind !== 'link' ? `${drag.taskId}:${drag.kind}:${Math.round((drag.dx * sign) / scale.px)}` : null;
  const pending = useMemo(() => computePending(drag), [dragKey, snapshot, calendar]);

  const placed = useMemo(() => {
    const byId = new Map<string, ScheduleResult['tasks'][number]>();
    for (const s of pending?.result?.tasks ?? []) byId.set(s.id, s);
    return byId;
  }, [pending]);
  const where = (task: PlanTask) => {
    const p = placed.get(task.id);
    return p ? { start: p.start, finish: p.finish, critical: p.critical } : { start: task.start, finish: task.finish, critical: task.critical };
  };

  /** The bar's edges in time order, for arrows: logical x, so they can be mirrored together. */
  const logicalSpan = (task: PlanTask) => {
    const w = where(task);
    if (task.milestone) {
      const c = scale.rtl ? scale.width - scale.centre(w.start) : scale.centre(w.start);
      return { start: c - 7, end: c + 7 };
    }
    const s = scale.span(w.start, w.finish);
    const a = scale.rtl ? scale.width - s.x - s.width : s.x;
    return { start: a, end: a + s.width };
  };

  const commit = async (d: Drag) => {
    const task = snapshot.tasks.find((x) => x.id === d.taskId);
    if (!task) return;
    if (d.kind === 'link') {
      const target = rows[Math.floor((d.originY + d.dy) / ROW_HEIGHT)];
      if (target && target.id !== task.id && !target.summary) await actions.addLink({ predecessorId: task.id, successorId: target.id });
      return;
    }
    const change = computePending(d);
    if (!change) return;
    const saved = await actions.updateTask(task, change.preview.start ? { start: change.preview.start } : { duration: change.preview.duration });
    if (!saved) return;
    // The toast's Undo reverts this drag, not whatever was changed last, while the task is still as the drag left it.
    const undo = { label: t.m.plan.undo, run: saved.undo };
    if (change.preview.start && task.mode === 'auto') toast.success(interpolate(t.m.plan.moved, { name: task.name, date: fmtDay(t.locale, change.preview.start) }), undo);
    else toast.success(t.m.plan.updated, undo);
  };

  // A gesture outlives the render it started in, so each handle keeps one responder, and the
  // responder reads the plan as it is now through this ref.
  const latest = useRef({ commit, snapshot, rowOf, linkFrom, editable, onSelect, onOpen, onLinkTo });
  latest.current = { commit, snapshot, rowOf, linkFrom, editable, onSelect, onOpen, onLinkTo };
  const responders = useRef(new Map<string, PanResponderInstance>());

  const handlers = (taskId: string, kind: Drag['kind']): GestureResponderHandlers => {
    const key = `${taskId}:${kind}`;
    let responder = responders.current.get(key);
    if (!responder) {
      const draggable = () => {
        const { snapshot: snap, editable: can } = latest.current;
        const task = snap.tasks.find((x) => x.id === taskId);
        return !!task && can && !task.summary && (kind !== 'resize' || !task.milestone);
      };
      const originY = () => (latest.current.rowOf.get(taskId) ?? 0) * ROW_HEIGHT + ROW_HEIGHT / 2;
      responder = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          if (draggable()) setDrag({ taskId, kind, dx: 0, dy: 0, originY: originY() });
        },
        onPanResponderMove: (_, g) => {
          if (draggable()) setDrag({ taskId, kind, dx: g.dx, dy: g.dy, originY: originY() });
        },
        onPanResponderRelease: (_, g) => {
          const now = latest.current;
          const moved = Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3;
          const d: Drag = { taskId, kind, dx: g.dx, dy: g.dy, originY: originY() };
          setDrag(null);
          if (moved && draggable()) {
            void now.commit(d);
            return;
          }
          if (now.linkFrom && now.linkFrom !== taskId) {
            now.onLinkTo(taskId);
            return;
          }
          const at = Date.now();
          if (lastTap.current?.id === taskId && at - lastTap.current.at < DOUBLE_TAP_MS) {
            lastTap.current = null;
            now.onOpen(taskId);
          } else {
            lastTap.current = { id: taskId, at };
            now.onSelect(taskId);
          }
        },
        onPanResponderTerminate: () => setDrag(null),
      });
      responders.current.set(key, responder);
    }
    return responder.panHandlers;
  };

  const todaySpan = scale.span(snapshot.today, snapshot.today);
  const linkColor = t.c.inkMuted;
  const critColor = t.c.red;

  return (
    <View aria-hidden {...LTR} style={{ width: scale.width, height, direction: 'ltr' }}>
      <Svg width={scale.width} height={height} style={{ position: 'absolute', start: 0, top: 0 }}>
        {scale.zoom === 'weeks'
          ? Array.from({ length: scale.days }, (_, i) => scale.first + i)
              .filter((d) => !calendar.isWorkday(isoOf(d)))
              .map((d) => {
                const s = scale.span(isoOf(d), isoOf(d));
                return <Rect key={d} x={s.x} y={0} width={s.width} height={height} fill={alpha(t.c.ink, t.appearance === 'dark' ? 0.06 : 0.035)} />;
              })
          : null}
        {rows.map((r, i) =>
          r.id === selectedId ? <Rect key={`sel${r.id}`} x={0} y={i * ROW_HEIGHT} width={scale.width} height={ROW_HEIGHT} fill={t.c.glassSelected} /> : null,
        )}
        {rows.map((r, i) => (
          <Line key={`l${r.id}`} x1={0} x2={scale.width} y1={(i + 1) * ROW_HEIGHT - 0.5} y2={(i + 1) * ROW_HEIGHT - 0.5} stroke={t.c.line} strokeWidth={0.5} />
        ))}
        {showBaseline
          ? rows.map((r, i) => {
              if (!r.baseline) return null;
              const y = i * ROW_HEIGHT + ROW_HEIGHT / 2 + BAR_HEIGHT / 2 + 1;
              if (r.milestone || r.baseline.duration === 0) {
                const c = scale.centre(r.baseline.finish);
                return <Rect key={`b${r.id}`} x={c - 4} y={y} width={8} height={4} rx={1} fill={alpha(t.c.inkMuted, 0.55)} />;
              }
              const s = scale.span(r.baseline.start, r.baseline.finish);
              return <Rect key={`b${r.id}`} x={s.x} y={y} width={s.width} height={4} rx={2} fill={alpha(t.c.inkMuted, 0.55)} />;
            })
          : null}
        <Line
          x1={todaySpan.x + todaySpan.width / 2}
          x2={todaySpan.x + todaySpan.width / 2}
          y1={0}
          y2={height}
          stroke={t.c.link}
          strokeWidth={1.5}
        />
        {snapshot.links.map((link) => {
          const a = rowOf.get(link.predecessorId);
          const b = rowOf.get(link.successorId);
          if (a === undefined || b === undefined) return null;
          const pred = rows[a]!;
          const succ = rows[b]!;
          const points = route(
            link.type,
            { ...logicalSpan(pred), y: a * ROW_HEIGHT + ROW_HEIGHT / 2 },
            { ...logicalSpan(succ), y: b * ROW_HEIGHT + ROW_HEIGHT / 2 },
            ROW_HEIGHT,
          ).map(([x, y]) => [scale.physical(x), y] as [number, number]);
          const { line, head } = arrowPath(points);
          const hot = showCritical && where(pred).critical && where(succ).critical;
          const colour = hot ? critColor : linkColor;
          return (
            <G key={link.id}>
              <Path d={line} stroke={colour} strokeWidth={hot ? 1.5 : 1} fill="none" strokeLinejoin="round" />
              <Path d={head} fill={colour} />
            </G>
          );
        })}
        {drag?.kind === 'link'
          ? (() => {
              const task = snapshot.tasks.find((x) => x.id === drag.taskId);
              const i = task ? rowOf.get(task.id) : undefined;
              if (!task || i === undefined) return null;
              const span = logicalSpan(task);
              const x0 = scale.physical(span.end) + sign * 10;
              const y0 = i * ROW_HEIGHT + ROW_HEIGHT / 2;
              return <Line x1={x0} y1={y0} x2={x0 + drag.dx} y2={y0 + drag.dy} stroke={t.c.link} strokeWidth={1.5} strokeDasharray="4 3" />;
            })()
          : null}
      </Svg>
      {rows.map((task, i) => {
        const w = where(task);
        const y = i * ROW_HEIGHT;
        const selected = task.id === selectedId;
        const crit = showCritical && w.critical && !task.summary;
        const colour = task.status === 'done' ? t.c.green : crit ? critColor : t.c.accentFill;
        const assignees = task.assignees.map((a) => people.get(a.personId)?.name).filter((n): n is string => !!n).map(shortName).join(', ');
        const dragging = drag?.taskId === task.id;
        const linkTarget =
          drag?.kind === 'link' && Math.floor((drag.originY + drag.dy) / ROW_HEIGHT) === i && drag.taskId !== task.id && !task.summary;

        if (task.milestone) {
          const c = scale.centre(w.start);
          return (
            <View key={task.id} style={{ position: 'absolute', start: 0, top: y, width: scale.width, height: ROW_HEIGHT }} pointerEvents="box-none">
              <View
                {...handlers(task.id, 'move')}
                style={[
                  {
                    position: 'absolute',
                    start: c - 11,
                    top: ROW_HEIGHT / 2 - 11,
                    width: 22,
                    height: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  web({ cursor: editable ? (dragging ? 'grabbing' : 'grab') : 'pointer', touchAction: 'none', userSelect: 'none' }),
                ]}
              >
                <View
                  style={{
                    width: 13,
                    height: 13,
                    transform: [{ rotate: '45deg' }],
                    backgroundColor: task.status === 'done' ? t.c.green : crit ? critColor : t.c.ink,
                    borderRadius: 2,
                    borderWidth: selected || linkTarget ? 2 : 0,
                    borderColor: t.c.link,
                  }}
                />
              </View>
              <BarLabel scale={scale} anchor={scale.rtl ? c - 14 : c + 14} text={fmtDay(t.locale, w.start, 'short')} />
              {selected && editable ? <LinkDot x={c + sign * 14} handlers={handlers(task.id, 'link')} /> : null}
            </View>
          );
        }

        const s = scale.span(w.start, w.finish);
        if (task.summary) {
          return (
            <View key={task.id} style={{ position: 'absolute', start: 0, top: y, width: scale.width, height: ROW_HEIGHT }} pointerEvents="box-none">
              <View
                {...handlers(task.id, 'move')}
                style={[{ position: 'absolute', start: s.x, width: s.width, top: 10, height: 14 }, web({ cursor: 'pointer', userSelect: 'none' })]}
              >
                <View style={{ height: 6, backgroundColor: t.c.ink, borderRadius: 1 }} />
                <View style={{ position: 'absolute', start: 0, top: 0, width: 5, height: 12, backgroundColor: t.c.ink, borderBottomEndRadius: 5 }} />
                <View style={{ position: 'absolute', end: 0, top: 0, width: 5, height: 12, backgroundColor: t.c.ink, borderBottomStartRadius: 5 }} />
              </View>
              {selected ? <View style={{ position: 'absolute', start: s.x - 3, width: s.width + 6, top: 7, height: 20, borderRadius: 4, borderWidth: 2, borderColor: t.c.link }} /> : null}
            </View>
          );
        }

        const endX = scale.rtl ? s.x : s.x + s.width;
        return (
          <View key={task.id} style={{ position: 'absolute', start: 0, top: y, width: scale.width, height: ROW_HEIGHT }} pointerEvents="box-none">
            <View
              {...handlers(task.id, 'move')}
              style={[
                {
                  position: 'absolute',
                  start: s.x,
                  width: Math.max(s.width, 4),
                  top: (ROW_HEIGHT - BAR_HEIGHT) / 2,
                  height: BAR_HEIGHT,
                  borderRadius: 5,
                  backgroundColor: alpha(colour, t.appearance === 'dark' ? 0.4 : 0.28),
                  overflow: 'hidden',
                  borderWidth: selected || linkTarget ? 2 : task.mode === 'manual' ? 1 : 0,
                  borderStyle: task.mode === 'manual' && !selected && !linkTarget ? 'dashed' : 'solid',
                  borderColor: selected || linkTarget ? t.c.link : colour,
                  opacity: dragging && drag?.kind !== 'link' ? 0.85 : 1,
                  flexDirection: scale.rtl ? 'row-reverse' : 'row',
                },
                web({ cursor: editable ? (dragging ? 'grabbing' : 'grab') : 'pointer', touchAction: 'none', userSelect: 'none' }),
              ]}
            >
              <View style={{ width: `${task.percentComplete}%`, height: '100%', backgroundColor: colour }} />
            </View>
            {editable ? (
              <View
                {...handlers(task.id, 'resize')}
                style={[
                  { position: 'absolute', start: endX - 5, width: 10, top: (ROW_HEIGHT - BAR_HEIGHT) / 2, height: BAR_HEIGHT },
                  web({ cursor: 'ew-resize', touchAction: 'none' }),
                ]}
              />
            ) : null}
            {assignees ? <BarLabel scale={scale} anchor={endX + sign * 8} text={assignees} /> : null}
            {selected && editable ? <LinkDot x={endX + sign * (assignees ? 0 : 10)} handlers={handlers(task.id, 'link')} raised={!!assignees} /> : null}
          </View>
        );
      })}
      {pending ? <DragTip scale={scale} task={pending.task} result={pending.result} rowIndex={rowOf.get(pending.task.id) ?? 0} /> : null}
    </View>
  );
}

function BarLabel({ scale, anchor, text }: { scale: Scale; anchor: number; text: string }) {
  const style = scale.rtl ? { end: scale.width - anchor } : { start: anchor };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, height: ROW_HEIGHT, justifyContent: 'center', maxWidth: 220, ...style }}>
      <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
        {text}
      </Text>
    </View>
  );
}

/** The handle to drag a link from: a dot just past the bar's end. */
function LinkDot({ x, handlers, raised }: { x: number; handlers: GestureResponderHandlers; raised?: boolean }) {
  const t = useTheme();
  return (
    <View
      {...handlers}
      style={[
        {
          position: 'absolute',
          start: x - 8,
          top: raised ? 0 : ROW_HEIGHT / 2 - 8,
          width: 16,
          height: 16,
          alignItems: 'center',
          justifyContent: 'center',
        },
        web({ cursor: 'crosshair', touchAction: 'none' }),
      ]}
    >
      <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: t.c.link, backgroundColor: t.c.raised }} />
    </View>
  );
}

/** While dragging: where the task would start and finish, and its length. */
function DragTip({ scale, task, result, rowIndex }: { scale: Scale; task: PlanTask; result: ScheduleResult | null; rowIndex: number }) {
  const t = useTheme();
  const placed = result?.tasks.find((x) => x.id === task.id);
  if (!placed) return null;
  const s = scale.span(placed.start, placed.finish);
  const text = `${formatDate(t.locale, `${placed.start}T00:00:00Z`, 'short')} – ${formatDate(t.locale, `${placed.finish}T00:00:00Z`, 'short')} · ${pluralise(t.locale, t.m.plan.days, placed.duration)}`;
  const above = rowIndex > 0;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        start: Math.max(4, s.x),
        top: above ? rowIndex * ROW_HEIGHT - 26 : (rowIndex + 1) * ROW_HEIGHT + 2,
        paddingHorizontal: space[2],
        height: 24,
        justifyContent: 'center',
        borderRadius: radius.s,
        backgroundColor: t.c.button,
      }}
    >
      <Text variant="caption" weight="600" tone="onButton" numberOfLines={1} tabular>
        {text}
      </Text>
    </View>
  );
}
