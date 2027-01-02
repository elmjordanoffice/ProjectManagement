import { memo, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dayScale, ganttMarks, ganttRange, monthStarts, namedMonths, yearsSaid, type DayScale, type GanttReading, type Shape } from '@almodeer/charts';
import { ownDay, type SayPart, type ScheduleWords } from '@almodeer/i18n';
import type { Due } from '../kit/hand';
import { MarksKey } from '../drawings/Key';
import { Diamond, Face } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Act, Unfolds } from '../kit/parts';
import { begins } from '../kit/side';
import { Target } from '../kit/Target';
import { HEARD, Words } from '../kit/Words';
import { dayNumber, isoOf } from '../plan/scale';
import { sprintHref } from '../plan/sprintRows';
import { rowState, washOf, washOver, type Wash } from '../plan/todayState';
import { sprintLabel } from '../sprints/words';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { Measured } from '../ui/Measured';
import { CaretDownIcon, CaretRightIcon, DotsThreeIcon } from '../ui/icons';
import { domProps, isWeb, web } from '../ui/web';
import { mark } from './mark';
import type { Lane } from './SprintLane';
import { heightIn, linesIn, nameIn, Parts, runs, useFaces, type Faces } from './type';
import { RingMark } from './TimelineRow';
import { useWashes } from './wash';
import { askedOf, byDate, daysOf, endedOn, endsLate, heardRow, keyOf, dueOf as owedOn, lateParts, type DateSection, type ScheduleRow } from './work';

interface PhoneProps {
  rows: readonly ScheduleRow[];
  today: string;
  reading: GanttReading;
  w: ScheduleWords;
  onOpen: (id: string) => void;
  /** The rows chosen, while several are being chosen: a press then chooses a row, and opens it at other times. */
  picks: ReadonlySet<string> | null;
  onChoose: (id: string, how: 'toggle') => void;
  /** On a project that runs sprints, a row's kind, its sprint and its size. */
  detailOf: ((row: ScheduleRow) => string | null) | null;
  /** A row in one sentence, as the timeline says it: its days, how it stands and whose it is. */
  saidOf: (row: ScheduleRow) => string;
  /** The rows that would stand on other days, while one is held. They say so where they are, and take their order once it is let go. */
  moved: ReadonlyMap<string, ScheduleRow>;
}

const DOT: SayPart = { words: ' · ', tone: 'mute' };
const quiet = (words: string): SayPart => ({ words, tone: 'mute' });
const ink = (words: string, weight?: '500' | '600'): SayPart => ({ words, tone: 'ink', ...(weight ? { weight } : {}) });
const bad = (words: string): SayPart => ({ words, tone: 'lateInk', weight: '600' });

/** The line of a row that says its kind, its sprint and its size, where it has one. */
const lineOf = (detail: string | null | undefined): SayPart[][] => (detail ? [[quiet(detail)]] : []);

const dueOf = (row: ScheduleRow, w: ScheduleWords): string | null => {
  const due = owedOn(row.task);
  return due && w.dueDays(due);
};

const dueToday = (task: ScheduleRow['task'], today: string) => rowState(task, today) === 'dueToday';

/* ---------------------------------------------------------------- by date */

/** What a row says under its name, a line for each: what it waits for is long enough that who has it takes a line alone. */
function noteOf(row: ScheduleRow, section: DateSection['id'], { reading, today, w }: Pick<PhoneProps, 'reading' | 'today' | 'w'>): SayPart[][] {
  const { task } = row;
  // A name stays whole on its line.
  const who = quiet(row.owners.length ? w.names(row.owners, row.owners.length > 1).replaceAll(' ', row.owners.length > 1 ? ' ' : '\u00A0') : w.phone.nobody);
  const due = dueOf(row, w);
  const waits = row.waits.length > 0;
  if (section === 'done') return [[who]];
  if (task.delivered) return [[ink(w.delivered(task.delivered, row.party))]];
  const past = endsLate(row, reading, w);
  if (task.late && !past) return waits ? [lateParts(row, today, w), [who]] : [[...lateParts(row, today, w), DOT, who]];
  const end = ink(w.fill(w.to, { date: w.day(daysOf(row, reading)[1]) }));
  if (section === 'waiting' && past) return [[ink(w.because(row.waits, true))], [end, quiet(w.comma), bad(past)], [who]];
  if (section === 'waiting') return [[ink(w.because(row.waits, true)), ...(due ? [ink(`${w.comma}${w.fill(w.due, { date: due })}`)] : [])], [who]];
  if (section === 'progress') return [[...(past ? [bad(past), DOT] : []), ...(reading === 'plan' && rowState(task, today) === 'behind' ? [ink(w.behind), DOT] : []), ink(w.share(task.percentComplete)), DOT, who]];
  if (task.milestone) {
    if (past) return [[bad(past), ...(due ? [quiet(`${w.comma}${w.fill(w.due, { date: due })}`)] : [])]];
    if (task.unlinked) return [[ink(w.unlinked), ...(due ? [quiet(`${w.comma}${w.fill(w.due, { date: due })}`)] : [])]];
    return [[reading === 'plan' && dueToday(task, today) ? ink(w.dueToday) : due ? quiet(w.fill(w.dueStart, { date: due })) : who]];
  }
  if (past || due) return [[end, ink(w.comma), past ? bad(past) : ink(w.fill(w.due, { date: due! }))], [who]];
  return [[end, DOT, who]];
}

/** Room for a ring before a row while several are being chosen. */
const PICK = 32;

const written = (line: readonly SayPart[]) => line.map(({ words }) => words).join('');

/** The parts of a row, each on lines of its own, as high as they come out in its width. */
const heightOf = (faces: Faces, lines: readonly (readonly SayPart[])[], room: number) => lines.reduce((sum, line) => sum + heightIn(faces, written(line), 'note', '400', room), 0);

/** What lies under a row goes from one side of the screen to the other, and its words stay in line with the page's. */
function useReach(): { row: ViewStyle; within: ViewStyle } {
  const { start, end } = useLook().columns;
  return { row: { marginStart: -start, marginEnd: -end }, within: { paddingStart: start, paddingEnd: end } };
}

/** A row far from the window isn't drawn. It keeps the room it will take, so that a row that is gone to stays where it came. */
const unseen = (height: number) => web({ contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.round(height)}px` });

/**
 * A row's whole width is pressed: it opens, or is chosen while several are being chosen. A row whose drawing says more than its
 * words, `said`, is heard with both: `lines` are the words it shows beside its name. On the web they stand inside it, so that
 * whoever speaks to their phone can press what they read. `inner` is how its parts stand to each other.
 */
function Press({ row, picked, said, lines, inner, w, onOpen, onChoose, children, style }: { row: ScheduleRow; picked: boolean | null; said: string | null; lines: readonly string[]; inner?: ViewStyle; w: ScheduleWords; onOpen: (id: string) => void; onChoose: PhoneProps['onChoose']; children: ReactNode } & Pick<ComponentProps<typeof Target>, 'style'>) {
  const { id, name } = row.task;
  const heard = said === null ? null : heardRow(picked === null ? name : w.named(w.choose, name), lines, said);
  const how = { 'aria-label': isWeb ? undefined : (heard ?? undefined), ...mark({ row: id }), ring: 'inside' as const, style };
  const parts = (
    <>
      {heard && isWeb ? <Text style={HEARD}>{heard}</Text> : null}
      <View aria-hidden={heard ? true : undefined} style={inner}>
        {children}
      </View>
    </>
  );
  return picked === null ? (
    <Target to={{ onPress: () => onOpen(id) }} {...how}>
      {parts}
    </Target>
  ) : (
    <Target to={{ onPress: () => onChoose(id, 'toggle') }} role="checkbox" aria-checked={picked} {...how}>
      {parts}
    </Target>
  );
}

/** Letters this large leave no room beside a name: what stood there goes under it, and the name takes the lines it needs. */
const BIG = 1.4;

const DayRow = memo(function DayRow({ row, wash, picked, said, on, what, note, first, late, day, column, wide, w, faces, big, onOpen, onChoose }: { row: ScheduleRow; picked: boolean | null; said: string | null; on: string; what: DateSection['rows'][number]['what']; note: SayPart[][]; wash: Wash | null; first: boolean; late: boolean; day: 'met' | 'promised' | 'late' | 'forecast'; /** What the days take, the longest of them whole. */ column: number; wide: number; w: ScheduleWords; faces: Faces; big: boolean; onOpen: (id: string) => void; onChoose: PhoneProps['onChoose'] }) {
  const { c, scale, locale, columns } = useLook();
  const washes = useWashes();
  const reach = useReach();
  const { task } = row;
  const [owner] = row.owners;
  const room = wide - (big ? 0 : column + 12 + 44 + (picked === null ? 0 : PICK));
  const name = nameIn(faces, task.name, 'note', '600', room, big ? Infinity : 2);
  const line = (locale === 'ar' ? 24 : 21) * scale;
  const words = linesIn(name.shown, room, (text) => faces.wide(text, 'note', '600')) * line + heightOf(faces, note, room);
  return (
    <View role="listitem" style={[reach.row, unseen(Math.max(60, 22 + words + (big ? line + 2 : 0)))]}>
      <Press
        row={row}
        picked={picked}
        said={said}
        lines={[[w.day(on), task.milestone || what === 'delivered' ? null : w.phone[what]].filter(Boolean).join(' '), ...note.map(written)]}
        inner={{ flexDirection: big ? 'column' : 'row', gap: big ? 2 : 12 }}
        w={w}
        onOpen={onOpen}
        onChoose={onChoose}
        style={({ hovered }) => ({ ...reach.within, paddingTop: first ? 11 : 12, paddingBottom: 11, minHeight: 60, backgroundColor: picked ? c.fill : wash ? washes.on(hovered ? c.quiet : c.paper, wash) : hovered ? c.hover : undefined })}
      >
        {picked === null ? null : (
          <View style={{ width: PICK - 12, height: line, justifyContent: 'center' }}>
            <RingMark on={picked} />
          </View>
        )}
        <View style={big ? { flexDirection: 'row', alignItems: 'center', gap: 10 } : { width: column }}>
          <Text style={{ ...faces.of('note', '600', locale), lineHeight: line, color: late ? c.lateInk : c.ink, fontVariant: ['tabular-nums'], ...web({ whiteSpace: 'nowrap' }) }}>{runs(faces, w.day(on), 'note', '600')}</Text>
          {task.milestone ? (
            <View style={{ marginTop: big ? 0 : 3 }}>
              <Diamond state={day === 'late' ? 'forecast' : day} {...(day === 'late' ? { tone: 'late' as const } : {})} />
            </View>
          ) : (
            <Text style={{ ...faces.of('small', '400', locale), color: c.mute }}>{what === 'delivered' ? null : runs(faces, w.phone[what], 'small', '400')}</Text>
          )}
        </View>
        <View style={{ flex: big ? undefined : 1, minWidth: 0 }}>
          <Text {...domProps({ dir: name.script === 'ar' ? 'rtl' : 'ltr', lang: name.script })} style={{ ...faces.of('note', '600', name.script), lineHeight: line, color: c.ink, textAlign: begins(faces.dir === 'rtl') }}>
            {name.shown}
          </Text>
          {note.map((line, i) => (
            <Parts key={i} of={line} faces={faces} />
          ))}
        </View>
        {big ? null : <View style={{ width: 32 }}>{owner ? <Face initials={initialsOf(owner)} side={row.sides[0]} size="small" /> : <Face size="small" />}</View>}
      </Press>
      {first ? null : <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: columns.start, end: columns.end, height: 1, backgroundColor: c.hair }} />}
    </View>
  );
});

/** What comes first, first: the day of each thing, then its name, then what a person must know of it. */
export function ByDate(p: PhoneProps) {
  const { rows, reading, today, w } = p;
  const faces = useFaces();
  const { scale, locale } = useLook();
  const [wide, setWide] = useState(0);
  const [doneOpen, setDoneOpen] = useState(false);
  const sections = useMemo(() => byDate(rows, reading, today), [rows, reading, today]);
  const column = useMemo(() => {
    const days = new Set(sections.flatMap((section) => section.rows.map(({ on }) => w.day(on))));
    return Math.ceil(Math.max((locale === 'ar' ? 68 : 52) * scale, ...[...days].map((day) => faces.wide(day, 'note', '600')))) + 1;
  }, [sections, faces, w, locale, scale]);
  const title = (section: DateSection) => {
    if (section.month) return section.month.slice(0, 4) === today.slice(0, 4) ? w.wholeMonth(section.month) : `${w.wholeMonth(section.month)} ${section.month.slice(0, 4)}`;
    return { late: w.phone.late, toStart: w.phone.toStart, waiting: w.state.waiting, progress: w.phone.progress }[section.id as 'late'] ?? '';
  };
  return (
    <Measured onSize={(size) => setWide(size.width)}>
      {wide
        ? sections.map((section, i) => {
            const past = section.id === 'done';
            return (
              <View key={section.id} style={{ marginTop: i ? 24 : 20 }}>
                {past ? (
                  <Act onPress={() => setDoneOpen(!doneOpen)} opens={{ id: 'schedule-done', open: doneOpen }}>
                    {w.count(w.phone.doneCount, section.rows.length)}
                  </Act>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Words as="name" heading={2}>
                      {title(section)}
                    </Words>
                    {section.month ? null : (
                      <Words as="note" tone={section.id === 'late' ? 'lateInk' : 'mute'} figures>
                        {String(section.rows.length)}
                      </Words>
                    )}
                  </View>
                )}
                <Unfolds open={!past || doneOpen} role="list" id={past ? 'schedule-done' : undefined} style={{ marginTop: washOf(section.rows[0]!.row.task, today) ? 6 : 0 }}>
                  {section.rows.map((at, n) => {
                    const other = p.moved.get(at.row.task.id);
                    const its = other ? byDate([other], reading, today)[0]! : section;
                    const { row, on, what } = other ? its.rows[0]! : at;
                    const over = reading === 'today' && !!endsLate(row, reading, w);
                    return (
                      <DayRow
                        key={row.task.id}
                        row={row}
                        wash={washOf(row.task, today)}
                        picked={p.picks ? p.picks.has(row.task.id) : null}
                        said={p.picks ? p.saidOf(row) : null}
                        on={on}
                        what={what}
                        note={[...noteOf(row, its.id, p), ...lineOf(p.detailOf?.(row))]}
                        first={n === 0}
                        late={its.id === 'late'}
                        day={past ? 'met' : over ? 'late' : reading === 'today' && !row.task.delivered && row.task.expected !== null ? 'forecast' : 'promised'}
                        column={column}
                        wide={wide}
                        w={w}
                        faces={faces}
                        big={scale >= BIG}
                        onOpen={p.onOpen}
                        onChoose={p.onChoose}
                      />
                    );
                  })}
                </Unfolds>
              </View>
            );
          })
        : null}
    </Measured>
  );
}

/* ---------------------------------------------------------------- by phase */

const LANE = 18;

function Strokes({ of, width, height, ground }: { of: readonly Shape[]; width: number; height: number; /** What it lies on, which a hollow mark shows. */ ground: string }) {
  const { c, rtl } = useLook();
  return (
    <View aria-hidden pointerEvents="none" style={{ width, height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {of.map(({ d, fill, line, width: thick, dash, round }, i) => (
          <Path key={i} d={d} fill={fill ? (fill === 'ground' ? ground : c[fill]) : 'none'} stroke={line ? c[line] : undefined} strokeWidth={line ? thick : undefined} strokeDasharray={dash} strokeLinecap={round ? 'round' : 'butt'} strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

const upright = (x: number, height: number, line: 'ink' | 'today', width: number, from = 0): Shape => ({ d: `M${x} ${from}V${height}`, line, width });

/** The day a lane ends, at its end; and what must be known about it under its name. */
function laneSays(row: ScheduleRow, { reading, today, w }: Pick<PhoneProps, 'reading' | 'today' | 'w'>): { end: string | null; under: SayPart[] } {
  const { task } = row;
  const to = daysOf(row, reading)[1];
  const past = endsLate(row, reading, w);
  const due = dueOf(row, w);
  if (endedOn(task)) return { end: w.fill(w.state.doneOn, { date: w.day(to) }), under: [] };
  if (task.delivered) return { end: null, under: [ink(w.delivered(task.delivered, row.party))] };
  const asked = reading === 'plan' ? askedOf(task, today, w) : null;
  if (past) return { end: null, under: [ink(w.day(to), '600'), ink(w.comma), bad(past), ...(asked ? [DOT, ink(asked)] : [])] };
  if (task.late) return { end: null, under: [...lateParts(row, today, w), ...(task.percentComplete ? [DOT, quiet(w.share(task.percentComplete, true))] : [])] };
  const by = due ? quiet(`${w.comma}${w.fill(w.due, { date: due })}`) : null;
  if (asked) return { end: w.day(to), under: [ink(asked), ...(by && !dueToday(task, today) ? [by] : [])] };
  if (by) return { end: null, under: [ink(w.day(to)), by] };
  return { end: w.day(to), under: [] };
}

const LaneRow = memo(function LaneRow({ row, wash, detail, picked, said, scale, contract, reading, today, w, faces, wide, onOpen, onChoose }: { row: ScheduleRow; detail: string | null; picked: boolean | null; said: string; scale: DayScale; contract: number | null; reading: GanttReading; today: string; wash: Wash | null; w: ScheduleWords; faces: Faces; wide: number; onOpen: (id: string) => void; onChoose: PhoneProps['onChoose'] }) {
  const { c, locale, scale: k } = useLook();
  const reach = useReach();
  const washes = useWashes();
  const ground = picked ? c.fill : washes.on(c.paper, wash);
  const big = k >= BIG;
  const { end, under } = laneSays(row, { reading, today, w });
  const marks = ganttMarks(row.work, scale, LANE / 2, { reading, today: dayNumber(today), reach: 8 });
  const lines = [...(contract === null ? [] : [upright(scale.at(contract + 1), LANE, 'ink', 1)]), { ...upright(scale.at(dayNumber(today)), LANE, 'today', 2), round: true }];
  const room = wide - (picked === null ? 0 : PICK) - (end && !big ? faces.wide(end, 'note', '400') + 14 : 0);
  const name = nameIn(faces, row.task.name, 'note', '500', room, big ? Infinity : 2);
  const more = [...(under.length ? [under] : []), ...(end && big ? [[quiet(end)]] : []), ...lineOf(detail)];
  return (
    <View role="listitem" style={[reach.row, unseen(18 + LANE + heightIn(faces, name.shown, 'note', '500', room) + heightOf(faces, more, wide))]}>
      <Press row={row} picked={picked} said={said} lines={[...(end && !big ? [end] : []), ...more.map(written)]} w={w} onOpen={onOpen} onChoose={onChoose} style={{ ...reach.within, paddingTop: 7, paddingBottom: 5, backgroundColor: ground }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          {picked === null ? null : (
            <View style={{ width: PICK - 12, height: 20, justifyContent: 'center' }}>
              <RingMark on={picked} />
            </View>
          )}
          <Text {...domProps({ dir: name.script === 'ar' ? 'rtl' : 'ltr', lang: name.script })} style={{ ...faces.of('note', '500', name.script), color: c.ink, flex: 1, textAlign: begins(faces.dir === 'rtl') }}>
            {name.shown}
          </Text>
          {end && !big ? <Text style={{ ...faces.of('note', '400', locale), color: c.mute }}>{runs(faces, end, 'note', '400')}</Text> : null}
        </View>
        {more.map((of, i) => (
          <Parts key={i} of={of} faces={faces} />
        ))}
        <View style={{ marginTop: 6 }}>
          <Strokes ground={ground} width={wide} height={LANE} of={lines} />
          <View {...mark({ marks: '' })} style={{ position: 'absolute', top: 0, start: 0 }}>
            <Strokes ground={ground} width={wide} height={LANE} of={[...marks.under, ...marks.over]} />
          </View>
        </View>
      </Press>
    </View>
  );
});

/** Every phase with its work on one scale, which stays in sight while the lanes pass under it. */
export function ByPhase(p: PhoneProps & { every: readonly ScheduleRow[]; contract: Due | null; lane: Lane | null; onFold: (id: string) => void }) {
  const { rows, every, contract, reading, today, w, lane } = p;
  const { c, scale: k } = useLook();
  const faces = useFaces();
  const [wide, setWide] = useState(0);
  const due = contract ? dayNumber(ownDay(contract)) : null;
  const [from, to] = useMemo(
    () => ganttRange([...every.flatMap(({ work }) => [work.from, work.to, ...(work.now ?? []), ...work.dues, ...(work.began ? [work.began] : []), ...(work.ended ? [work.ended] : []), ...(work.delivered ? [work.delivered] : [])]), ...(due === null ? [] : [due])], dayNumber(today)),
    [every, due, today],
  );
  const scale = useMemo(() => dayScale(from, to, 0, Math.max(1, wide)), [from, to, wide]);
  let head: ReactNode = null;
  if (wide) {
    const [top, height] = [24 * k, 44 * k];
    const t0 = scale.at(dayNumber(today));
    const c0 = due === null ? null : scale.at(due + 1);
    const said = contract ? w.dueDays(contract) : '';
    const apart = c0 === null || Math.abs(c0 - t0) > (faces.wide(said, 'small', '600') + faces.wide(w.axis.today, 'small', '600')) / 2 + 8;
    // A month in three has room for its name; with very large letters or a year to say, one in six or fewer.
    const widthOf = (day: number, year: boolean) => faces.wide(w.month(isoOf(day), year), 'small', '400');
    const quarters = monthStarts(from - 1, to - 1).filter((day) => Number(isoOf(day).slice(5, 7)) % 3 === 1);
    const months = namedMonths(quarters, scale.at, widthOf, (days) => yearsSaid([from, ...days]).slice(1)).filter((m) => m.x + m.w + 5 < wide);
    const lead = months[0] === undefined || months[0].x > widthOf(from, false) + 10 ? from : null;
    const over = (x: number, words: string, tone: 'today' | 'ink') => {
      const room = faces.wide(words, 'small', '600') + 6;
      return (
        <View aria-hidden style={{ position: 'absolute', top: 2 * k, start: Math.min(Math.max(0, x - room / 2), wide - room), width: room }}>
          <Words as="small" weight="600" tone={tone} align="center" piece>
            {words}
          </Words>
        </View>
      );
    };
    head = (
      <View style={[{ backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.hair, paddingTop: 4, zIndex: 5 }, web({ position: 'sticky', top: 56 })]}>
        <View style={{ height, width: wide }}>
          <Strokes ground={c.paper} width={wide} height={height} of={[...months.map(({ x }): Shape => ({ d: `M${x} ${top}V${height}`, line: 'hair', width: 1 })), ...(c0 === null ? [] : [upright(c0, height, 'ink', 1.5, top)]), upright(t0, height, 'today', 2, top)]} />
          {over(t0, w.axis.today, 'today')}
          {c0 !== null && apart ? over(c0, said, 'ink') : null}
          {[...(lead === null ? [] : [{ x: -5, on: lead, year: false }]), ...months].map(({ x, on, year }) => (
            <View key={on} aria-hidden style={{ position: 'absolute', bottom: 2, start: x + 5 }}>
              <Words as="small" tone="mute" piece>
                {w.month(isoOf(on), year)}
              </Words>
            </View>
          ))}
        </View>
      </View>
    );
  }
  const now = (row: ScheduleRow) => p.moved.get(row.task.id) ?? row;
  const groups: { phase: ScheduleRow | null; rows: ScheduleRow[] }[] = [];
  for (const row of rows) {
    if (row.phase) groups.push({ phase: row, rows: [] });
    else if (groups.length) groups.at(-1)!.rows.push(row);
    else groups.push({ phase: null, rows: [row] });
  }
  return (
    <Measured onSize={(size) => setWide(size.width)}>
      {/* The sprints are a list of days in words, so the days drawn begin after them. */}
      {lane?.sprints.length ? <SprintRows lane={lane} w={w} /> : null}
      <View style={{ paddingTop: 4, paddingBottom: 6 }}>
        <MarksKey of={keyOf(rows, reading, false)} />
      </View>
      {head}
      {wide
        ? groups.map(({ phase, rows: under }) => (
            <View key={phase?.task.id ?? 'none'} role="group" aria-label={phase?.task.name}>
              {phase ? <PhaseHead row={now(phase)} detail={p.detailOf?.(phase) ?? null} w={w} faces={faces} reading={reading} wide={wide} onFold={p.onFold} onOpen={p.onOpen} /> : null}
              {under.length ? (
                <View role="list" aria-label={phase ? undefined : w.byPhase} style={{ paddingBottom: 14 }}>
                  {under.map(now).map((row) => (
                    <LaneRow key={row.task.id} row={row} wash={washOver(row.task, today, reading)} detail={p.detailOf?.(row) ?? null} picked={p.picks ? p.picks.has(row.task.id) : null} said={p.saidOf(row)} scale={scale} contract={due} reading={reading} today={today} w={w} faces={faces} wide={wide} onOpen={p.onOpen} onChoose={p.onChoose} />
                  ))}
                </View>
              ) : null}
            </View>
          ))
        : null}
    </Measured>
  );
}

/** What the dots at the end of a phase take from its line: their button reaches into the page's margin, so that they end where the line does. */
const DOTS = 18;
const END = 44 - (44 - DOTS) / 2;

/** A phase over its lanes: its name folds it, and the dots at its end open what is known of it. One that holds nothing yet has only that to open. */
function PhaseHead({ row, detail, w, faces, reading, wide, onFold, onOpen }: { row: ScheduleRow; detail: string | null; w: ScheduleWords; faces: Faces; reading: GanttReading; wide: number; onFold: (id: string) => void; onOpen: (id: string) => void }) {
  const { c, scale } = useLook();
  const { work, task, phase } = row;
  const [from, to] = reading === 'today' && work.now ? work.now : [work.began ?? work.from, work.ended ?? work.to];
  const count = phase && phase.done ? w.phase(phase.done, phase.all) : '';
  const big = scale >= BIG;
  const name = nameIn(faces, task.name, 'note', '600', (wide - 28 - (row.holds ? END : 0) - (count ? faces.wide(count, 'note', '400') + 12 : 0)) / 1.15, big ? Infinity : 2);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1, borderColor: c.hair }}>
      <View role="heading" aria-level={2} style={{ flex: 1, minWidth: 0 }}>
        <Target to={{ onPress: () => (row.holds ? onFold(task.id) : onOpen(task.id)) }} ring="inside" aria-expanded={row.holds ? !row.folded : undefined} {...mark({ row: task.id })} style={{ paddingTop: 10, paddingBottom: 9, minHeight: 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 12 }}>{row.holds ? <Icon icon={row.folded ? CaretRightIcon : CaretDownIcon} weight="bold" directional={row.folded} size={12} color={c.mute} /> : null}</View>
            <View style={{ flex: 1 }}>
              <Words as="body" weight="600">
                {name.shown}
              </Words>
            </View>
            {count && !big ? (
              <Words as="note" tone="mute" piece>
                {count}
              </Words>
            ) : null}
          </View>
          <View style={{ paddingStart: 20 }}>
            {count && big ? (
              <Words as="note" tone="mute">
                {count}
              </Words>
            ) : null}
            <Words as="note" tone="mute">
              {w.between(isoOf(from), isoOf(to))}
            </Words>
            {detail ? (
              <Words as="note" tone="mute">
                {detail}
              </Words>
            ) : null}
          </View>
        </Target>
      </View>
      {row.holds ? (
        <Target to={{ onPress: () => onOpen(task.id) }} ring="inside" aria-label={w.named(w.openPhase, task.name)} style={{ width: 44, marginEnd: END - 44, alignItems: 'center', paddingTop: 10 + (24 * scale - DOTS) / 2 }}>
          <Icon icon={DotsThreeIcon} weight="bold" size={DOTS} color={c.mute} />
        </Target>
      ) : null}
    </View>
  );
}

/** The sprints of a project that runs them, each a way to its own page. */
function SprintRows({ lane, w }: { lane: Lane; w: ScheduleWords }) {
  const { c, locale } = useLook();
  return (
    <View style={{ paddingTop: 14, paddingBottom: 14 }}>
      <Words as="body" weight="600" heading={2}>
        {w.sprints.lane}
      </Words>
      <View role="list">
        {lane.sprints.map((s, i) => (
          <View key={s.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
            <Target to={{ href: sprintHref(s) }} ring="inside" style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flexShrink: 1 }}>
                <Words as="note" weight={s.state === 'active' ? '600' : '500'}>
                  {sprintLabel(locale, s)}
                </Words>
                <Words as="note" tone="mute">
                  {w.between(s.startsOn, s.endsOn)}
                </Words>
              </View>
              <Words as="note" tone={s.state === 'active' ? 'ink' : 'mute'}>
                {w.sprints.states[s.state === 'cancelled' ? 'closed' : s.state]}
              </Words>
            </Target>
          </View>
        ))}
      </View>
    </View>
  );
}
