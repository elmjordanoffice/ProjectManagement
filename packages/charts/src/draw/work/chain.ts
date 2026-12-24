import { formOf, marks, most } from '@almodeer/tokens';
import { diamond, spanBar, stone, ticks } from '../marks';
import { across, down, type Shape } from '../shapes';
import { canCount, daysOf, sizeIn, thin, type WorkPlace, type WorkRoom } from './room';

/**
 * The chain of faces (docs/ui/house-style.md 6.3): who has it, what is late and what stands behind it. In one row, in
 * two, or standing, by the drawing's own width. The keys of its words: `who:<id>`, `face:<id>`, `late:<id>` or
 * `done:<id>`, `alone:<id>` and `step:<id>`, and `more`, `today`, `early` and `waiting`.
 */
export interface ChainData {
  /** All the late work, in the order of what each holds up. The drawing keeps that order: it never sorts people by how late they are. */
  late: readonly {
    id: string;
    /** Since its date. Nothing once it is finished. */
    days: number | null;
    /** How many wait on this one alone. */
    alone: number;
  }[];
  then: readonly { id: string; done: boolean }[];
  /** How many days before its date the last step was met. */
  early: number | null;
  /** How many start after all of it. */
  waiting: number;
}

/** 0 standing, 1 in two rows, 2 in one. */
export type ChainForm = 0 | 1 | 2;

/** Marks of one lane, so that a late task that is pointed at keeps what it holds lit. */
export interface Lane {
  /** `null` is never lowered: the today line belongs to no one. */
  lane: string | null;
  shapes: Shape[];
}

export interface ChainLaid {
  form: ChainForm;
  height: number;
  places: (WorkPlace & { lane: string | null })[];
  lanes: Lane[];
  /** Where each late task is pressed: its whole row, its days included. */
  rows: { id: string; s: number; y: number; w: number; h: number }[];
}

/** What stays lit while a late task is pointed at: everything in the main line, and the ones that wait on it alone. */
export function heldBy(data: ChainData, id: string): string[] {
  return [id, 'main', 'early', 'waiting', ...data.then.map((t) => t.id), `alone:${id}`];
}

/** How far the line of a first late task stands outside the faces it passes. */
export const CHAIN_REACH = 11;

const FACE = marks.face.medium;
const STONES = { across: 21, down: 17, row: 5 } as const;
const solid = { line: 'ink', width: marks.line.plan } as const;
const wireOf = (done: boolean) => (done ? solid : thin);

/** Hollow stones in rows of five, the way a person counts them, their block centred on `y`. Past twenty nobody counts, so the number stands alone. */
function hollow(count: number, x: number, y: number): Shape[] {
  if (count > most.stones) return [];
  const rows = Math.ceil(count / STONES.row);
  return Array.from({ length: count }, (_, i) => stone('open', x + 8 + (i % STONES.row) * STONES.across, y + 5 + (Math.floor(i / STONES.row) - (rows - 1) / 2) * STONES.down));
}

/** The line of a late task that isn't the last: it leaves on the outer side, passes the ones below and joins theirs before the thing they both hold up. Neither waits on the other. */
const outer = (from: number, to: number, x: number, start: number) => `M${start - 3} ${from}q-8 0 -8 8V${to - 8}q0 8 8 8H${x}`;

/** The longest wait of the rows that are late, and what a day of it takes, one scale for all of them. */
function dayOf(rows: ChainData['late'], room: number): { longest: number; per: number } {
  const longest = Math.max(0, ...rows.map((r) => r.days ?? 0));
  return { longest, per: Math.min(marks.tick.pitch, room / Math.max(1, longest)) };
}

export function chainForm(room: Pick<WorkRoom, 'width' | 'scale'>, steps: number): ChainForm {
  const form = formOf('chain', room.width, room.scale) as ChainForm;
  const least = 130 * room.scale;
  if (form === 2 && wideStep(room, steps) >= least) return 2;
  return form > 0 && (room.width * 0.72) / Math.max(1, steps) >= least ? 1 : 0;
}

/** Past the width it needs, the words get the room first and the drawing stops growing. */
function wideFrame({ width, scale }: Pick<WorkRoom, 'width' | 'scale'>) {
  const all = Math.min(width, 1240 * scale);
  const now = 508 * scale + (all - 1064 * scale) * 0.36;
  return { all, now, first: now + 92, end: all - 104 * scale };
}

function wideStep(room: Pick<WorkRoom, 'width' | 'scale'>, steps: number): number {
  const { first, end } = wideFrame(room);
  return (end - first) / Math.max(2, steps);
}

export function layChain(room: WorkRoom, data: ChainData): ChainLaid {
  const form = chainForm(room, data.then.length);
  return form === 0 ? standing(room, data) : lying(room, data, form);
}

function lying(room: WorkRoom, data: ChainData, form: 1 | 2): ChainLaid {
  const { width, scale: k } = room;
  const size = sizeIn(room);
  const late = data.late.slice(0, most.late);
  const rest = data.late.length - late.length;
  const wide = form === 2;
  const frame = wideFrame(room);
  // In two rows the faces stand 12 in, so the line that passes them runs down the column's own edge.
  const start = !wide && late.length > 1 ? CHAIN_REACH + 1 : 0;
  const textAt = start + FACE + 14;
  const now = wide ? frame.now : width - 6;
  const { longest, per } = dayOf(late, now - textAt - 24 - 160 * k);
  // A name stands 24 from the days. Taller than a line and its note, it would meet the words under them, and stands 10 from those too.
  const clear = now - textAt - longest * per - 24;
  const beside = now - textAt - Math.max(longest * per + 24, ...late.map((r) => (r.days === null ? size(`done:${r.id}`).width + 54 : size(`late:${r.id}`).width + 14)));
  const textW = late.every((r) => r.days !== null && size(`who:${r.id}`).height <= room.note + 24 * k) ? clear : beside;

  const places: ChainLaid['places'] = [];
  const lanes: Lane[] = [];
  const put = (lane: string | null, place: WorkPlace) => places.push({ ...place, lane });
  const draw = (lane: string | null, ...shapes: Shape[]) => lanes.push({ lane, shapes });

  // Each row is as tall as its words, and never so close that two of them read as one.
  const head = longest > 0 ? room.small + 22 : 26;
  const under = late.map((r) => Math.max(FACE / 2, size(`who:${r.id}`).height - 24, r.days === null ? 0 : 18 + size(`late:${r.id}`).height));
  const at: number[] = [];
  late.forEach((_, i) => at.push(i === 0 ? head : at[i - 1]! + Math.max((wide ? 116 : 98) * k, under[i - 1]! + 52)));
  const last = at[at.length - 1] ?? head;
  const lowest = last + (under[under.length - 1] ?? FACE / 2);
  const others = rest > 0 ? Math.max(last + (wide ? 107 : 90) * k, lowest + 28) : last;

  late.forEach((r, i) => {
    const y = at[i]!;
    put(r.id, { key: `face:${r.id}`, s: start, y: y - FACE / 2, w: FACE });
    put(r.id, { key: `who:${r.id}`, s: textAt, y: y - 24, w: textW });
    if (r.days === null) {
      draw(r.id, stone('done', now - 10, y + 7, 1.35));
      put(r.id, { key: `done:${r.id}`, s: now - 30, y, w: 200 * k, a: 'end', mid: true });
    } else {
      draw(r.id, ...daysOf(r.days, now - r.days * per, y + 11, { per, tone: 'late' }));
      put(r.id, { key: `late:${r.id}`, s: now - 4, y: y + 18, w: 240 * k, a: 'end' });
    }
  });
  if (rest > 0) {
    const stones = rest > most.stones ? 0 : rest;
    draw('more', ...Array.from({ length: stones }, (_, i) => stone('late', now - 8 - i * 14, others + 8)));
    put('more', { key: 'more', s: textAt, y: others, w: now - textAt - stones * 14 - 24, mid: true });
  }
  if (longest > 0) {
    draw(null, { d: down(now + 1, head - 16, last + 16), line: 'today', width: 2, round: true });
    put(null, { key: 'today', s: now + (wide ? 1 : 6), y: 0, w: 80 * k, a: wide ? 'mid' : 'end' });
  }

  // The steps, on one line: beside the last late task, or under all of them.
  const y = wide ? last : Math.max(last + 96 * k, lowest + 64, others + 64 * k);
  const end = wide ? frame.end : width * 0.72;
  const from = wide && late.length > 0 ? frame.first : start;
  const pitch = (end - (wide ? from : 0)) / Math.max(wide ? 2 : 1, data.then.length);
  const xs = data.then.map((_, i) => (wide ? from + i * pitch : i === 0 ? start : i * pitch));
  const ink = wireOf(late.length > 0 && late[late.length - 1]!.days === null);
  const waits = data.waiting > 0;
  // Late tasks that nothing waits on together have no line in common: each has its own, for what waits on it alone.
  const joined = waits || data.then.length > 0;
  if (wide && joined) {
    late.slice(0, -1).forEach((r, i) => draw(r.id, { d: `M${now + 14} ${at[i]}H${now + 32}q10 0 10 10V${y - 10}q0 10 10 10`, ...wireOf(r.days === null) }));
    if (late.length > 0) draw('main', { d: across(now + 14, (xs[0] ?? end - 4) - 10, y), ...ink });
    if (rest > 0) draw('more', { d: `M${now + 14} ${others}H${now + 32}q10 0 10 -10V${y + 10}q0 -10 10 -10`, ...thin });
  } else if (joined && late.length > 0) {
    draw('main', { d: down(start + FACE / 2, last + FACE / 2 + 10, y - FACE / 2 - 8), ...ink });
    late.slice(0, -1).forEach((r, i) => draw(r.id, { d: outer(at[i]!, last + FACE / 2 + 26, start + FACE / 2, start), ...wireOf(r.days === null) }));
  }
  data.then.forEach((t, i) => {
    const out = xs[i]! + FACE + 10;
    const final = i + 1 === data.then.length;
    const next = final ? end - 14 : xs[i + 1]! - 10;
    if (final && data.early) {
      // The days it was early, from the day it was met to the diamond of its date.
      const gap = Math.min(12, (next - out) / (data.early + 1));
      const x = out + (next - out - data.early * gap) / 2;
      draw('early', canCount(data.early, gap) ? ticks(data.early, x, y + 11, { pitch: gap }) : spanBar(x, x + data.early * gap, y, { height: marks.bar.thick }), ...diamond('promised', x + data.early * gap + 5, y, { r: 6.5 }));
    } else if (!final || waits) draw(t.id, { d: across(out, next, y), ...wireOf(t.done) });
    put(t.id, { key: `face:${t.id}`, s: xs[i]!, y: y - FACE / 2, w: FACE });
    put(t.id, { key: `step:${t.id}`, s: xs[i]!, y: y + 34, w: pitch - 14 - (wide || i > 0 ? 0 : start) });
    if (final && data.early) put('early', { key: 'early', s: (out + next) / 2, y: y - 26 - room.note, w: Math.max(next - out, 130 * k), a: 'mid' });
  });

  // What waits, and under it the ones that wait on one late task alone, unless that task has a line of its own for them.
  const edge = wide ? frame.all : width;
  let foot = y;
  if (waits) {
    const stones = hollow(data.waiting, end, y);
    draw('waiting', ...stones);
    const top = stones.length > 0 ? y + 34 : y - 11 * k;
    put('waiting', { key: 'waiting', s: end, y: top, w: edge - end });
    foot = top + size('waiting').height;
  }
  late.forEach((r, i) => {
    if (r.alone === 0) return;
    const lane = `alone:${r.id}`;
    const words = size(lane);
    if (wide && (!joined || i + 1 < late.length)) {
      const own = at[i]!;
      const stones = hollow(r.alone, end, own);
      draw(lane, { d: across(now + 14, end - 10, own), ...thin }, ...stones);
      put(lane, stones.length > 0 ? { key: lane, s: edge, y: own + 6 + Math.ceil(r.alone / STONES.row) * 8.5, w: 420 * k, a: 'end' } : { key: lane, s: end, y: own - room.note / 2, w: edge - end });
      return;
    }
    const top = foot === y ? y - 5 : foot + 12;
    // Under what follows one late task, the few that wait on it alone are only said: its own stones have the line.
    const stones = waits && late.length === 1 ? [] : hollow(r.alone, end, top + 5 + ((Math.min(r.alone, most.stones) - 1) / STONES.row < 1 ? 0 : (Math.ceil(r.alone / STONES.row) - 1) * 8.5));
    draw(lane, ...stones);
    // Three stones leave room for their words beside them; more have them underneath.
    const beside = stones.length > 0 && stones.length <= 3;
    const below = beside || stones.length === 0 ? top - 4 : top + Math.ceil(stones.length / STONES.row) * STONES.down;
    const s = beside ? end + stones.length * STONES.across + 4 : end;
    put(lane, { key: lane, s, y: below, w: edge - s });
    foot = Math.max(top + 10, below + words.height);
  });

  const steps = data.then.map((t) => y + 34 + size(`step:${t.id}`).height);
  return {
    form,
    height: Math.max(lowest, foot, rest > 0 ? others + Math.max(10, size('more').height / 2) : 0, y + FACE / 2, ...steps),
    places,
    lanes,
    rows: late.map((r, i) => ({ id: r.id, s: start - 8, y: at[i]! - 32, w: now - start + 14, h: under[i]! + 40 })),
  };
}

/** A phone's chain stands up: late work, then the line down to what waits. */
function standing(room: WorkRoom, data: ChainData): ChainLaid {
  const { width, scale: k } = room;
  const size = sizeIn(room);
  const face = marks.face.phone;
  const at = face + 12;
  const wide = width - at;
  const late = data.late.slice(0, most.late);
  const rest = data.late.length - late.length;
  const gap = 15;
  const { longest } = dayOf(late, wide);
  const said = Math.max(...late.map((r) => (r.days === null ? 0 : size(`late:${r.id}`).width)), 0) + 12;
  // The longest fits beside its words where a day still gets its 3; else the words go under and the days take the row.
  const beside = canCount(longest, (wide - said) / Math.max(1, longest)) || !canCount(longest, wide / Math.max(1, longest));
  const { per } = dayOf(late, beside ? wide - said : wide);

  const places: ChainLaid['places'] = [];
  const lanes: Lane[] = [];
  const rows: ChainLaid['rows'] = [];
  const put = (lane: string | null, place: WorkPlace) => places.push({ ...place, lane });
  const draw = (lane: string | null, ...shapes: Shape[]) => lanes.push({ lane, shapes });
  let y = 0;

  const tops: number[] = [];
  for (const r of late) {
    const top = y;
    const words = size(`who:${r.id}`).height;
    tops.push(top);
    put(r.id, { key: `face:${r.id}`, s: 0, y: top, w: face });
    put(r.id, { key: `who:${r.id}`, s: at, y: top - 1, w: wide });
    if (r.days === null) y += Math.max(face, words);
    else {
      const ground = top + words + 4 + (beside ? Math.max(marks.tick.tall, (marks.tick.tall + size(`late:${r.id}`).height) / 2) : marks.tick.tall);
      draw(r.id, ...daysOf(r.days, at, ground, { per, tone: 'late' }));
      put(r.id, { key: `late:${r.id}`, ...(beside ? { s: at + r.days * per + 8, y: ground - marks.tick.tall / 2, w: Math.min(wide, 160 * k), mid: true } : { s: at, y: ground + 4, w: wide }) });
      y = Math.max(top + face, ground + (beside ? Math.max(0, (size(`late:${r.id}`).height - marks.tick.tall) / 2) : 4 + size(`late:${r.id}`).height));
    }
    rows.push({ id: r.id, s: -8, y: top - 6, w: width + 16, h: y - top + 12 });
    y += gap;
  }
  if (rest > 0) {
    put('more', { key: 'more', s: at, y: y - 4, w: wide });
    y += size('more').height + gap - 4;
  }
  const steps = data.then.map((t) => {
    const top = y;
    put(t.id, { key: `face:${t.id}`, s: 0, y: top, w: face });
    put(t.id, { key: `step:${t.id}`, s: at, y: top - 1, w: wide });
    y += Math.max(face, size(`step:${t.id}`).height) + gap;
    return top;
  });
  if (data.early) {
    const pitch = Math.min(10, (wide - size('early').width - 30) / (data.early + 1));
    const until = at + data.early * pitch;
    draw('early', canCount(data.early, pitch) ? ticks(data.early, at, y + 18, { pitch }) : spanBar(at, until, y + 7, { height: marks.bar.thick }), ...diamond('promised', until + 7, y + 7, { r: 6.5 }));
    put('early', { key: 'early', s: until + 22, y: y + 7, w: wide - (until + 22 - at), mid: true });
    y += 34;
  }

  // The line down the faces. The first late task's own stands outside them and joins before the thing they both hold up.
  const middle = face / 2;
  const stops = [...late.slice(-1).map((r) => ({ from: tops[tops.length - 1]! + face + 4, done: r.days === null })), ...steps.map((top, i) => ({ from: top + face + 2, done: data.then[i]!.done }))];
  const to = [...steps.map((top) => top - 4), ...(data.waiting > 0 ? [y + 2] : [])];
  const offset = late.length > 0 ? 0 : 1;
  to.slice(offset).forEach((end, i) => {
    const stop = stops[i];
    if (stop) draw('main', { d: down(middle, stop.from, end), ...wireOf(stop.done && i + offset < steps.length) });
  });
  const join = steps[0] !== undefined ? steps[0] - 12 : null;
  if (join !== null) late.slice(0, -1).forEach((r, i) => draw(r.id, { d: outer(tops[i]! + middle, join, middle, 0), ...wireOf(r.days === null) }));

  // On one row a stone needs 18; where fifteen can't have them they stand in two.
  if (data.waiting > 0 && data.waiting <= most.stones) {
    const row = (width - 4) / data.waiting < 18 ? Math.ceil(data.waiting / 2) : data.waiting;
    const step = Math.min(20.6, (width - 4) / row);
    draw('waiting', ...Array.from({ length: data.waiting }, (_, i) => stone('open', 10 + (i % row) * step, y + 15 + Math.floor(i / row) * STONES.down)));
    y += Math.ceil(data.waiting / row) * STONES.down + 7;
  } else if (data.waiting > 0) y += 7;
  if (data.waiting > 0 || late.some((r) => r.alone > 0)) {
    put('waiting', { key: 'waiting', s: 0, y, w: width });
    y += size('waiting').height;
  } else y -= gap;
  return { form: 0, height: y, places, lanes, rows };
}
