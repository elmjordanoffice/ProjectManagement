import { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type Ref } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { ganttLink, opensMonth, type GanttReading, type Shape } from '@almodeer/charts';
import type { ScheduleWords } from '@almodeer/i18n';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import type { PlanSnapshot } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { isWeb, web } from '../ui/web';
import { Hand } from './hand';
import { drawRow, groundOf, opensAt, paneOf, type Drawn, type Zoom } from './layout';
import { chooses, useFinger, useRowPresses } from './mark';
import { canPull, fixedBy, type Pull } from './pull';
import { SprintLane, type Lane } from './SprintLane';
import { Surface, type Place, type Still, type SurfaceHandle } from './Surface';
import { beforeName, indentOf, TimelineRow, type TimelineRowProps } from './TimelineRow';
import { useFaces } from './type';
import { usePulls } from './usePulls';
import { crossing } from './way';
import type { Saying, ScheduleRow } from './work';

export interface TimelineHandle {
  /** Brings a row into sight, clear of the head and of the bar at the foot. */
  show: (id: string) => void;
  toToday: () => void;
  /** Slides to where a row's own days begin. */
  toRow: (id: string) => void;
}

export interface TimelineProps {
  rows: readonly ScheduleRow[];
  /** Every row of the plan, folded away or not: the scale and the pane don't change as rows come and go. */
  every: readonly ScheduleRow[];
  links: PlanSnapshot['links'];
  today: string;
  contract: { on: string; or?: string | null } | null;
  reading: GanttReading;
  zoom: Zoom;
  layers: { path: boolean; links: boolean; names: boolean; baseline: boolean };
  chosen: ReadonlySet<string>;
  /** Rows that have just changed, here or elsewhere, and the one the page was opened at. */
  changed: ReadonlySet<string>;
  /** Rows are being chosen by touch, so that their rings stay in sight. */
  several: boolean;
  current: string | null;
  canEdit: boolean;
  lane: Lane | null;
  /** The drawing in one sentence. */
  sentence: string;
  sayings: (row: ScheduleRow) => Saying[];
  saidOf: (row: ScheduleRow) => string;
  w: ScheduleWords;
  /** What stands at a bar's end while it is dragged, and the rows as they would be. */
  pulling: { pull: Pull; says: Saying[]; moved: ReadonlyMap<string, ScheduleRow> } | null;
  onPull: (pull: Pull | null) => void;
  onDrop: (pull: Pull) => void;
  onOpen: (id: string) => void;
  onFold: (id: string) => void;
  onChoose: (id: string, how: 'toggle' | 'range') => void;
  onCurrent: (id: string) => void;
  onHold: (id: string) => void;
  /** Where it stood when it was last left, kept by the page. */
  place: { current: Place | null };
  ref?: Ref<TimelineHandle>;
}

const HEAD = 48;

/** All of a row that its drawing and its words come from. A row is read once, however often the drawing is gone through. */
const read = new WeakMap<ScheduleRow, string>();
function textOf(row: ScheduleRow): string {
  const had = read.get(row);
  if (had !== undefined) return had;
  const { task } = row;
  const text = JSON.stringify([row.work, row.now, row.owners, row.waits, row.folded, row.phase, task.version, task.name, task.commentCount, task.status, task.proposed]);
  read.set(row, text);
  return text;
}

/**
 * Every task on its days. The names keep their pane and the days their head while the rest goes under them, and one
 * scroll moves both ways, so a drag, a wheel and a finger all do what they do on any page.
 */
export function Timeline(p: TimelineProps) {
  const { c, dir, rtl, layout, still, scale: k } = useLook();
  const { rows, every, w, reading, zoom, layers, today } = p;
  const faces = useFaces();
  const [room, setRoom] = useState(0);
  const tablet = layout !== 'desktop';
  const finger = useFinger();
  const rings: TimelineRowProps['rings'] = !p.canEdit ? 'none' : finger ? (p.several ? 'always' : 'none') : 'hover';
  const before = beforeName(rings !== 'none');

  const pane = useMemo(() => {
    if (tablet) return Math.round(272 * Math.min(k, 1.4));
    return paneOf(every, faces, { most: Math.min(room * 0.4 || 420, 420 * k), before, indent: indentOf });
  }, [every, faces, tablet, room, k, before]);
  // Where the pane can't hold the longest name, every row has room for two lines of one.
  const cut = useMemo(() => !tablet && every.some((row) => !row.phase && faces.wide(row.task.name, 'note', '500') + indentOf(row) + before + (row.task.commentCount ? 38 : 0) + 12 > pane), [every, faces, tablet, before, pane]);
  const height = Math.round((finger ? 48 : cut ? 44 : 36) * k);
  const head = Math.round(HEAD * k);

  const nameOfDay = useCallback(
    (day: number) => {
      const iso = isoOf(day);
      return zoom === 'weeks' ? (opensMonth(day) ? w.day(iso) : String(Number(iso.slice(8)))) : w.month(iso);
    },
    [zoom, w],
  );
  const contract = p.contract ? dayNumber(p.contract.on) : null;
  const span = useMemo(() => {
    const days = every.flatMap(({ work }) => [work.from, work.to, ...(work.now ?? []), ...work.dues, ...(work.began ? [work.began] : []), ...(work.ended ? [work.ended] : []), ...(work.delivered ? [work.delivered] : []), ...(work.baseline ?? [])]);
    for (const sprint of p.lane?.sprints ?? []) days.push(dayNumber(sprint.startsOn), dayNumber(sprint.endsOn));
    return [Math.min(...days), Math.max(...days)] as const;
  }, [every, p.lane]);
  const [first, last] = span;
  const ground = useMemo(
    () => groundOf([first, last], dayNumber(today), contract, Math.max(320, Math.floor(room - pane)), zoom, (day) => faces.wide(nameOfDay(day), 'small', '400')),
    [first, last, today, contract, room, pane, zoom, faces, nameOfDay],
  );

  // A row is worked out again only when something of its own has changed, and then only that row is drawn again.
  const kept = useRef(new Map<string, { of: unknown[]; drawn: Drawn; said: string; row: ScheduleRow }>());
  const all = { ground, height, reading, path: layers.path, baseline: layers.baseline, faces, sayings: p.sayings };
  const shared = [ground, height, reading, layers.path, layers.baseline, faces, p.sayings, p.saidOf];
  const drawn = rows.map((at) => {
    const row = p.pulling?.moved.get(at.task.id) ?? at;
    const pulled = p.pulling?.pull.id === row.task.id ? p.pulling.says : null;
    const mine = [...shared, pulled, textOf(row)];
    const had = kept.current.get(row.task.id);
    if (had && had.of.every((x, i) => x === mine[i])) return had;
    const next = { of: mine, drawn: drawRow(row, pulled ? { ...all, sayings: () => pulled } : all), said: p.saidOf(row), row };
    kept.current.set(row.task.id, next);
    return next;
  });

  const at = new Map(rows.map((row, i) => [row.task.id, i]));
  const strings = useStrings({ rows, drawn: drawn.map((d) => d.drawn), at, links: p.links, layers, chosen: p.chosen, height, pulling: p.pulling?.pull ?? null });

  const area = useRef<ComponentRef<typeof View>>(null);
  const [hand] = useState(() => new Hand(() => area.current as unknown as HTMLElement | null));
  const days = `${reading} ${zoom} ${room} ${pane} ${dir}`;
  const stood = useRef(days);
  useLayoutEffect(() => {
    if (!isWeb) return;
    hand.commit({ drawn: new Map(drawn.map((d) => [d.row.task.id, d.drawn])), same: stood.current === days, moving: p.pulling !== null, rtl, still });
    stood.current = days;
  });
  usePulls(area, {
    hand,
    per: ground.scale.per,
    rtl,
    rowHeight: height,
    pane,
    rowAt: (id, down) => rows[(at.get(id) ?? 0) + down]?.task.id ?? null,
    takes: (id, touch) => {
      const row = rows[at.get(id) ?? -1];
      if (!p.canEdit || reading !== 'plan' || !row || (touch && !p.chosen.has(id))) return null;
      return canPull(row.task) ? 'moves' : fixedBy(row.task) ? 'fixed' : null;
    },
    onPull: p.onPull,
    onDrop: p.onDrop,
    onPress: (id, e) => {
      const how = chooses(e);
      p.onCurrent(id);
      if (how && p.canEdit) p.onChoose(id, how);
      else p.onOpen(id);
    },
    onHold: (id) => {
      if (p.canEdit && !rows[at.get(id) ?? -1]?.phase) p.onHold(id);
    },
  });

  useRowPresses(area, { choose: p.canEdit ? p.onChoose : undefined });

  const lane = p.lane ? Math.round(44 * k) : 0;
  const surface = useRef<SurfaceHandle>(null);
  // The days are on their scale, and the surface stands where it opens.
  useLayoutEffect(() => {
    if (room) crossing.there();
  }, [room]);
  useImperativeHandle(p.ref, () => ({
    show: (id) => surface.current?.show(id),
    toToday: () => surface.current?.slideTo(opensAt(ground, zoom)),
    toRow: (id) => {
      const row = rows[at.get(id) ?? -1];
      if (row) surface.current?.slideTo(Math.max(0, ground.scale.at(row.work.from) - 48 * k));
    },
  }));

  const line = (i: number, still?: Still) => {
    const { row, drawn: d, said } = drawn[i]!;
    return (
      <TimelineRow
        key={row.task.id}
        row={row}
        drawn={d}
        said={said}
        w={w}
        faces={faces}
        height={height}
        pane={pane}
        width={ground.width}
        contractX={ground.contractX}
        todayX={ground.todayX}
        quiet={reading === 'today'}
        chosen={p.chosen.has(row.task.id)}
        changed={p.changed.has(row.task.id)}
        current={p.current === row.task.id || (p.current === null && i === 0) || (i === 0 && p.current !== null && !at.has(p.current))}
        rings={rings}
        faint={layers.path && !row.task.critical && !row.phase}
        pulls={p.canEdit && reading === 'plan' && canPull(row.task)}
        onOpen={p.onOpen}
        onFold={p.onFold}
        onChoose={p.onChoose}
        onCurrent={p.onCurrent}
        onHold={p.canEdit ? p.onHold : undefined}
        still={still}
      />
    );
  };

  // Beside today's word the contract's date says what it is, or stands alone where larger letters leave no room for more.
  const contractDay = p.contract ? w.dueDays(p.contract.or ? [p.contract.on, p.contract.or] : [p.contract.on]) : null;
  const clear = (words: string) => {
    const [mine, todays] = [words, w.axis.today].map((x) => faces.wide(x, 'small', '600'));
    return ground.contractX !== null && Math.abs(axisStart(ground.contractX, ground.width, mine!) + mine! / 2 - axisStart(ground.todayX, ground.width, todays!) - todays! / 2) > (mine! + todays!) / 2 + 12;
  };
  const said = contractDay === null ? undefined : [w.fill(w.axis.contract, { date: contractDay }), contractDay].find(clear);
  const axis = (
    <View style={{ width: ground.width, height: head }}>
      <AxisWord x={ground.todayX} width={ground.width} wide={faces.wide(w.axis.today, 'small', '600')} top={7 * k} words={w.axis.today} tone="today" />
      {said && ground.contractX !== null ? (
        <AxisWord x={ground.contractX} width={ground.width} wide={faces.wide(said, 'small', '600')} top={7 * k} words={said} tone="ink" />
      ) : null}
      {ground.axis.names.map(({ x, day, room: wide }) => (
        <View key={day} aria-hidden style={{ position: 'absolute', bottom: k, start: x, width: wide + 8 }}>
          <Words as="small" tone="mute" piece>
            {nameOfDay(day)}
          </Words>
        </View>
      ))}
    </View>
  );
  const corner = (
    <View style={{ height: '100%', width: pane, justifyContent: 'flex-end', paddingBottom: k, backgroundColor: c.paper }}>
      <Words as="small" tone="mute">
        {w.task}
      </Words>
    </View>
  );
  const total = rows.length * height;
  const under = (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: lane, start: 0, width: pane + ground.width, height: total }}>
      {reading === 'today' && ground.contractX !== null ? <View style={{ position: 'absolute', top: -lane, bottom: 0, start: pane + ground.contractX, end: 0, backgroundColor: c.quiet }} /> : null}
      {rows.map((row, i) => (p.chosen.has(row.task.id) || p.changed.has(row.task.id) ? <View key={row.task.id} style={{ position: 'absolute', top: i * height, height, start: pane, end: 0, backgroundColor: p.chosen.has(row.task.id) ? c.fill : c.quiet }} /> : null))}
      {ground.axis.lines.map(({ x, faint }, i) => (
        <View key={i} style={{ position: 'absolute', top: -lane, bottom: 0, start: pane + x, width: 1, backgroundColor: c.hair, opacity: faint ? 0.5 : 1 }} />
      ))}
      {strings.length ? (
        <View style={{ position: 'absolute', top: 0, start: pane, width: ground.width, height: total, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
          <Svg width={ground.width} height={total} viewBox={`0 0 ${ground.width} ${total}`}>
            {strings.map(({ d, line: tone, width, round }, i) => (
              <Path key={i} d={d} fill="none" stroke={c[tone!]} strokeWidth={width} strokeLinejoin="round" strokeLinecap={round ? 'round' : 'butt'} />
            ))}
          </Svg>
        </View>
      ) : null}
    </View>
  );
  const sprints = p.lane ? <SprintLane lane={p.lane} ground={ground} pane={pane} height={lane} w={w} quiet={reading === 'today'} /> : null;

  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flex: 1, minHeight: 0, direction: dir }}>
      <Heard>{p.sentence}</Heard>
      <Surface
        ref={surface}
        label={w.timeline}
        width={pane + ground.width}
        pane={pane}
        head={{
          height: head,
          draw: (still) => (
            <View style={{ flexDirection: 'row', height: head, borderBottomWidth: 1, borderColor: c.hair }}>
              <Animated.View style={[{ zIndex: 2, height: head - 1 }, web({ position: 'sticky', insetInlineStart: 0 }), still]}>{corner}</Animated.View>
              {axis}
            </View>
          ),
        }}
        ids={rows.map((row) => row.task.id)}
        line={line}
        before={sprints ? { height: lane, draw: sprints } : null}
        under={under}
        area={area}
        // It opens where work stands today, and comes back to where it was left.
        opensAt={room ? opensAt(ground, zoom) : null}
        placeKey={zoom}
        place={p.place}
      />
    </View>
  );
}

type Tone = 'today' | 'ink';

/** Where a word on the axis begins: over its day, and never past either end. */
const axisStart = (x: number, width: number, wide: number) => Math.min(Math.max(0, x - wide / 2 - 6), width - wide - 12);

/** A word on the axis over its own line, kept inside the drawing. */
function AxisWord({ x, width, wide, top, words, tone }: { x: number; width: number; wide: number; top: number; words: string; tone: Tone }) {
  return (
    <View aria-hidden style={{ position: 'absolute', top, start: axisStart(x, width, wide), width: wide + 12 }}>
      <Words as="small" weight="600" tone={tone} align="center" piece>
        {words}
      </Words>
    </View>
  );
}

interface StringsOf {
  rows: readonly ScheduleRow[];
  drawn: readonly Drawn[];
  at: ReadonlyMap<string, number>;
  links: PlanSnapshot['links'];
  layers: TimelineProps['layers'];
  chosen: ReadonlySet<string>;
  height: number;
  pulling: Pull | null;
}

/** What waits for what: every link, the critical ones, or those of the chosen rows. Links alike are drawn as one line. */
function useStrings({ rows, drawn, at, links, layers, chosen, height, pulling }: StringsOf): Shape[] {
  const some = layers.links || layers.path || chosen.size > 0;
  const lit = layers.path || chosen.size > 0;
  const all: Shape[] = [];
  const string = (from: number, to: number, type: 'FS' | 'SS' | 'FF' | 'SF', look: { line: 'ink' | 'planned'; width: number }) => {
    const put = (i: number) => ({ ...drawn[i]!.marks.ends, y: i * height + height / 2 });
    all.push(...ganttLink(put(from), put(to), type, height, look));
  };
  if (some) {
    for (const link of links) {
      const [a, b] = [at.get(link.predecessorId), at.get(link.successorId)];
      if (a === undefined || b === undefined) continue;
      const critical = layers.path && rows[a]!.task.critical && rows[b]!.task.critical;
      const mine = chosen.has(link.predecessorId) || chosen.has(link.successorId);
      if (!layers.links && !critical && !mine) continue;
      string(a, b, link.type, { line: lit && (critical || mine) ? 'ink' : 'planned', width: critical ? 2 : 1.5 });
    }
  }
  if (pulling?.kind === 'link' && pulling.to) {
    const [a, b] = [at.get(pulling.id), at.get(pulling.to)];
    if (a !== undefined && b !== undefined && a !== b) string(a, b, 'FS', { line: 'ink', width: 2 });
  }
  const alike = new Map<string, Shape>();
  for (const shape of all) {
    const key = `${shape.line}${shape.width}${shape.round ?? false}`;
    const had = alike.get(key);
    if (had) had.d += shape.d;
    else alike.set(key, { ...shape });
  }
  return [...alike.values()];
}
