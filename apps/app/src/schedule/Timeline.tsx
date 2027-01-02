import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { ganttLink, ganttTie, opensMonth, type GanttReading, type Shape } from '@almodeer/charts';
import { ownDay, type ScheduleWords } from '@almodeer/i18n';
import { MarksKey } from '../drawings/Key';
import type { Due } from '../kit/hand';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import type { PlanSnapshot } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { washOver } from '../plan/todayState';
import { Measured } from '../ui/Measured';
import { isWeb, web } from '../ui/web';
import { stepsFrom, withPhases } from './carry';
import { DateBubble, type Told } from './DateBubble';
import { Hand } from './hand';
import { HandStyle } from './HandStyle';
import { drawRow, groundOf, opensAt, paneOf, rangeOf, toldOf, type Drawn, type Zoom } from './layout';
import { chooses, mark, useFinger, useRowPresses } from './mark';
import { NEW_ROW } from './newRow';
import { byItsEnd, canPull, fixedBy, type Pull } from './pull';
import { SprintLane, type Lane } from './SprintLane';
import { Surface, type Place, type Still, type SurfaceHandle } from './Surface';
import { Ties, type Tie } from './Ties';
import { beforeName, indentOf, TimelineRow, type TimelineRowProps } from './TimelineRow';
import { useFaces } from './type';
import { usePulls } from './usePulls';
import { useWashes } from './wash';
import { crossing } from './way';
import { keyOf, type Saying, type ScheduleRow } from './work';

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
  contract: Due | null;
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
  /** What stands at a bar's end while it is moved, or in the bubble over the hand that moves it, and the rows as they would be. */
  pulling: { pull: Pull; says: Saying[]; told: Told | null; moved: ReadonlyMap<string, ScheduleRow> } | null;
  /** The one that was just put down: for a moment it says the days it was put on. */
  put: string | null;
  daysSaid: (row: ScheduleRow) => Saying[];
  /** Go-live's row, which answers after everything it waits for. */
  live: string | null;
  onPull: (pull: Pull | null) => void;
  onDrop: (pull: Pull) => void;
  onOpen: (id: string) => void;
  onFold: (id: string) => void;
  onChoose: (id: string, how: 'toggle' | 'range') => void;
  onCurrent: (id: string) => void;
  onHold: (id: string) => void;
  /** Where the name of a new piece is written, in its own row. */
  naming: ReactNode;
  /** Where it stood when it was last left, kept by the page. */
  place: { current: Place | null };
  ref?: Ref<TimelineHandle>;
}

const HEAD = 48;
/** What the bar that says what a pull does takes of the foot, with the paper that fades over it: a row in the hand stands clear of both. */
const ANSWER = 140;

/** Rows out of sight are drawn this long after those that are seen, so many at a time. */
const LATER = 400;
const SLICE = 24;
const NO_TIES: readonly Tie[] = [];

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
  const { c, dir, rtl, layout, still, firm, appearance, paper, scale: k } = useLook();
  const { rows, every, w, reading, layers, today, pulling } = p;
  // Nobody slides a printed sheet along, so it has all of the days.
  const zoom = paper ? 'fit' : p.zoom;
  const faces = useFaces();
  const washes = useWashes();
  const [room, setRoom] = useState(0);
  const tablet = layout !== 'desktop';
  const finger = useFinger();
  const rings: TimelineRowProps['rings'] = !p.canEdit ? 'none' : finger ? (p.several ? 'always' : 'none') : 'hover';
  const before = beforeName(rings !== 'none');

  const naming = p.naming !== null;
  const pane = useMemo(() => {
    if (tablet) return Math.round(272 * Math.min(k, 1.4));
    // A name that is still to be written needs room whatever the others are.
    return paneOf(every, faces, { least: naming ? 300 * k : 160, most: Math.min(room * 0.4 || 420, 420 * k), before, indent: indentOf });
  }, [every, faces, tablet, room, k, before, naming]);
  // Where the pane can't hold the longest name, every row has room for two lines of one.
  const cut = useMemo(() => !tablet && every.some((row) => !row.phase && faces.wide(row.task.name, 'note', '500') + indentOf(row) + before + (row.task.commentCount ? 38 : 0) + 12 > pane), [every, faces, tablet, before, pane]);
  const height = Math.round((finger ? 48 : cut ? 44 : 36) * k);
  const head = Math.round(HEAD * k);

  const nameOfDay = useCallback(
    (day: number, year: boolean) => {
      const iso = isoOf(day);
      return zoom === 'weeks' ? (opensMonth(day) ? w.day(iso) : String(Number(iso.slice(8)))) : w.month(iso, year);
    },
    [zoom, w],
  );
  const contract = p.contract ? dayNumber(ownDay(p.contract)) : null;
  const span = useMemo(() => {
    const days = every.flatMap(({ work }) => [work.from, work.to, ...(work.now ?? []), ...work.dues, ...(work.began ? [work.began] : []), ...(work.ended ? [work.ended] : []), ...(work.delivered ? [work.delivered] : []), ...(work.baseline ?? [])]);
    for (const sprint of p.lane?.sprints ?? []) days.push(dayNumber(sprint.startsOn), dayNumber(sprint.endsOn));
    return [Math.min(...days), Math.max(...days)] as const;
  }, [every, p.lane]);
  const [first, last] = span;
  // What begins in the later half always has room for its words before it.
  const told = useMemo(
    () => every.flatMap((row) => (row.work.from > (first + last) / 2 ? [] : (toldOf(row, { reading, today: dayNumber(today), faces, sayings: p.sayings }) ?? []))),
    [every, first, last, reading, today, faces, p.sayings],
  );
  const days = Math.max(320, Math.floor(room - pane));
  const [from, to] = rangeOf([first, last], dayNumber(today), contract, days, zoom, told);
  const ground = useMemo(() => groundOf([from, to], dayNumber(today), contract, days, zoom, (day, year) => faces.wide(nameOfDay(day, year), 'small', '400')), [from, to, today, contract, days, zoom, faces, nameOfDay]);

  const lane = p.lane ? Math.round(44 * k) : 0;
  const { links } = p;
  /** What hangs on a task, along the links and then up to the phases over it. Asked for the same one as long as it is moved. */
  const stepsOf = useMemo(() => {
    const parents = new Map(every.map(({ task }) => [task.id, task.parentId]));
    let had: { id: string; steps: ReadonlyMap<string, number> } | null = null;
    return (id: string) => (had?.id === id ? had : (had = { id, steps: withPhases(stepsFrom(id, links), parents) })).steps;
  }, [every, links]);
  const [tied, setTied] = useState<string | null>(null);
  const area = useRef<ComponentRef<typeof View>>(null);
  const [hand] = useState(() => new Hand(() => area.current as unknown as HTMLElement | null, { stepsOf, untied: () => setTied(null), look: { outline: c.planned, shadow: '', dims: true } }));

  // A row is worked out again only when something of its own has changed, and then only that row is drawn again: those in
  // sight at once, and the others a moment later, so that a bar in the hand doesn't wait for hundreds that nobody sees.
  const kept = useRef(new Map<string, { of: unknown[]; drawn: Drawn; said: string; row: ScheduleRow }>());
  const all = { ground, height, reading, path: layers.path, baseline: layers.baseline, faces, sayings: p.sayings };
  const shared = [ground, height, reading, layers.path, layers.baseline, faces, p.sayings, p.saidOf];
  const [nearest, furthest] = hand.rows(height, lane, 1);
  const spare = useRef(0);
  const [, again] = useReducer((n: number) => n + 1, 0);
  let left = spare.current;
  let behind = 0;
  const drawn = rows.map((at, i) => {
    const { id } = at.task;
    const row = pulling?.moved.get(id) ?? at;
    const says = pulling?.pull.id === id ? pulling.says : p.put === id ? p.daysSaid : null;
    const mine = [...shared, says, textOf(row)];
    const had = kept.current.get(id);
    if (had && had.of.every((x, i) => x === mine[i])) return had;
    if (had && (i < nearest || i > furthest) && had.of[0] === ground && had.of[1] === height && --left < 0) {
      behind += 1;
      return had;
    }
    const next = { of: mine, drawn: drawRow(row, says ? { ...all, sayings: typeof says === 'function' ? says : () => says } : all), said: p.saidOf(row), row };
    kept.current.set(id, next);
    return next;
  });
  const waiting = useRef(false);
  useEffect(() => {
    const goesOn = spare.current > 0;
    spare.current = 0;
    waiting.current = behind > 0;
    if (!behind || pulling) return;
    const wait = setTimeout(
      () => {
        spare.current = SLICE;
        again();
      },
      goesOn ? 0 : LATER,
    );
    return () => clearTimeout(wait);
  });
  useEffect(() => {
    const scroller = isWeb && (area.current as unknown as HTMLElement | null)?.closest<HTMLElement>('[role="region"]');
    return scroller ? hand.watch(scroller, () => waiting.current && again()) : undefined;
  }, [hand]);

  const at = new Map(rows.map((row, i) => [row.task.id, i]));
  // The links of what hangs on a bar in the hand are seen while it is moved, and a moment longer.
  const inHand = pulling?.told?.id ?? null;
  if (inHand && inHand !== tied) setTied(inHand);
  const ties = tiesOf({ from: isWeb ? tied : null, stepsOf, drawn: drawn.map((d) => d.drawn), at, links, height, seen: hand.rows(height, lane, 0.25) });
  const strings = stringsOf({ rows, drawn: drawn.map((d) => d.drawn), at, links, ties, layers, chosen: p.chosen, height, pulling: pulling?.pull ?? null });

  const order = useMemo(() => rows.map((row) => row.task.id), [rows]);
  const scale = `${zoom} ${room} ${pane} ${dir} ${height}`;
  const stood = useRef({ scale, reading, moved: '' });
  useLayoutEffect(() => {
    if (!isWeb) return;
    const was = stood.current;
    // Once it is let go, and when it is undone, the days go along the links it was moved by.
    const moved = pulling?.pull.id ?? was.moved;
    Object.assign(hand.page, { stepsOf, look: { outline: c.planned, shadow: appearance === 'dark' ? 'rgba(0,0,0,0.6)' : 'rgba(24,24,60,0.34)', dims: !firm } });
    hand.commit({
      drawn: new Map(drawn.map((d) => [d.row.task.id, d.drawn])),
      order,
      seen: hand.rows(height, lane),
      as: was.scale !== scale ? 'scale' : was.reading !== reading ? 'reading' : 'days',
      paper: { zero: ground.scale.at(0), per: ground.scale.per },
      lines: [ground.todayX, ...(ground.contractX === null ? [] : [ground.contractX])],
      moving: pulling !== null,
      speaks: !inHand,
      steps: stepsOf(moved),
      live: p.live,
      rtl,
      still,
    });
    stood.current = { scale, reading, moved };
  });
  usePulls(area, {
    hand,
    per: ground.scale.per,
    rtl,
    rowHeight: height,
    pane,
    foot: ANSWER * k,
    still,
    rowAt: (id, down) => rows[(at.get(id) ?? 0) + down]?.task.id ?? null,
    takes: (id, touch) => {
      const row = rows[at.get(id) ?? -1];
      if (!p.canEdit || !row || (touch && !p.chosen.has(id))) return null;
      return canPull(row.task) ? (byItsEnd(row.task, reading) ? 'ends' : 'moves') : fixedBy(row.task) ? 'fixed' : null;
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
        wash={washOver(row.task, today, reading)}
        changed={p.changed.has(row.task.id)}
        current={p.current === row.task.id || (p.current === null && i === 0) || (i === 0 && p.current !== null && !at.has(p.current))}
        rings={rings}
        faint={layers.path && !row.task.critical && !row.phase}
        pulls={p.canEdit && canPull(row.task)}
        onOpen={p.onOpen}
        onFold={p.onFold}
        onChoose={p.onChoose}
        onCurrent={p.onCurrent}
        onHold={p.canEdit ? p.onHold : undefined}
        naming={row.task.id === NEW_ROW ? p.naming : null}
        still={still}
      />
    );
  };

  // Beside today's word the contract's date says what it is, or stands alone where larger letters leave no room for more.
  const contractDay = p.contract && w.dueDays(p.contract);
  const clear = (words: string) => {
    const [mine, todays] = [words, w.axis.today].map((x) => faces.wide(x, 'small', '600'));
    return ground.contractX !== null && Math.abs(axisStart(ground.contractX, ground.width, mine!) + mine! / 2 - axisStart(ground.todayX, ground.width, todays!) - todays! / 2) > (mine! + todays!) / 2 + 12;
  };
  const said = contractDay ? [w.fill(w.axis.contract, { date: w.dueDays(p.contract!, true) }), w.fill(w.axis.contract, { date: contractDay }), contractDay].find(clear) : undefined;
  const axis = (
    <View style={[{ width: ground.width, height: head }, web({ overflowX: 'clip' })]}>
      <AxisWord x={ground.todayX} width={ground.width} wide={faces.wide(w.axis.today, 'small', '600')} top={7 * k} words={w.axis.today} tone="today" />
      {said && ground.contractX !== null ? (
        <AxisWord x={ground.contractX} width={ground.width} wide={faces.wide(said, 'small', '600')} top={7 * k} words={said} tone="ink" />
      ) : null}
      {ground.axis.names.map(({ x, day, year, room: wide }) => (
        <View key={day} aria-hidden {...mark({ lies: String(x) })} style={{ position: 'absolute', bottom: k, start: x, width: wide + 8 }}>
          <Words as="small" tone="mute" piece>
            {nameOfDay(day, year)}
          </Words>
        </View>
      ))}
    </View>
  );
  const corner = (
    <View style={{ height: '100%', width: pane, justifyContent: 'space-between', paddingTop: 7 * k, paddingBottom: k, backgroundColor: c.paper }}>
      <MarksKey of={keyOf(rows, reading, layers.baseline)} room={{ width: pane - 12, wide: (words) => faces.wide(words, 'small', '500') }} />
      <Words as="small" tone="mute">
        {w.task}
      </Words>
    </View>
  );
  const total = rows.length * height;
  // A link to a bar that is pulled past the paper's end is cut there, or the paper would slide on over nothing.
  const under = (
    <View aria-hidden pointerEvents="none" {...mark({ paper: '' })} style={[{ position: 'absolute', top: lane, start: 0, width: pane + ground.width, height: total }, web({ overflowX: 'clip' })]}>
      {reading === 'today' && ground.contractX !== null ? <Quiet from={ground.contractX} to={ground.width} pane={pane} above={lane} /> : null}
      {drawn.map(({ row: { task } }, i) => {
        const [chosen, wash] = [p.chosen.has(task.id), washOver(task, today, reading)];
        const band = { position: 'absolute', top: i * height, height, start: pane, end: 0 } as const;
        if (chosen || p.changed.has(task.id)) return <View key={task.id} style={{ ...band, backgroundColor: chosen ? c.fill : washes.on(c.quiet, wash) }} />;
        return wash ? <View key={task.id} {...mark({ wash })} style={{ ...band, backgroundColor: washes.tint(wash) }} /> : null;
      })}
      {ground.axis.lines.map(({ x, faint }, i) => (
        <View key={i} {...mark({ lies: String(x) })} style={{ position: 'absolute', top: -lane, bottom: 0, start: pane + x, width: 1, backgroundColor: c.hair, opacity: faint ? 0.5 : 1 }} />
      ))}
      {ties.length ? (
        <View style={{ position: 'absolute', top: 0, start: pane }}>
          <Ties of={ties} />
        </View>
      ) : null}
      {strings.length ? (
        <View {...mark({ lies: `0 ${ground.width}` })} style={{ position: 'absolute', top: 0, start: pane, width: ground.width, height: total, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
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
    // Its width is known before it is seen, so the days are drawn once, on their own scale.
    <Measured onSize={(size) => setRoom(size.width)} style={{ flex: 1, minHeight: 0, direction: dir }}>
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
        inSight={naming ? NEW_ROW : null}
        least={p.canEdit ? ANSWER * k : 0}
      />
      <HandStyle raised={c.raised} still={still} />
      {isWeb && pulling?.told ? <DateBubble key={pulling.told.id} told={pulling.told} faces={faces} bubble={hand.bubble} /> : null}
    </Measured>
  );
}

type Tone = 'today' | 'ink';

/** Where a word on the axis begins: over its day, and never past either end. */
const axisStart = (x: number, width: number, wide: number) => Math.min(Math.max(0, x - wide / 2 - 6), width - wide - 12);

/** The ground past the contract's day. It goes on past the paper's end, where it is cut, so that none of it is missing while the paper takes another scale. */
function Quiet({ from, to, pane, above }: { from: number; to: number; pane: number; above: number }) {
  const { c } = useLook();
  const width = 2 * (to - from);
  return <View {...mark({ lies: `${from} ${from + width}` })} style={{ position: 'absolute', top: -above, bottom: 0, start: pane + from, width, backgroundColor: c.quiet }} />;
}

/** A word on the axis over its own line, kept inside the drawing. */
function AxisWord({ x, width, wide, top, words, tone }: { x: number; width: number; wide: number; top: number; words: string; tone: Tone }) {
  return (
    <View aria-hidden {...mark({ lies: String(x) })} style={{ position: 'absolute', top, start: axisStart(x, width, wide), width: wide + 12 }}>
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
  /** Those that are drawn as ties meanwhile. */
  ties: readonly Tie[];
  layers: TimelineProps['layers'];
  chosen: ReadonlySet<string>;
  height: number;
  pulling: Pull | null;
}

/** What waits for what: every link, the critical ones, or those of the chosen rows. Links alike are drawn as one line. */
function stringsOf({ rows, drawn, at, links, ties, layers, chosen, height, pulling }: StringsOf): Shape[] {
  const some = layers.links || layers.path || chosen.size > 0;
  const lit = layers.path || chosen.size > 0;
  const all: Shape[] = [];
  const string = (from: number, to: number, type: 'FS' | 'SS' | 'FF' | 'SF', look: { line: 'ink' | 'planned'; width: number }) => {
    const put = (i: number) => ({ ...drawn[i]!.marks.ends, y: i * height + height / 2 });
    all.push(...ganttLink(put(from), put(to), type, height, look));
  };
  if (some) {
    const apart = new Set(ties.map((tie) => tie.id));
    for (const link of links) {
      if (apart.has(link.id)) continue;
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

interface TiesOf extends Pick<StringsOf, 'drawn' | 'at' | 'links' | 'height'> {
  /** The task whose bar is in the hand. */
  from: string | null;
  stepsOf: (id: string) => ReadonlyMap<string, number>;
  seen: readonly [first: number, last: number];
}

/** The links along which the bar in the hand takes others with it, where they pass through what is in sight. */
function tiesOf({ from, stepsOf, drawn, at, links, height, seen: [first, last] }: TiesOf): readonly Tie[] {
  if (!from) return NO_TIES;
  const steps = stepsOf(from);
  return links.flatMap(({ id, predecessorId, successorId, type }) => {
    const [step, a, b] = [steps.get(predecessorId), at.get(predecessorId), at.get(successorId)];
    if (step === undefined || a === undefined || b === undefined || Math.max(a, b) < first || Math.min(a, b) > last) return [];
    const put = (i: number) => ({ ...drawn[i]!.marks.ends, y: i * height + height / 2 });
    return [{ id, to: successorId, end: type[1] === 'F' ? 'to' : 'from', step, type, at: ganttTie(put(a), put(b), type) }];
  });
}
