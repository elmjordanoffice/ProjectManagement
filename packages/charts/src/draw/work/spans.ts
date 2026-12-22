import { formOf, marks } from '@almodeer/tokens';
import { diamond, spanBar, ticks } from '../marks';
import { down, type Shape } from '../shapes';
import { canCount, dashes, livedBar, sizeIn, apart, type WorkPlace, type WorkRoom } from './room';

/** What is laid out for a drawing that never moves. */
export interface SpansLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
}

/** Two waits on one scale: the days left as ticks, and what it took last time as a bar. The keys of the words are the items' own. */
export function layTwoWaits(room: WorkRoom, items: readonly { id: string; days: number; past: boolean }[]): SpansLaid {
  const { width: w } = room;
  const size = sizeIn(room);
  const per = Math.min(marks.tick.pitch * 1.2, (w - 2) / Math.max(1, ...items.map((i) => i.days)));
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  let y = 0;
  for (const item of items) {
    places.push({ key: item.id, s: 0, y, w });
    y += size(item.id).height + 6;
    const count = !item.past && canCount(item.days, per);
    shapes.push(count ? { ...ticks(item.days, 0, y + 14, { pitch: per, kind: 'plan' }), line: 'ink' } : item.past ? livedBar(0, item.days * per, y + 7) : spanBar(0, item.days * per, y + 7, { kind: 'plan', height: 9 }));
    y += 28;
  }
  return { height: Math.max(0, y - 10), shapes, places };
}

export interface CountdownData {
  today: number;
  until: number;
  isOff: (day: number) => boolean;
  notes: readonly number[];
}

/**
 * Days to a date: a tick a day from today, days off lowest, over the whole width. The keys of its words: `today`,
 * `day:<n>` for the numbers under the ticks, and `on:<i>` and `note:<i>` for the days that matter, by their place in
 * `notes`. `numbers` are the days that have one.
 */
export function layCountdown(room: WorkRoom, data: CountdownData): SpansLaid & { numbers: number[] } {
  const { width: w, scale: k, note: n, small: s } = room;
  const size = sizeIn(room);
  const phone = formOf('countdown', w, k) === 0;
  const count = Math.max(1, data.until - data.today);
  const pitch = (w - (phone ? 62 : 90) * k) / count;
  const y = n + 14 + 44;
  const at = (day: number) => (day - data.today) * pitch + 1;
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [{ key: 'today', s: 0, y: 0, w: 90 * k }];
  const numbers: number[] = [];
  if (canCount(count, pitch)) {
    const each = Math.ceil((22 * k + 7) / pitch);
    for (let i = 1; i <= count; i += 1) {
      const day = data.today + i;
      const noted = data.notes.includes(day);
      if (!noted) shapes.push(ticks(1, at(day) - marks.tick.width / 2, y, { kind: 'plan', off: () => data.isOff(day) }));
      // A day that matters always has its number, and the numbers beside it give way.
      if (noted || (i % each === 0 && !data.notes.some((d) => Math.abs(d - day) < each))) numbers.push(day);
    }
  } else {
    shapes.push(spanBar(1, at(data.until), y - 7, { kind: 'plan', height: 9 }));
    numbers.push(...data.notes);
  }
  shapes.push({ d: down(1, y - 40, y), line: 'today', width: 2.5, round: true });
  places.push(...numbers.map((day): WorkPlace => ({ key: `day:${day}`, s: at(day), y: y + 7, w: 40 * k, a: 'mid', silent: true })));

  // Two dates that stand close share the room between them, so neither one's words lie on the other's.
  const xs = data.notes.map(at);
  const wide = Math.min((phone ? 122 : 270) * k, ...xs.slice(1).map((x, i) => x - xs[i]! - 8));
  // Never narrower than a long word, whatever the days between them.
  const least = Math.min(90 * k, w / data.notes.length - 8);
  const today = size('today').width;
  const [, ...dates] = apart([today / 2, ...xs], [today, ...data.notes.map((_, i) => size(`on:${i}`).width)], w);
  const words = apart(xs, data.notes.map((_, i) => size(`note:${i}`).width), w);
  data.notes.forEach((_, i) => {
    shapes.push({ d: down(xs[i]!, y - 24, y), line: 'planned', width: 1 }, ...diamond('promised', xs[i]!, y - 33, { r: 7.5 }));
    places.push({ key: `on:${i}`, s: dates[i]!, y: 0, w: 130 * k, a: 'mid' }, { key: `note:${i}`, s: words[i]!, y: y + 9 + s, w: Math.max(wide, least), a: 'mid' });
  });
  return { height: y + 11 + s + Math.max(0, ...data.notes.map((_, i) => size(`note:${i}`).height)), shapes, places, numbers };
}

export interface HowFarData {
  rows: readonly { id: string; due: number; lands: readonly number[] }[];
}

/**
 * How far from a date: a red tick a day from a date in the contract to where it lands, over a dashed line because it is
 * a forecast. The keys of its words: `due:<id>`, `by:<id>` for how late it is, `lands:<id>` for the landing and
 * `tried:<id>` for where something tried puts it. Rows that land on one day say it once, under the last of them.
 */
export function layHowFar(room: WorkRoom, data: HowFarData): SpansLaid {
  const { width: w, scale: k, note: n } = room;
  const size = sizeIn(room);
  const days = data.rows.flatMap((r) => [r.due, ...r.lands]);
  const first = Math.min(...days);
  const pitch = Math.min(24, (w - 16) / Math.max(1, Math.max(...days) - first));
  const at = (day: number) => 7 + (day - first) * pitch;
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  let y = 0;

  const line = (from: number, to: number, clear: readonly [number, number], tone: 'ink' | 'late', foot: number) => {
    const count = to - from;
    if (count <= 0) return;
    const [a, b] = [at(from) + clear[0] + 4, at(to) - clear[1] - 4];
    if (b > a) shapes.push(dashes(a, b, foot, tone));
    shapes.push(canCount(count, pitch) ? ticks(count, at(from) + pitch / 2 - marks.tick.width / 2, foot - 12, { kind: 'forecast', pitch, tone }) : spanBar(at(from), at(to), foot - 18, { tone, height: marks.bar.thick }));
  };

  data.rows.forEach((r, i) => {
    const [one, two] = r.lands;
    if (one === undefined) return;
    const x = at(r.due);
    const dueWords = size(`due:${r.id}`);
    const far = size(`tried:${r.id}`);
    const foot = y + Math.max(dueWords.height, two === undefined ? n : far.height) + 35;
    const lower = foot + 13;
    const run = (from: number, to: number, clear: readonly [number, number]) => line(Math.min(from, to), Math.max(from, to), clear, to > r.due ? 'late' : 'ink', foot);
    run(r.due, one, one > r.due ? [6, 7] : [7, 6]);
    if (two !== undefined) run(one, two, [7, 7]);
    shapes.push(...diamond('promised', x, foot, { r: 6 }));
    for (const land of r.lands) shapes.push(...diamond('forecast', at(land), foot, { r: 7, tone: land > r.due ? 'late' : 'ink' }));

    places.push({ key: `due:${r.id}`, s: Math.max(0, Math.min(x - 7, w - dueWords.width)), y, w: two === undefined ? w : w * 0.4 - 10 });
    const lands = size(`lands:${r.id}`);
    const right = (day: number, width: number) => Math.max(width, Math.min(w, at(day) + 7));
    if (two !== undefined) {
      places.push({ key: `tried:${r.id}`, s: right(two, far.width), y, w: w * 0.6, a: 'end' }, { key: `lands:${r.id}`, s: right(one, lands.width), y: lower, w, a: 'end' });
      y = lower + lands.height + 18;
      return;
    }
    // A landing that the next row shares is said there.
    const own = data.rows[i + 1]?.lands[0] !== one;
    const by = size(`by:${r.id}`);
    // How late it is stands under the date it is counted from, and the landing under its own mark, whichever comes first.
    const early = one < r.due;
    const [first, second] = early ? [at(one), lands.width] : [x, by.width];
    const start = { s: Math.max(0, Math.min(first - 7, w - second)), y: lower };
    if (!own) {
      places.push({ key: `by:${r.id}`, ...start, w: 220 * k });
      y = lower + by.height + 18;
      return;
    }
    const [other, height] = early ? [by, lands.height] : [lands, by.height];
    const beside = right(Math.max(one, r.due), other.width);
    // Where a short row leaves no room for both, the second takes the next line.
    const below = start.s + second + 12 > beside - other.width ? height : 0;
    const end = { s: beside, y: lower + below, w: Math.min(w, 240 * k), a: 'end' as const };
    places.push(early ? { key: `lands:${r.id}`, ...start, w: Math.min(w, 240 * k) } : { key: `by:${r.id}`, ...start, w: 220 * k }, early ? { key: `by:${r.id}`, ...end } : { key: `lands:${r.id}`, ...end });
    y = lower + Math.max(height, below + other.height) + 18;
  });
  return { height: Math.max(0, y - 18), shapes, places };
}

