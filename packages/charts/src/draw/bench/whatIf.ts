import { contractDay, diamond, spanBar } from '../marks';
import { across, box, dashes, dayScale, down, type DayScale, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';
import { monthKey } from '../work/room';
import { ganttAxis } from './gantt';

/**
 * What a change does to dates, in three drawings on one grammar (docs/ui/pages/workbench.md section 7): a tick is the
 * contract's date, dots are where the plan as it is lands, four corners are where the change lands, red once that is
 * after its date. `layTry` is the change itself, with the handle that sets it; `layLanding` one contract date;
 * `layLane` one option's end against the contract's.
 */

/** A length of work or of money. `to` is where it ends, so a day of work is one long. */
export interface TryBar {
  /** As the change has it, as the plan has it, or a stretch where nobody works. */
  kind: 'now' | 'was' | 'off';
  from: number;
  to: number;
  /** How far it has happened. */
  done?: number;
}

export interface TryRow {
  id: string;
  bars: readonly TryBar[];
  /** Something that arrives on a day, and the day it was needed. */
  arrives?: { at: number; needed: number | null };
  /** Where its words stand: after its marks while they have room there, else under them, or over them where a line leaves downward. */
  said: 'beside' | 'under';
}

/** What a hand takes hold of, and how far it goes. */
export interface TryHold {
  id: string;
  row: string;
  from: number;
  to: number;
  at: number;
  /** It hangs outside its day, before it or after it, where two handles would stand on each other. */
  aside?: -1 | 1;
}

export interface TryData {
  from: number;
  to: number;
  /** Nothing where the drawing isn't of days. */
  today: number | null;
  rows: readonly TryRow[];
  holds: readonly TryHold[];
  /** The start of a row's work hangs on a handle. */
  tie: { hold: string; row: string } | null;
  /** A day that stands through every row, named at its top: go-live. */
  line: number | null;
  nameWidth: (day: number, year: boolean) => number;
}

export interface TryLayout {
  height: number;
  under: Shape[];
  over: Shape[];
  /** `today`, `month:<day>`, `line`, and `row:<id>` for what a row says. */
  places: WorkPlace[];
  holds: { id: string; y: number; from: number; to: number; at: number }[];
}

const BAR = 11;
const LINE = 1.75;
const APART = 46;
const THUMB = 14;
const BESIDE = 22;
/** What stays free between a line and the words beside it. */
const CLEAR = 5;
const DOTS = '1.5 3.5';

const outlined = (from: number, to: number, y: number, look: Pick<Shape, 'line' | 'dash'> & { width?: number }): Shape => {
  const { width = LINE, ...rest } = look;
  const w = Math.max(to - from, 3);
  return { d: box(from + width / 2, y - BAR / 2 + width / 2, w - width, BAR - width, BAR / 2), width, ...rest };
};

/** Slanting lines over days nobody works. */
function off(from: number, to: number, y: number): Shape[] {
  const [h, step] = [BAR + 9, 6];
  const [top, foot, w] = [y - h / 2, y + h / 2, Math.max(to - from, 3)];
  let d = '';
  for (let c = step; c < w + h; c += step) d += `M${(from + Math.max(0, c - h)).toFixed(1)} ${(foot - Math.min(c, h)).toFixed(1)}L${(from + Math.min(c, w)).toFixed(1)} ${(foot - Math.max(0, c - w)).toFixed(1)}`;
  return [{ d: box(from, top, w, h, 3), fill: 'ground', line: 'ink', width: LINE }, ...(d ? [{ d, line: 'ink' as const, width: 1, opacity: 0.55 }] : [])];
}

/** The handle's day tied to the work that starts there. */
function tied(from: number, y1: number, to: number, y2: number): Shape {
  const end = to + 6;
  return { d: `M${from.toFixed(1)} ${y1}C${from.toFixed(1)} ${(y1 + (y2 - y1) * 0.7).toFixed(1)} ${end.toFixed(1)} ${(y1 + (y2 - y1) * 0.45).toFixed(1)} ${end.toFixed(1)} ${(y2 - BAR / 2).toFixed(1)}`, line: 'ink', width: 1.5 };
}

/** The change as it is tried: the work it is about on its days, over where the plan has it, and the handle on it. */
export function layTry(room: WorkRoom, data: TryData): TryLayout {
  const { width, small, sizeOf } = room;
  const scale = dayScale(data.from, data.to, 2, width - 2);
  const under: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];
  const dated = data.today !== null;
  const top = dated ? small * 2 : 0;
  const wide = (key: string, or: number) => sizeOf(key)?.width ?? or;
  /** Words at the middle of a line, kept within the drawing. */
  const mid = (key: string, x: number, or: number) => Math.min(Math.max(x, wide(key, or) / 2), width - wide(key, or) / 2);

  const at = new Map<string, number>();
  /** Where what each row says stands. */
  const said: { from: number; to: number; top: number; foot: number }[] = [];
  let foot = top;
  data.rows.forEach((row, i) => {
    const words = sizeOf(`row:${row.id}`) ?? { width: width * 0.5, height: small * 2 };
    const reach = Math.max(0, ...row.bars.map((bar) => scale.at(bar.to)), row.arrives ? scale.at(Math.max(row.arrives.at, row.arrives.needed ?? 0)) + 8 : 0);
    const beside = row.said === 'beside' && reach + BESIDE + words.width <= width;
    // Under a handle that its line leaves, its words stand after that line, or over the handle where they would lie across it.
    const from = Math.min(...row.bars.filter(({ kind }) => kind !== 'was').map((bar) => scale.at(bar.from)), ...(row.arrives ? [scale.at(row.arrives.at)] : []), width);
    const start = Math.max(0, Math.min(from + (from > 2 ? 8 : 0), width - words.width));
    const hung = data.holds.find(({ id, row: of }) => id === data.tie?.hold && of === row.id);
    const over = !beside && !!hung && start < scale.at(hung.at) + 6 && start + words.width > scale.at(hung.at);
    const high = beside ? Math.max(words.height / 2, THUMB) : over ? THUMB + words.height : THUMB;
    const before = i ? at.get(data.rows[i - 1]!.id)! + APART : 0;
    const y = Math.max(before, foot + (i ? 16 : 4) + high);
    at.set(row.id, y);
    const [s, head] = beside ? [reach + BESIDE, y - words.height / 2] : [start, over ? y - high : y + THUMB];
    places.push(beside ? { key: `row:${row.id}`, s, y, mid: true, w: width - s } : { key: `row:${row.id}`, s, y: head, w: width });
    said.push({ from: s - CLEAR, to: s + words.width + CLEAR, top: head, foot: head + words.height });
    foot = beside ? y + high : over ? y + THUMB : y + THUMB + words.height;
  });
  const height = foot + 4;
  /** A day down through every row. It leaves off over the words that lie across it, and goes on under them. */
  const through = (x: number, top: number): string => {
    let [d, y] = ['', top];
    for (const words of said) {
      if (x <= words.from || x >= words.to) continue;
      if (words.top - y > 1) d += down(x, y, words.top);
      y = Math.max(y, words.foot);
    }
    return height - y > 4 ? d + down(x, y, height) : d;
  };

  if (dated) {
    const axis = ganttAxis(scale, data.from, data.to, false, data.nameWidth);
    under.push(...axis.lines.map(({ x }): Shape => ({ d: down(x, top, height), line: 'hair', width: 1 })));
    places.push(...axis.names.filter(({ day }) => day !== data.from).map(({ x, day, year, room: w }): WorkPlace => ({ key: monthKey(day, year), s: x, y: small, w, silent: true })));
    const now = scale.at(data.today!);
    over.push({ d: through(now, small), line: 'today', width: 2 });
    places.push({ key: 'today', s: mid('today', now, 40), a: 'mid', y: 0, w: width, silent: true });
  }
  if (data.line !== null) {
    const x = scale.at(data.line) + scale.per / 2;
    over.push({ d: through(x, dated ? small : 0), line: 'ink', width: 2 });
    places.push({ key: 'line', s: mid('line', x, 60), a: 'mid', y: 0, w: width, silent: true });
  }

  const holds = data.holds.map((hold) => {
    const by = (hold.aside ?? 0) * THUMB;
    return { id: hold.id, y: at.get(hold.row)!, from: scale.at(hold.from) + by, to: scale.at(hold.to) + by, at: scale.at(hold.at) + by };
  });
  if (data.tie) {
    const hold = holds.find(({ id }) => id === data.tie!.hold);
    const bar = data.rows.find(({ id }) => id === data.tie!.row)?.bars.find(({ kind }) => kind === 'now');
    const y = at.get(data.tie.row)!;
    // Where the work starts under the handle itself, the handle says it.
    if (hold && bar && (Math.abs(scale.at(bar.from) - hold.at) > 2 || data.today === null || hold.at > scale.at(data.today) + 2)) over.push(tied(hold.at, hold.y, scale.at(bar.from), y));
  }
  for (const row of data.rows) {
    const y = at.get(row.id)!;
    for (const bar of row.bars) {
      // What began before the drawing is cut at its edge.
      const [from, to] = [Math.max(0, scale.at(bar.from)), scale.at(bar.to)];
      if (bar.kind === 'was') under.push(outlined(from, to, y, { line: 'planned', width: 1.5, dash: DOTS }));
      else if (bar.kind === 'off') over.push(...off(from, to, y));
      else {
        const past = bar.done === undefined ? from : Math.min(scale.at(bar.done), to);
        over.push({ ...outlined(from, to, y, { line: 'ink' }), fill: 'ground' });
        if (past > from) over.push(spanBar(from, past, y, { height: BAR }));
      }
    }
    if (row.arrives) {
      const { at: day, needed } = row.arrives;
      const x = scale.at(day);
      if (data.today !== null && x > scale.at(data.today)) under.push({ d: across(scale.at(data.today), x, y), line: 'planned', width: 1.5, dash: DOTS });
      if (needed !== null && Math.abs(scale.at(needed) - x) > THUMB) under.push(...diamond('left', scale.at(needed), y, { r: 5 }));
    }
  }
  return { height, under, over, places, holds };
}

/** An arrow from where something was to where it is now, clear of both marks. */
function arrow(from: number, to: number, y: number): Shape[] {
  const way = to > from ? 1 : -1;
  const [a, b] = [from + way * 9, to - way * 10];
  if ((b - a) * way < 5) return [];
  return [
    { d: across(Math.min(a, b), Math.max(a, b), y), line: 'planned', width: 1.5 },
    { d: `M${(b - way * 5).toFixed(1)} ${y - 4}L${b.toFixed(1)} ${y}L${(b - way * 5).toFixed(1)} ${y + 4}`, line: 'planned', width: 1.5, round: true },
  ];
}

export interface LandingData {
  from: number;
  to: number;
  today: number;
  /** The contract's days for it: one, or two while nobody has settled them. */
  dues: readonly number[];
  /** Where it lands, and where it lands in the plan as it is. */
  now: number;
  was: number;
  /** It was handed over and waits for its party, so nothing about it is late or still expected. */
  delivered?: boolean;
}

/** The scale every contract date shares, and where its months stand. */
export function landingAxis(width: number, { from, to }: Pick<LandingData, 'from' | 'to'>, nameWidth: (day: number, year: boolean) => number) {
  const scale = dayScale(from, to, 8, width - 8);
  const { lines, names } = ganttAxis(scale, from, to, false, nameWidth);
  return { scale, lines, names: names.filter(({ day, year }) => day !== from || nameWidth(day, year) < 30 * scale.per) };
}

/** One contract date: its own tick, taller than any mark on it, and the move from where the plan lands to where the change does. */
export function layLanding(width: number, height: number, data: LandingData): { under: Shape[]; over: Shape[] } {
  const { scale, lines } = landingAxis(width, data, () => 0);
  const y = height / 2;
  const middle = (day: number) => scale.at(day) + scale.per / 2;
  const [now, was] = [middle(data.now), middle(data.was)];
  const late = !data.delivered && data.dues.length > 0 && data.now > data.dues[0]!;
  return {
    under: lines.map(({ x }): Shape => ({ d: down(x, 0, height), line: 'hair', width: 1 })),
    over: [
      { d: down(scale.at(data.today), 0, height), line: 'today', width: 2 },
      ...(data.now === data.was ? [] : [...arrow(was, now, y), ...diamond('left', was, y, { r: 5 })]),
      ...data.dues.map((day) => contractDay(middle(day), y, 10)),
      ...diamond(data.delivered ? 'promised' : 'forecast', now, y, { r: 6, tone: late ? 'late' : 'ink' }),
    ],
  };
}

export interface LaneData {
  from: number;
  to: number;
  /** The contract's day, which runs through every lane. */
  contract: number | null;
  /** The end if the rest goes to plan, and at the pace so far. */
  ends: { plan: number; pace: number | null };
  /** The same two in the plan as it is, where the change moves them. */
  was: { plan: number; pace: number | null } | null;
}

export interface LaneLayout {
  height: number;
  shapes: Shape[];
  /** `plan` and `pace`. */
  places: WorkPlace[];
}

/** One option: its two ends on the scale every option shares. Between them is what nobody can say yet, so it is dashed. */
export function layLane({ width, small, sizeOf }: Pick<WorkRoom, 'width' | 'small' | 'sizeOf'>, data: LaneData): LaneLayout {
  const scale = laneScale(width, data);
  const middle = (day: number) => scale.at(day) + scale.per / 2;
  const y = 20;
  const { plan, pace } = data.ends;
  const contract = data.contract === null ? null : middle(data.contract);
  const [a, b] = [middle(plan), pace === null ? null : middle(pace)];
  const past = (day: number) => data.contract !== null && day > data.contract;
  const keys = b === null ? ['plan'] : ['plan', 'pace'];
  const sizes = keys.map((key) => sizeOf(key) ?? { width: 60, height: small });
  const height = y + 12 + Math.max(...sizes.map((size) => size.height)) + 8;
  const line = (from: number, to: number, tone: 'ink' | 'late') => (to - from < 6 ? [] : dashes(from, to, y, [6, 5], { line: tone, width: 2.5 }));
  const between = b === null ? [] : contract === null || a >= contract ? line(a + 9, b - 9, contract === null ? 'ink' : 'late') : b <= contract ? line(a + 9, b - 9, 'ink') : [...line(a + 9, contract - 3, 'ink'), ...line(contract + 3, b - 9, 'late')];
  const moved = data.was && (data.was.plan !== plan || data.was.pace !== pace) ? [data.was.plan, data.was.pace].filter((day): day is number => day !== null) : [];

  // Each date is said under its own mark. Two that would touch part from each other, as far as the drawing's edges let them.
  const xs = [a, ...(b === null ? [] : [b])];
  const half = (i: number) => sizes[i]!.width / 2;
  const kept = (x: number, i: number) => Math.min(Math.max(x, half(i)), width - half(i));
  // The contract's line runs beside a date's words, never behind them.
  const clear = (x: number, i: number) => (contract === null || Math.abs(x - contract) > half(i) + 6 ? x : x >= contract ? contract + half(i) + 7 : contract - half(i) - 7);
  const put = xs.map((x, i) => kept(clear(kept(x, i), i), i));
  if (put.length === 2) {
    const [first, last] = put[0]! <= put[1]! ? [0, 1] : [1, 0];
    const need = half(0) + half(1) + 14 - (put[last]! - put[first]!);
    if (need > 0) {
      put[first] = Math.max(half(first), put[first]! - need / 2);
      put[last] = Math.min(width - half(last), Math.max(put[last]!, put[first]! + half(0) + half(1) + 14));
      put[first] = Math.min(put[first]!, put[last]! - half(0) - half(1) - 14);
    }
  }
  return {
    height,
    shapes: [
      ...between,
      ...moved.flatMap((day) => diamond('left', middle(day), y, { r: 5 })),
      ...diamond('forecast', a, y, { r: 7, tone: past(plan) ? 'late' : 'ink' }),
      ...(b === null ? [] : diamond('forecast', b, y, { r: 7, tone: past(pace!) ? 'late' : 'ink' })),
    ],
    places: keys.map((key, i): WorkPlace => ({ key, s: put[i]!, a: 'mid', y: y + 12, w: width })),
  };
}

export const laneScale = (width: number, { from, to }: Pick<LaneData, 'from' | 'to'>): DayScale => dayScale(from, to, 0, width);

/** What runs through every lane from its head to the last: where the months begin, and the contract's own day. */
export function laneLines(width: number, data: Pick<LaneData, 'from' | 'to' | 'contract'>): { months: number[]; contract: number | null } {
  const scale = laneScale(width, data);
  return { months: ganttAxis(scale, data.from, data.to, false, () => 0).lines.map(({ x }) => x), contract: data.contract === null ? null : scale.at(data.contract) + scale.per / 2 };
}

/** The head over the lanes: the contract's own day in words, and the months that keep clear of them. */
export function laneHead({ width, small, sizeOf }: Pick<WorkRoom, 'width' | 'small' | 'sizeOf'>, data: Pick<LaneData, 'from' | 'to' | 'contract'>, nameWidth: (day: number, year: boolean) => number): { height: number; places: WorkPlace[] } {
  const scale = laneScale(width, data);
  const { names } = ganttAxis(scale, data.from, data.to, false, nameWidth);
  const contract = data.contract === null ? null : scale.at(data.contract) + scale.per / 2;
  const own = sizeOf('contract')?.width ?? 160;
  return {
    height: (contract === null ? 1 : 2) * small + 4,
    places: [
      ...(contract === null ? [] : [{ key: 'contract', s: Math.max(0, Math.min(contract - 4, width - own)), y: 0, w: width }]),
      ...names.filter(({ day }) => day !== data.from).map(({ x, day, year, room }): WorkPlace => ({ key: monthKey(day, year), s: x, y: contract === null ? 0 : small, w: room, silent: true })),
    ],
  };
}
