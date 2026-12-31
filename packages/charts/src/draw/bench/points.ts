import { across, box, down, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';

/**
 * A sprint's points (docs/ui/pages/workbench.md sections 3 and 4). A brick is one point and nothing else: solid once it is
 * done, an outline until then, and a run of them is one item. What is left day by day and what each sprint finished are
 * drawn on one scale, so a point is as tall in one as in the other. None of it is ever red but the line of a sprint that is
 * past its last day.
 */

const BRICK = 12;
const BETWEEN = 2;
/** The least a brick can be and still be counted. */
const LEAST = 5;
const APART = 8;
/** The most bricks that anyone counts. More of them are one bar. */
export const COUNTED = 25;

const brick = (x: number, w: number, h: number, full: boolean): Shape =>
  full ? { d: box(x, 0, w, h, Math.min(3, w / 2)), fill: 'ink' } : { d: box(x + 0.75, 0.75, Math.max(0.5, w - 1.5), h - 1.5, Math.min(2.4, w / 2)), line: 'control', width: 1.5 };

export interface Bricks {
  width: number;
  height: number;
  shapes: Shape[];
}

/** One item's points in a run. Half a point is half a brick. Null where there are too many for the room: then the figure beside them says it alone. */
export function layBricks(points: number, done: boolean, { room = Infinity, size = BRICK, height = BRICK }: { room?: number; size?: number; height?: number } = {}): Bricks | null {
  if (points <= 0) return null;
  const count = Math.ceil(points);
  const w = Math.min(size, (room - BETWEEN * (count - 1)) / points);
  if (w < LEAST) return null;
  const shapes: Shape[] = [];
  let x = 0;
  for (let i = 0; i < count; i++) {
    const long = w * Math.min(1, points - i);
    shapes.push(brick(x, long, height, done));
    x += long + BETWEEN;
  }
  return { width: x - BETWEEN, height, shapes };
}

export interface StripItem {
  points: number;
  done: boolean;
}

/** The whole sprint in a strip, a run for each item: what is done first, then what isn't, the largest before the others. More points than anyone counts, or than the room has places for, are one bar filled as far as they are done. */
export function layStrip(items: readonly StripItem[], room: number, { most = 18, height = 14 }: { most?: number; height?: number } = {}): Bricks {
  const sized = [...items].filter(({ points }) => points > 0).sort((a, b) => Number(b.done) - Number(a.done) || (a.done ? 0 : b.points - a.points));
  const total = sized.reduce((sum, { points }) => sum + points, 0);
  const between = sized.reduce((sum, { points }) => sum + BETWEEN * (Math.ceil(points) - 1), 0) + APART * Math.max(0, sized.length - 1);
  const size = Math.min(most, (room - between) / Math.max(1, total));
  if (total && total <= COUNTED && size >= LEAST) {
    const shapes: Shape[] = [];
    let x = 0;
    for (const { points, done } of sized) {
      const run = layBricks(points, done, { size, height })!;
      shapes.push(...run.shapes.map((shape) => ({ ...shape, d: moved(shape.d, x) })));
      x += run.width + APART;
    }
    return { width: x - APART, height, shapes };
  }
  return shareBar(total ? sized.reduce((sum, { points, done }) => sum + (done ? points : 0), 0) / total : 0, room, height);
}

/** A share done, for work that is counted in items or in more points than can be shown one by one. */
export function shareBar(share: number, width: number, height = 10): Bricks {
  const r = height / 2;
  return { width, height, shapes: [{ d: box(0.75, 0.75, width - 1.5, height - 1.5, r), line: 'control', width: 1.5 }, ...(share > 0 ? [{ d: box(0, 0, Math.max(height, width * Math.min(1, share)), height, r), fill: 'ink' as const }] : [])] };
}

/** A path of `box`, further along: its one absolute place is its first. */
const moved = (d: string, by: number): string => d.replace(/^M(-?[\d.]+)/, (_, x: string) => `M${Math.round((Number(x) + by) * 100) / 100}`);

/* ---- the two charts of points, on one foot and one scale ---- */

export interface PointsScale {
  /** The most either chart has to reach. */
  most: number;
  height: number;
}

interface Upright {
  base: number;
  /** Where the words under the foot begin: clear of the nought beside it. */
  foot: number;
  at: (points: number) => number;
}

const upright = ({ small }: Pick<WorkRoom, 'small'>, { most, height }: PointsScale): Upright => {
  const gap = Math.max(10, small / 2 + 1);
  const base = height - small - gap - 4;
  const unit = (base - small - 22) / Math.max(1, most);
  return { base, foot: base + gap, at: (points) => base - points * unit };
};

/** The lines a scale is read by: fives, or tens, or further apart, six at most. */
export function marksOf(most: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((each) => most / each <= 5) ?? most;
  return Array.from({ length: Math.floor(most / step) + 1 }, (_, i) => i * step);
}

export interface BurnData {
  /** The sprint's working days, and those after its last while it is still open. */
  days: number;
  after: number;
  start: number;
  /** What was left at the end of each day so far. */
  remaining: readonly number[];
  added: readonly { day: number; amount: number }[];
  /** What is left now, and the day that is today; nothing once it closed. */
  now: number | null;
  today: number | null;
  /** What a steady pace would have left by now. */
  steady: number | null;
}

export interface PointsLayout {
  height: number;
  shapes: Shape[];
  /** `mark:<points>`, `day:<index>`, `today`, `left`, `gap`, `steady` and `added:<index>`; or `done:`, `planned:` and `name:<index>`, `average`. */
  places: WorkPlace[];
  /** What had no room in the drawing, for whoever draws it to say beside it. */
  unsaid: string[];
}

interface Held {
  x: number;
  y: number;
  w: number;
  h: number;
}
const clear = (a: Held, b: Held) => a.x + a.w + 4 <= b.x || b.x + b.w + 4 <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

/** Points left, day by day, over the line of a steady pace, and how far today is from it. */
export function layBurn(room: WorkRoom, data: BurnData, scale: PointsScale): PointsLayout {
  const { width, small } = room;
  const { base, foot, at } = upright(room, scale);
  const size = (key: string, or: number, lines = 1) => room.sizeOf(key) ?? { width: or, height: small * lines };
  const marks = marksOf(scale.most);
  const from = Math.max(...marks.map((n) => size(`mark:${n}`, 14).width)) + 10;
  const span = data.days + data.after;
  // Beside today there is room for what is left and how far that is from the steady pace.
  const aside = width >= 560 && data.now !== null ? Math.min(118, width * 0.18) : 2;
  const pitch = (width - from - aside) / Math.max(1, span);
  const X = (i: number) => from + i * pitch;
  const under: Shape[] = marks.map((n) => ({ d: across(from, X(span), at(n)), line: n ? 'hair' : 'planned', width: 1 }));
  const steadyAt = (i: number) => data.start * Math.max(0, 1 - i / Math.max(1, data.days));
  under.push({ d: `M${X(0).toFixed(1)} ${at(data.start).toFixed(1)}L${X(data.days).toFixed(1)} ${base.toFixed(1)}`, line: 'planned', width: 1.5 });

  // A day stands at what was left when it ended. One with something added goes up as it begins, and at its middle comes down to that, so both are seen.
  const steps: { i: number; to: number }[] = [];
  const top = new Map<number, number>();
  const addedOn = (i: number) => data.added.filter(({ day }) => day === i).reduce((sum, { amount }) => sum + amount, 0);
  let held = data.start;
  data.remaining.forEach((left, i) => {
    const up = held + addedOn(i);
    if (up > held) {
      top.set(i, up);
      steps.push({ i, to: up });
      if (left !== up) steps.push({ i: i + 0.5, to: left });
    } else steps.push({ i, to: left });
    held = left;
  });
  if (data.now !== null && data.today !== null) {
    if (addedOn(data.today)) top.set(data.today, data.now);
    steps.push({ i: data.today, to: data.now });
  }
  const end = data.today ?? data.remaining.length;
  const past = end > data.days;
  const drawn = (of: typeof steps, first: number, value: number, last: number): string => `M${X(first).toFixed(1)} ${at(value).toFixed(1)}${of.map(({ i, to }) => `H${X(i).toFixed(1)}V${at(to).toFixed(1)}`).join('')}H${X(last).toFixed(1)}`;
  const within = past ? steps.filter(({ i }) => i < data.days) : steps;
  const line: Shape[] = [{ d: drawn(within, 0, data.start, Math.min(end, data.days)), line: 'ink', width: 3, round: true }];
  if (past) line.push({ d: drawn(steps.filter(({ i }) => i >= data.days), data.days, within.at(-1)?.to ?? data.start, end), line: 'late', width: 3, round: true });

  const places: WorkPlace[] = marks.map((n) => ({ key: `mark:${n}`, s: 0, y: at(n), w: from, mid: true, silent: true }));
  const taken: Held[] = marks.map((n) => ({ x: 0, y: at(n) - small / 2, w: from - 10, h: small }));
  const unsaid: string[] = [];
  // A place has the whole width to be measured in, never only what its words last took: they would grow into it by a hair each time.
  const put = (key: string, x: number, y: number, box: { width: number; height: number }, extra: Partial<WorkPlace> = {}, keep = false): boolean => {
    const area = { x, y, w: box.width, h: box.height };
    if (!keep && (x < 0 || x + box.width > width || taken.some((other) => !clear(area, other)))) return false;
    taken.push(area);
    places.push({ key, s: x, y, w: width, ...extra });
    return true;
  };
  const over: Shape[] = [...line];
  if (data.today !== null && data.now !== null) {
    const t = X(data.today);
    const y = at(data.now);
    under.push({ d: down(t, small + 6, base), line: 'today', width: 2 });
    const word = size('today', 40);
    put('today', Math.min(Math.max(0, t - word.width / 2), width - word.width), 2, word, { silent: true }, true);
    // The line itself is a thing words keep clear of, on both sides of today.
    const said = size('left', 48);
    if (!put('left', t + 14, y - said.height / 2, said)) put('left', Math.max(0, t - 14 - said.width), y - said.height - 6, said, {}, true);
    if (data.steady !== null && Math.abs(data.now - data.steady) >= 1) {
      const even = at(data.steady);
      const [a, b] = data.now > data.steady ? [y + 8, even] : [even, y - 8];
      over.push({ d: down(t, Math.min(a, b), Math.max(a, b)), line: 'paper', width: 6 });
      over.push({ d: down(t, Math.min(a, b), Math.max(a, b)), line: 'ink', width: 2.5, dash: '5 4' }, { d: across(t - 6, t + 6, even), line: 'ink', width: 2.5, round: true });
      const gap = size('gap', 200);
      const inRoom = { w: aside > 20 ? width - t - 16 : width };
      const middle = (y + even) / 2 + 4;
      const beside = Math.max(middle - gap.height / 2, y + said.height / 2 + 2);
      const low = base - gap.height - 4;
      if (!(aside > 20 && beside + gap.height <= base && put('gap', t + 16, beside, { width: Math.min(gap.width, width - t - 16), height: gap.height }, inRoom)) && !(data.now > data.steady && low > even + 2 && put('gap', t - 12 - gap.width, low, gap, inRoom))) unsaid.push('gap');
    }
    over.push({ d: box(t - 5, y - 5, 10, 10, 5), fill: 'ink' });
  }
  for (const [day, value] of top) {
    const said = size(`added:${day}`, 56);
    if (!put(`added:${day}`, X(day) + 6, at(value) - said.height - 5, said)) unsaid.push(`added:${day}`);
  }
  if (data.start > 0) {
    const said = size('steady', 78);
    const m = Math.floor(data.days / 2);
    const held1 = steps.filter(({ i }) => i <= m).at(-1)?.to ?? data.start;
    const y = at(steadyAt(m));
    if (held1 >= steadyAt(m)) put('steady', X(m) - said.width - 8, y + 5, said);
    else put('steady', X(m) + 8, y - said.height - 5, said);
  }
  // A sprint that closed with something left says how much where its line ends, as far as its last level reaches.
  const last = data.now === null ? data.remaining.at(-1) : undefined;
  if (last) {
    const said = size('left', 48);
    const flat = steps.findLast(({ to }, n) => to !== (steps[n - 1]?.to ?? data.start))?.i ?? 0;
    if (X(end) - said.width > X(flat) + 4) put('left', X(end) - said.width, at(last) - said.height - 5, said);
  }
  // A day's name stands under where the day begins: the line steps over the name of the day it stepped on, and today's line is over today.
  const days = Array.from({ length: span }, (_, i) => i);
  const full = days.every((i) => size(`day:${i}`, 20).width + 4 <= pitch);
  const some = full ? days : [...new Set([0, Math.floor((data.days - 1) / 2), data.days - 1])].filter((i, n, all) => n !== 1 || all.length < 3 || pitch * (all[1]! - all[0]!) > size(`day:${all[0]!}`, 44).width + 10);
  for (const i of some) {
    const wide = size(`day:${i}`, 20).width;
    places.push({ key: `day:${i}`, s: Math.min(Math.max(wide / 2, X(i)), width - wide / 2), y: foot, w: width, a: 'mid', silent: true });
  }
  return { height: scale.height, shapes: [...under, ...over], places, unsaid };
}

export interface PastSprint {
  /** Nothing where it wasn't recorded. */
  planned: number | null;
  done: number;
}

export interface PastLayout extends PointsLayout {
  /** Each sprint's bar, to be pressed. */
  bars: { x: number; y: number; w: number; h: number }[];
}

/** What each sprint finished, solid in the outline of what was planned, against the average. */
export function layPast(room: WorkRoom, sprints: readonly PastSprint[], average: number | null, scale: PointsScale): PastLayout {
  const { width, small } = room;
  const { base, foot, at } = upright(room, scale);
  const size = (key: string, or: number) => room.sizeOf(key) ?? { width: or, height: small };
  const said = average === null ? 0 : size('average', 86).width;
  const nameW = sprints.map((_, i) => size(`name:${i}`, 28).width);
  // The bars' names have the room before the average has it: that can stand under the drawing.
  const beside = average !== null && width - said - 14 >= sprints.length * Math.max(38, ...nameW.slice(1).map((name) => name + APART));
  const even = (width - (beside ? said + 14 : 0)) / Math.max(1, sprints.length);
  // A few sprints on a wide page have broader bars, and the average's words end at the drawing's own edge.
  const wide = Math.min(Math.max(46, Math.min(84, even * 0.36)), even - 10);
  const pitch = beside && sprints.length > 1 ? (width - said - 16 - wide) / (sprints.length - 1) : even;
  const end = (sprints.length - 1) * pitch + wide + 10;
  const bar = (x: number, y: number, by: number): string => {
    const r = Math.min(7, (base - y) / 2);
    return `M${(x + by).toFixed(2)} ${base}V${(y + r + by).toFixed(2)}a${r} ${r} 0 0 1 ${r} ${-r}H${(x + wide - r - by).toFixed(2)}a${r} ${r} 0 0 1 ${r} ${r}V${base}Z`;
  };
  const shapes: Shape[] = [{ d: across(0, end, base), line: 'planned', width: 1 }];
  const places: WorkPlace[] = [];
  const over: Shape[] = [];
  const bars: PastLayout['bars'] = [];
  // Where not all names have room, every second is there, or every third, and the last always.
  const name = (i: number) => Math.min(width - nameW[i]! / 2, Math.max(i * pitch + wide / 2, nameW[i]! / 2));
  const named = (each: number) => sprints.map((_, i) => i).filter((i) => (sprints.length - 1 - i) % each === 0);
  const each = sprints.map((_, i) => i + 1).find((n) => named(n).every((i, at, all) => !at || name(all[at - 1]!) + nameW[all[at - 1]!]! / 2 + 2 <= name(i) - nameW[i]! / 2)) ?? 1;
  const shown = new Set(named(each));
  // The last bar's outline is explained in words, which reach over a bar before it where there is little room: its figure gives way to them.
  const final = sprints.length - 1;
  const lastWords = { s: Math.min(final * pitch, width - size(`planned:${final}`, 70).width), y: sprints[final]?.planned ? at(Math.max(sprints[final].planned, sprints[final].done)) - small - 3 : -Infinity };
  sprints.forEach(({ planned, done }, i) => {
    const x = i * pitch;
    const top = Math.max(planned ?? 0, done);
    if (done > 0) shapes.push({ d: bar(x, at(done), 0), fill: 'ink' });
    if (planned) shapes.push({ d: bar(x, at(planned), 0.75), line: planned === done ? 'ink' : 'control', width: 1.5 });
    const inside = base - at(done) >= small + 6;
    places.push({ key: `done:${i}`, s: x + wide / 2, y: inside ? base - small / 2 - 6 : at(top) - small / 2 - 4 - (planned && planned !== done ? small : 0), w: pitch, a: 'mid', mid: true, silent: true });
    // The last says what the outline is, in words: it has the room after it.
    const words = at(top) - small - 3;
    if (planned && (planned !== done || inside) && !(i < sprints.length - 1 && x + wide / 2 + size(`planned:${i}`, 20).width / 2 + 4 > lastWords.s && Math.abs(words - lastWords.y) < small)) places.push(i === sprints.length - 1 && i ? { key: `planned:${i}`, s: lastWords.s, y: words, w: width, silent: true } : { key: `planned:${i}`, s: Math.max(x + wide / 2, size(`planned:${i}`, 20).width / 2), y: words, w: width, a: 'mid', silent: true });
    if (shown.has(i)) places.push({ key: `name:${i}`, s: name(i), y: foot, w: width, a: 'mid', silent: true });
    bars.push({ x, y: at(top), w: wide, h: base - at(top) });
    if (average !== null && done > average) over.push({ d: across(x + 1, x + wide - 1, at(average)), line: 'paper', width: 1.5 });
  });
  const unsaid: string[] = [];
  if (average !== null) {
    shapes.push({ d: across(0, end, at(average)), line: 'ink', width: 1.5 });
    // It gives way to what the last bar says, which can stand at the same height.
    const last = sprints.at(-1);
    const top = last ? at(Math.max(last.planned ?? 0, last.done)) - small / 2 - 3 : 0;
    const apart = at(average) - top;
    if (beside) places.push({ key: 'average', s: end + 6, y: last?.planned && Math.abs(apart) < small ? top + (apart < 0 ? -small : small) : at(average), w: width, mid: true });
    else unsaid.push('average');
  }
  return { height: scale.height, shapes: [...shapes, ...over], places, unsaid, bars };
}
