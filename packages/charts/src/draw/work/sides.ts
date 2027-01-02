import { most } from '@almodeer/tokens';
import { estimateTextWidth } from '../../geometry';
import { diamond } from '../marks';
import { across, dayScale, down, type Shape } from '../shapes';
import { monthAxis, sizeIn, thin, todayMark, type WorkPlace, type WorkRoom } from './room';

/**
 * What two sides owe each other on one line of time: the reader's side above the line, the other's below it, each piece
 * at its date. Solid is done, an outline is a promise. Only what the reader's own side is late with is red. On a tablet
 * the line stands up with a side on each hand, and on a phone the two sides share one edge.
 */
export interface SidesRow {
  id: string;
  /** Owed by the reader's side. */
  mine: boolean;
  due: number;
  or: number | null;
  done: boolean;
  late: boolean;
  /** Its words on one line, as they stand beside its stem: what the form is chosen by, before anything is measured. */
  line: string;
}

export interface SidesData {
  today: number;
  /** The first day of the calendar. */
  from: number;
  rows: readonly SidesRow[];
  monthName: (day: number, year: boolean) => string;
}

export type SidesForm = 'lying' | 'facing' | 'standing';

export interface SidesLaid {
  form: SidesForm;
  height: number;
  under: Shape[];
  over: Shape[];
  places: WorkPlace[];
  /** How many rows are left for the list. */
  left: number;
}

const MARK = 6.5;
const TWICE = 5;
/** From the line to the nearest words. */
const REACH = 22;
/** What a mark on a line keeps from the months beside it. */
const CLEAR = 8;
/** From one name to the next that would touch it. */
const STEP = 25;
/** The width a side's name takes at the start of its line. */
const HEAD = 112;
/** The least a lying line can be and still tell its dates apart. */
const LEAST = 300;
/** Words are set a little wider or narrower than they are guessed. */
const GUESS = 1.08;
/** Past the most a phone lists, a line of dates is a list: it keeps what is behind today and still open, then what comes next. */
const [BEHIND, AHEAD] = [4, 6];

const byDate = (rows: readonly SidesRow[]) => [...rows].sort((a, b) => a.due - b.due);

function kept(all: readonly SidesRow[], today: number): SidesRow[] {
  if (all.length <= most.phoneRows + AHEAD - 2) return [...all];
  const open = all.filter((r) => !r.done);
  const keep = new Set([...open.filter((r) => r.due < today).slice(0, BEHIND), ...open.filter((r) => r.due >= today).slice(0, AHEAD)]);
  return keep.size ? all.filter((r) => keep.has(r)) : all.slice(-AHEAD);
}

export function laySides(room: WorkRoom, data: SidesData): SidesLaid {
  const all = byDate(data.rows);
  const rows = kept(all, data.today);
  if (!rows.length) return { form: 'standing', height: 0, under: [], over: [], places: [], left: 0 };
  const own = room.width / room.scale;
  const laid = (own >= 700 && lying(room, data, rows)) || (own >= 560 ? facing(room, data, rows) : standing(room, data, rows));
  const left = all.length - rows.length;
  if (!left) return { ...laid, left };
  return { ...laid, left, height: laid.height + 10 + 44 * room.scale, places: [...laid.places, { key: 'more', s: 0, y: laid.height + 10, w: room.width }] };
}

type Form = Omit<SidesLaid, 'left'>;

const stem = (row: SidesRow, d: string): Shape => (row.late ? { d, line: 'late', width: 1.75 } : { d, ...thin });

/** Side by side along the months, where every name has the room it needs to the reading side of its stem. */
function lying(room: WorkRoom, { today, from, monthName }: SidesData, rows: readonly SidesRow[]): Form | null {
  const { width, scale: k, small, note } = room;
  const size = sizeIn(room);
  const both = rows.some((r) => r.mine) && rows.some((r) => !r.mine);
  const start = both ? HEAD * k + 14 : 12;
  const first = Math.min(from, rows[0]!.due - 6);
  const last = Math.max(today + 10, ...rows.map((r) => r.or ?? r.due));
  const guess = new Map(rows.map((r) => [r.id, estimateTextWidth(r.line, 14 * k) * GUESS + 24]));
  // The calendar leaves each name its room before the edge.
  const end = Math.min(width - 12, ...rows.map((r) => start + ((width - 12 - guess.get(r.id)! - start) * (last - first)) / Math.max(1, r.due - first)));
  if (end - start < LEAST) return null;
  const days = dayScale(first, last, start, end);
  const step = STEP * k;
  const wide = (r: SidesRow) => size(`row:${r.id}`).width || guess.get(r.id)!;
  /** From the last to the first, each takes a step further from the line than any later one it would touch, so no stem runs through a name. */
  const stairs = (side: readonly SidesRow[]) => {
    const steps = new Map<string, number>();
    for (let i = side.length - 1; i >= 0; i -= 1) {
      const row = side[i]!;
      const reach = days.at(row.due) + 9 + wide(row) + 8;
      steps.set(row.id, 1 + Math.max(-1, ...side.slice(i + 1).filter((o) => days.at(o.due) < reach).map((o) => steps.get(o.id)!)));
    }
    return steps;
  };
  const up = stairs(rows.filter((r) => r.mine));
  const below = stairs(rows.filter((r) => !r.mine));
  const deep = (steps: Map<string, number>) => (steps.size ? (Math.max(...steps.values()) + 1) * step + REACH : 0);
  // A side that owes nothing has no line, and the months stand where it would be.
  const top = up.size ? deep(up) + 4 : 0;
  const floor = below.size ? (up.size ? top + CLEAR : 0) + small + CLEAR : top;
  const axis = up.size ? top + CLEAR : 0;
  const under: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];
  for (const row of rows) {
    const x = days.at(row.due);
    const line = row.mine ? top : floor;
    const y = row.mine ? top - REACH - (up.get(row.id)! + 1) * step + 4 : floor + REACH - 6 + below.get(row.id)! * step;
    under.push(stem(row, row.mine ? down(x, y + 6, line) : down(x, line, y + note - 4)));
    places.push({ key: `row:${row.id}`, s: x + 9, y, w: width - x - 9 });
    over.push(...marksAt(row, x, line, row.or === null ? null : days.at(row.or)));
  }
  const lineFrom = both ? HEAD * k : 0;
  const lines = [...(up.size ? [top] : []), ...(below.size ? [floor] : [])].map((y): Shape => ({ d: across(lineFrom, width, y), line: 'ink', width: 1.5 }));
  const now = days.at(today);
  const word = size('today').width + 10;
  const after = now + word < width;
  const mark = todayMark(room, now, Math.min(axis, top) - 8, Math.max(floor, axis + small) + 8, { a: after ? 'start' : 'end', wordY: axis });
  // The months stand between the two lines, so they belong to neither. One that today's word needs the place of isn't named.
  const months = monthAxis(room, days, first, last + 4, axis, monthName, { edge: width });
  const clear = months.places.map((p) => (after ? p.s + size(p.key).width + 4 < now || p.s - 5 > now + word : p.s + size(p.key).width + 4 < now - word || p.s - 5 > now + 4));
  under.push(...months.shapes.filter((_, i) => clear[i]));
  places.push(...months.places.filter((_, i) => clear[i]), { ...mark.place, s: after ? now + 6 : now - 6 });
  if (both) places.push({ key: 'side:mine', s: 0, y: top - note - 6, w: HEAD * k - 4 }, { key: 'side:theirs', s: 0, y: floor + 6, w: HEAD * k - 4 });
  const height = below.size ? floor + deep(below) : axis + small + 12;
  return { form: 'lying', height, under, over: [...lines, mark.shape, ...over], places };
}

/** Two dates of one promise stand smaller where they would touch. */
function marksAt(row: SidesRow, x: number, y: number, second: number | null): Shape[] {
  if (row.done) return diamond('met', x, y, { r: MARK });
  if (second === null) return diamond('promised', x, y, { r: MARK });
  const r = Math.abs(second - x) < 2 * MARK + 2 ? TWICE : MARK;
  return [...diamond('promised', x, y, { r }), ...diamond('promised', second, y, { r })];
}

/** In a column the marks stand on one line and not at their distance: a date given twice has its two outlines one above the other. */
function markOn(row: SidesRow, x: number, y: number): Shape[] {
  if (row.done) return diamond('met', x, y, { r: MARK });
  if (row.or === null) return diamond('promised', x, y, { r: MARK });
  return [...diamond('promised', x, y - 5.75, { r: TWICE }), ...diamond('promised', x, y + 5.75, { r: TWICE })];
}

/** The line stands in the middle, the reader's side at its start and the other's at its end, in the order of their dates. */
function facing(room: WorkRoom, { today }: SidesData, rows: readonly SidesRow[]): Form {
  const { width, scale: k, small, note } = room;
  const size = sizeIn(room);
  const x = width / 2;
  const w = x - REACH - 12;
  const under: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [
    { key: 'side:mine', s: x - REACH, y: 0, w, a: 'end' },
    { key: 'side:theirs', s: x + REACH, y: 0, w },
  ];
  let y = note + 16;
  const top = y;
  let last = y;
  let past = true;
  for (const row of rows) {
    if (past && row.due >= today) {
      places.push({ key: 'today', s: x + REACH, y: y - 4, w: 80 * k });
      over.push({ d: across(x - 12, x + 12, y - 4 + small / 2), line: 'today', width: 2.5, round: true });
      y += small + 12;
      past = false;
    }
    const key = `row:${row.id}`;
    const middle = y + 11 * k;
    places.push({ key, s: row.mine ? x - REACH : x + REACH, y, w, ...(row.mine ? { a: 'end' as const } : {}) });
    under.push(stem(row, row.mine ? across(x - REACH + 4, x, middle) : across(x, x + REACH - 4, middle)));
    over.push(...markOn(row, x, middle));
    last = middle;
    y += size(key).height + 14;
  }
  under.unshift({ d: down(x, top - 4, last), line: 'ink', width: 1.5 });
  return { form: 'facing', height: y - 14, under, over, places };
}

/** One line down a phone, both sides on it in the order of their dates. Whose each is stands at its head. */
function standing(room: WorkRoom, { today }: SidesData, rows: readonly SidesRow[]): Form {
  const { width, scale: k, small } = room;
  const size = sizeIn(room);
  const [x, at] = [8, 30];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];
  const marked: number[] = [];
  let y = 4;
  let past = true;
  for (const row of rows) {
    if (past && row.due >= today) {
      places.push({ key: 'today', s: at, y: y + 2, w: 80 * k });
      over.push({ d: across(0, 20, y + 2 + small / 2), line: 'today', width: 2.5, round: true });
      y += small + 16;
      past = false;
    }
    const key = `row:${row.id}`;
    places.push({ key, s: at, y, w: width - at });
    marked.push(y + small / 2);
    over.push(...markOn(row, x, y + small / 2));
    y += size(key).height + 16;
  }
  return { form: 'standing', height: y - 12, under: [{ d: down(x, marked[0]!, marked.at(-1)!), ...thin }], over, places };
}
