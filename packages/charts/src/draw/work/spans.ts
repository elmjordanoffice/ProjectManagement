import { formOf, marks } from '@almodeer/tokens';
import { contractDay, diamond, spanBar, ticks, touching } from '../marks';
import { dashes, down, type Shape } from '../shapes';
import { canCount, livedBar, sizeIn, apart, type WorkPlace, type WorkRoom } from './room';

/** What is laid out for a drawing that never moves. */
export interface SpansLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
}

/**
 * Two waits on one scale: the days left as ticks, and what it took last time as a bar. `more` of an item's days are what it
 * has grown by, in strokes of their own. The keys of the words are the items' own, and `<id>:more` after the days it grew by.
 */
export function layTwoWaits(room: WorkRoom, items: readonly { id: string; days: number; past: boolean; more?: number }[]): SpansLaid {
  const { width: w } = room;
  const size = sizeIn(room);
  const after = 64 * room.scale;
  // Beside days that were added, the rest stand back.
  const grown = items.some((i) => i.more);
  const per = Math.min(marks.tick.pitch * 1.2, ...items.map((i) => (w - 2 - (i.more ? after + 8 : 0)) / Math.max(1, i.days)));
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  let y = 0;
  for (const item of items) {
    places.push({ key: item.id, s: 0, y, w });
    y += size(item.id).height + 6;
    const more = item.more ?? 0;
    const steady = item.days - more;
    const count = !item.past && canCount(item.days, per);
    shapes.push(count ? { ...ticks(steady, 0, y + 14, { pitch: per, kind: 'plan' }), line: grown ? 'planned' : 'ink' } : item.past ? livedBar(0, item.days * per, y + 7) : spanBar(0, steady * per, y + 7, { kind: 'plan', height: 9 }));
    if (more) {
      shapes.push(count ? { ...ticks(more, steady * per, y + 14, { pitch: per, kind: 'plan' }), line: 'ink' } : spanBar(steady * per, item.days * per, y + 7, { height: 9 }));
      places.push({ key: `${item.id}:more`, s: item.days * per + 8, y: y + 7 - size(`${item.id}:more`).height / 2, w: after });
    }
    y += 28;
  }
  return { height: Math.max(0, y - 10), shapes, places };
}

export interface CountdownData {
  today: number;
  until: number;
  isOff: (day: number) => boolean;
  /** The days that matter, in their order. One day may have two. */
  notes: readonly number[];
  /** What stands under the days are names, which are never broken: where one doesn't fit whole under its own day, none of them is there. */
  named?: boolean;
}

/** How far a name may move from under its day to make room for the one beside it, as a part of its own width. */
const UNDER = 1 / 4;

/**
 * Days to a date: a tick a day from today, days off lowest, over the whole width. The keys of its words: `today`,
 * `day:<n>` for the numbers under the ticks, and `on:<i>` and `note:<i>` for the days that matter, by their place in
 * `notes`: a day with two has its date once. `numbers` are the days that have one under them.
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
  const noted = [...new Set(data.notes)];
  // Two numbers never touch: of two days that matter side by side the later has its own, and the other its date over it.
  const numbers = noted.filter((day, i) => i === noted.length - 1 || (noted[i + 1]! - day) * pitch >= 20 * k);
  if (canCount(count, pitch)) {
    const each = Math.ceil((22 * k + 7) / pitch);
    for (let i = 1; i <= count; i += 1) {
      const day = data.today + i;
      if (noted.includes(day)) continue;
      shapes.push(ticks(1, at(day) - marks.tick.width / 2, y, { kind: 'plan', off: () => data.isOff(day) }));
      // The numbers beside a day that matters give way to it.
      if (i % each === 0 && !noted.some((d) => Math.abs(d - day) < each)) numbers.push(day);
    }
  } else {
    shapes.push(spanBar(1, at(data.until), y - 7, { kind: 'plan', height: 9 }));
  }
  shapes.push({ d: down(1, y - 40, y), line: 'today', width: 2.5, round: true });
  places.push(...numbers.map((day): WorkPlace => ({ key: `day:${day}`, s: Math.max(at(day), size(`day:${day}`).width / 2), y: y + 7, w: 40 * k, a: 'mid', silent: true })));

  // Two dates that stand close share the room between them, so neither one's words lie on the other's.
  const xs = data.notes.map(at);
  // Far apart they still have the drawing's width between them, and no more.
  const share = w / data.notes.length - 8;
  const wide = Math.min((phone ? 122 : 270) * k, share, ...xs.slice(1).map((x, i) => x - xs[i]! - 8));
  // Never narrower than a long word, whatever the days between them.
  const least = Math.min(90 * k, share);
  const today = size('today').width;
  const own = noted.map((day) => data.notes.indexOf(day));
  const dateW = own.map((i) => size(`on:${i}`).width);
  // Where large text leaves no room for every date, the last one stays, with as many from the nearest on as fit: a day has its number too.
  const takes = (count: number) => [today, ...dateW.slice(0, count), dateW.at(-1)!].reduce((sum, width) => sum + width + 8, -8);
  let first = noted.length - 1;
  while (first > 0 && takes(first) > w) first -= 1;
  const dated = noted.map((_, i) => i).filter((i) => i < first || i === noted.length - 1);
  const [, ...dates] = apart([today / 2, ...dated.map((i) => xs[own[i]!]!)], [today, ...dated.map((i) => dateW[i]!)], w);
  const widths = data.notes.map((_, i) => size(`note:${i}`).width);
  // Two names that meet each give way by half of what they need; other words keep the first where it is.
  const mirrored = (of: readonly number[]) => [...of].reverse().map((x) => w - x);
  const after = apart(xs, widths, w);
  const words = data.named ? mirrored(apart(mirrored(xs), [...widths].reverse(), w)).map((x, i) => (x + after[i]!) / 2) : after;
  const hidden = data.named && (widths.reduce((sum, width) => sum + width + 8, -8) > w || words.some((x, i) => Math.abs(x - xs[i]!) > widths[i]! * UNDER + 0.5));
  // Diamonds that would touch are drawn smaller, and two that would still lie on each other are one.
  const closest = Math.min(Infinity, ...noted.slice(1).map((day, i) => (day - noted[i]!) * pitch));
  const r = closest < 16 ? 5 : 7.5;
  noted.forEach((day, i) => {
    shapes.push({ d: down(at(day), y - 24, y), line: 'planned', width: 1 });
    if (i === noted.length - 1 || !touching(at(day), at(noted[i + 1]!), r)) shapes.push(...diamond('promised', at(day), y - 33, { r }));
  });
  dated.forEach((i, at) => places.push({ key: `on:${own[i]!}`, s: dates[at]!, y: 0, w: 130 * k, a: 'mid' }));
  const notes = hidden ? [] : data.notes.map((_, i) => i);
  // A name has the drawing's whole width to be measured in, so that it is never broken to find out whether it fits.
  notes.forEach((i) => places.push({ key: `note:${i}`, s: words[i]!, y: y + 9 + s, w: data.named ? w : Math.max(wide, least), a: 'mid' }));
  return { height: y + 11 + s + Math.max(0, ...notes.map((i) => size(`note:${i}`).height)), shapes, places, numbers };
}

export interface HowFarData {
  rows: readonly { id: string; due: number; lands: readonly number[] }[];
}

/**
 * How far from a date: a red tick a day from a date in the contract to where it lands, over a dashed line because it is
 * a forecast. The keys of its words: `due:<id>`, `by:<id>` for how late it is, `lands:<id>` for the landing and
 * `tried:<id>` for where something tried puts it. A landing before its date, or with another after it, says itself how it
 * stands, so it has no `by`. Rows that land on one day say it once, under the last of them.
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
    shapes.push(...dashes(a, b, foot, [4, 3], { line: tone, width: 1.5 }));
    shapes.push(canCount(count, pitch) ? ticks(count, at(from) + pitch / 2 - marks.tick.width / 2, foot - 12, { kind: 'forecast', pitch, tone }) : spanBar(at(from), at(to), foot - 18, { kind: 'forecast', tone, height: marks.bar.thick }));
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
    shapes.push(contractDay(x, foot));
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
    const from = (day: number, width: number) => Math.max(0, Math.min(at(day) - 7, w - width));
    // How late it is stands under the date it is counted from, and the landing under its own mark.
    if (!own) {
      places.push({ key: `by:${r.id}`, s: from(r.due, by.width), y: lower, w: 220 * k });
      y = lower + by.height + 18;
      return;
    }
    // One before its date starts under its own mark, and how early it is stands straight after it.
    if (one < r.due) {
      places.push({ key: `lands:${r.id}`, s: from(one, lands.width), y: lower, w: Math.min(w, 280 * k) });
      y = lower + lands.height + 18;
      return;
    }
    const start = from(r.due, by.width);
    const beside = right(one, lands.width);
    // Where a short row leaves no room for both, the second takes the next line.
    const below = start + by.width + 12 > beside - lands.width ? by.height : 0;
    places.push({ key: `by:${r.id}`, s: start, y: lower, w: 220 * k }, { key: `lands:${r.id}`, s: beside, y: lower + below, w: Math.min(w, 240 * k), a: 'end' });
    y = lower + Math.max(by.height, below + lands.height) + 18;
  });
  return { height: Math.max(0, y - 18), shapes, places };
}

