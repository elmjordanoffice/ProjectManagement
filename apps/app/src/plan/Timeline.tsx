/**
 * The timeline beside the task list: a bar per task on a calendar, links drawn as arrows, the
 * baseline as a ghost under each bar, today as a line. A project manager drags a bar to move it,
 * its end to change its length, or the dot at its end onto another task to link them; the engine
 * shows where everything would land before anything is saved.
 */
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View, type GestureResponderHandlers, type PanResponderInstance } from 'react-native';
import Svg, { Defs, G, Line, Path, Pattern, Rect } from 'react-native-svg';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { constraintForMove, type Calendar, type ScheduleResult } from '@almodeer/schedule';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text, domProps, useToast, web } from '../ui';
import { usePlanActions } from './actions';
import { behindOwnWork } from '../tasks/groups';
import { barTone, lateStretch, milestoneTone, type BarTone } from './barTone';
import { todayState, todayWash } from './todayState';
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
  /** The rows chosen together in the task list, shaded here too. */
  picked: ReadonlySet<string>;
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
  picked,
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
        // A row in a sprint is dated by its sprint, and a phase that runs in sprints by its planned sprints: neither is dragged (section 17.1).
        return !!task && can && !task.summary && !task.sprintDated && !task.inSprints && (kind !== 'resize' || !task.milestone);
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
  // The colour roles of docs/design-system.md section 14.2: what remains in ink-muted and what is done
  // in ink, both at 3:1 or more on the card; red only for late and amber only for behind, each with its
  // word in the row. Critical work, while it is shown, is outlined in ink and its links drawn in ink.
  const critColor = t.c.ink;
  const barColours: Record<BarTone, { todo: string; done: string }> = {
    plan: { todo: t.c.inkMuted, done: t.c.ink },
    critical: { todo: t.c.inkMuted, done: t.c.ink },
    behind: { todo: t.c.inkMuted, done: t.c.ink },
    done: { todo: t.c.ink, done: t.c.ink },
  };
  const milestoneColours = { done: t.c.ink, late: t.c.redInk, critical: t.c.ink, plain: t.c.ink };

  return (
    <View aria-hidden {...LTR} style={{ width: scale.width, height, direction: 'ltr' }}>
      <Svg width={scale.width} height={height} style={{ position: 'absolute', start: 0, top: 0 }}>
        <Defs>
          <Pattern id="late-hatch" patternUnits="userSpaceOnUse" width={6} height={6} patternTransform="rotate(45)">
            <Rect x={0} y={0} width={2.5} height={6} fill={t.c.redInk} />
          </Pattern>
        </Defs>
        {scale.zoom === 'weeks'
          ? Array.from({ length: scale.days }, (_, i) => scale.first + i)
              .filter((d) => !calendar.isWorkday(isoOf(d)))
              .map((d) => {
                const s = scale.span(isoOf(d), isoOf(d));
                return <Rect key={d} x={s.x} y={0} width={s.width} height={height} fill={alpha(t.c.ink, t.appearance === 'dark' ? 0.06 : 0.035)} />;
              })
          : null}
        {/* What each row is doing today, washed across its whole row under every other mark (todayState). */}
        {rows.map((r, i) => {
          const wash = todayWash(todayState(r, snapshot.today), t.c);
          return wash ? <Rect key={`today${r.id}`} x={0} y={i * ROW_HEIGHT} width={scale.width} height={ROW_HEIGHT} fill={wash} /> : null;
        })}
        {rows.map((r, i) =>
          r.id === selectedId || picked.has(r.id) ? <Rect key={`sel${r.id}`} x={0} y={i * ROW_HEIGHT} width={scale.width} height={ROW_HEIGHT} fill={picked.has(r.id) ? t.c.fill : t.c.glassSelected} /> : null,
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
        {/* How far a late task has run past its finish, hatched in red up to today. */}
        {rows.map((r, i) => {
          const late = lateStretch({ ...r, finish: where(r).finish }, snapshot.today);
          if (!late) return null;
          const from = scale.span(late.from, late.from);
          const x1 = scale.rtl ? from.x : from.x + from.width;
          const x2 = todaySpan.x + todaySpan.width / 2;
          const y = i * ROW_HEIGHT + (ROW_HEIGHT - BAR_HEIGHT) / 2 + 3;
          return (
            <Rect
              key={`late${r.id}`}
              x={Math.min(x1, x2)}
              y={y}
              width={Math.abs(x2 - x1)}
              height={BAR_HEIGHT - 6}
              fill="url(#late-hatch)"
              stroke={t.c.redInk}
              strokeWidth={1}
            />
          );
        })}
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
        const kind = barTone({ ...task, critical: w.critical }, showCritical);
        const tone = barColours[kind];
        const colour = tone.done;
        const late = lateStretch(task, snapshot.today) !== null;
        const behind = task.status !== 'done' && behindOwnWork(task);
        // Late, not started, due today and behind are said in the row as well as drawn, so no meaning rests on colour alone.
        const today = todayState(task, snapshot.today);
        const state =
          late || (task.milestone && milestoneTone({ ...task, critical: w.critical }, showCritical) === 'late')
            ? t.m.plan.progress.late
            : today === 'notStarted' || today === 'dueToday'
              ? t.m.plan.todayState[today]
              : behind
                ? t.m.plan.progress.behind
                : null;
        const assignees = [state, task.assignees.map((a) => people.get(a.personId)?.name).filter((n): n is string => !!n).map(shortName).join(', ')].filter(Boolean).join(' · ');
        const dragging = drag?.taskId === task.id;
        const linkTarget =
          drag?.kind === 'link' && Math.floor((drag.originY + drag.dy) / ROW_HEIGHT) === i && drag.taskId !== task.id && !task.summary;
        const outlined = !task.summary && showCritical && w.critical && task.status !== 'done' && !selected && !linkTarget;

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
                {outlined ? <View style={{ position: 'absolute', width: 18, height: 18, transform: [{ rotate: '45deg' }], borderRadius: 3, borderWidth: 1.5, borderColor: critColor }} /> : null}
                <View
                  style={{
                    width: 13,
                    height: 13,
                    transform: [{ rotate: '45deg' }],
                    backgroundColor: milestoneColours[milestoneTone({ ...task, critical: w.critical }, showCritical)],
                    borderRadius: 2,
                    borderWidth: selected || linkTarget ? 2 : 0,
                    borderColor: t.c.link,
                  }}
                />
              </View>
              <BarLabel
                scale={scale}
                anchor={scale.rtl ? c - 14 : c + 14}
                text={[
                  state,
                  // While the contract gives two dates for it, the milestone says both (UX-79).
                  task.deadline && task.altDeadline
                    ? `${fmtDay(t.locale, w.start, 'short')} · ${interpolate(t.m.plan.dueEither, {
                        first: fmtDay(t.locale, task.deadline < task.altDeadline.date ? task.deadline : task.altDeadline.date, 'short'),
                        second: fmtDay(t.locale, task.deadline < task.altDeadline.date ? task.altDeadline.date : task.deadline, 'short'),
                      })}`
                    : fmtDay(t.locale, w.start, 'short'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
              {selected && editable ? <LinkDot x={c + sign * 14} handlers={handlers(task.id, 'link')} /> : null}
            </View>
          );
        }

        const s = scale.span(w.start, w.finish);
        if (task.inSprints) {
          // A phase that runs in sprints is the block of its planned sprints, each drawn in its place (section 5.3).
          const own = (snapshot.agile?.sprints ?? []).filter((x) => x.phaseId === task.id && x.state !== 'cancelled');
          const blockEnd = scale.rtl ? s.x : s.x + s.width;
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
                    borderWidth: selected ? 2 : 1,
                    borderStyle: selected ? 'solid' : 'dashed',
                    borderColor: selected ? t.c.link : t.c.inkMuted,
                  },
                  web({ cursor: 'pointer', userSelect: 'none' }),
                ]}
              />
              {own.map((sp) => {
                const at = scale.span(sp.startsOn, sp.endsOn);
                return (
                  <View
                    key={sp.id}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      start: at.x + 1.5,
                      width: Math.max(at.width - 3, 2),
                      top: (ROW_HEIGHT - BAR_HEIGHT) / 2 + 3,
                      height: BAR_HEIGHT - 6,
                      borderRadius: 3,
                      backgroundColor: sp.state === 'closed' ? t.c.ink : sp.state === 'active' ? t.c.card : t.c.inkMuted,
                      borderWidth: sp.state === 'active' ? 2 : 0,
                      borderColor: t.c.link,
                    }}
                  />
                );
              })}
              <BarLabel scale={scale} anchor={blockEnd + sign * 8} text={pluralise(t.locale, t.m.agilePlan.schedule.block, task.plannedSprints ?? own.length)} />
            </View>
          );
        }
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
            {outlined ? (
              <View
                style={{
                  position: 'absolute',
                  start: s.x - 3,
                  width: Math.max(s.width, 4) + 6,
                  top: (ROW_HEIGHT - BAR_HEIGHT) / 2 - 3,
                  height: BAR_HEIGHT + 6,
                  borderRadius: 8,
                  borderWidth: 1.5,
                  borderColor: critColor,
                }}
              />
            ) : null}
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
                  backgroundColor: tone.todo,
                  overflow: 'hidden',
                  borderWidth: selected || linkTarget ? 2 : task.mode === 'manual' ? 1 : 0,
                  borderStyle: task.mode === 'manual' && !selected && !linkTarget ? 'dashed' : 'solid',
                  borderColor: selected || linkTarget ? t.c.link : task.mode === 'manual' ? t.c.ink : colour,
                  opacity: dragging && drag?.kind !== 'link' ? 0.85 : 1,
                  flexDirection: scale.rtl ? 'row-reverse' : 'row',
                },
                web({ cursor: editable ? (dragging ? 'grabbing' : 'grab') : 'pointer', touchAction: 'none', userSelect: 'none' }),
              ]}
            >
              <View style={{ width: `${task.percentComplete}%`, height: '100%', backgroundColor: colour }} />
              {/* A late bar ends in red, where the hatching past its finish begins; a bar behind on its own work ends in amber with its darker edge. */}
              {late ? <View style={{ position: 'absolute', [scale.rtl ? 'start' : 'end']: 0, top: 0, bottom: 0, width: 4, backgroundColor: t.c.redInk }} /> : null}
              {behind ? (
                <View style={{ position: 'absolute', [scale.rtl ? 'start' : 'end']: 0, top: 0, bottom: 0, width: 6, backgroundColor: t.c.amber, borderWidth: 1, borderColor: t.c.amberEdge, borderRadius: 2 }} />
              ) : null}
            </View>
            {editable && !task.sprintDated ? (
              <View
                {...handlers(task.id, 'resize')}
                style={[
                  { position: 'absolute', start: endX - 5, width: 10, top: (ROW_HEIGHT - BAR_HEIGHT) / 2, height: BAR_HEIGHT },
                  web({ cursor: 'ew-resize', touchAction: 'none' }),
                ]}
              />
            ) : null}
            {assignees ? <BarLabel scale={scale} anchor={endX + sign * (outlined ? 11 : 8)} text={assignees} plate={late} /> : null}
            {selected && editable ? <LinkDot x={endX + sign * (assignees ? 0 : 10)} handlers={handlers(task.id, 'link')} raised={!!assignees} /> : null}
          </View>
        );
      })}
      {pending ? <DragTip scale={scale} task={pending.task} result={pending.result} rowIndex={rowOf.get(pending.task.id) ?? 0} /> : null}
    </View>
  );
}

/** The words beside a bar. Over a late task's hatching they sit on the card colour, so they stay readable. */
function BarLabel({ scale, anchor, text, plate }: { scale: Scale; anchor: number; text: string; plate?: boolean }) {
  const t = useTheme();
  const style = scale.rtl ? { end: scale.width - anchor } : { start: anchor };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, height: ROW_HEIGHT, justifyContent: 'center', alignItems: 'flex-start', maxWidth: 220, ...style }}>
      <View style={plate ? { backgroundColor: t.c.card, borderRadius: 4, paddingHorizontal: 4 } : undefined}>
        <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
          {text}
        </Text>
      </View>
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
