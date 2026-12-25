import { across, box, down, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';

/**
 * What a sprint can hold (docs/ui/pages/workbench.md section 4): an open box as tall as the most the team has finished lately,
 * one step a point. What the sprint that runs may leave behind lies at its foot, dashed because it may still be done; what is
 * chosen lies on it, in a whole line. The average and the last sprints stand on its edge. It is never full in red: past the
 * average it only says by how much.
 */
export interface HeldItem {
  key: string;
  /** Its points, or one for an item where items are counted. Nothing where it has no estimate: it lies in the box as thin as a line of words, and counts for nothing. */
  size: number | null;
  /** It comes back only if the sprint that runs doesn't finish it. */
  dashed: boolean;
}

export interface HoldData {
  items: readonly HeldItem[];
  average: number | null;
  /** What the last sprints finished, where that is counted the same way. */
  past: readonly { key: string; done: number }[];
}

export interface HoldSlot {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HoldLayout {
  height: number;
  shapes: Shape[];
  /** `average` and `past:<key>`. */
  places: WorkPlace[];
  slots: HoldSlot[];
}

const WALL = 2;
const PAD = 5;
const CORNER = 13;
/** Between the box's edge and the words that stand on it. */
const TICK = 10;

/** The height of a point: as asked for, and less where that would make the box taller than it may be. */
export function stepOf({ items, average, past }: HoldData, step: number, tallest: number): number {
  const top = topOf({ items, average, past });
  return Math.max(6, Math.min(step, tallest / top));
}

const sizeOf = (i: HeldItem) => i.size ?? 0;
const total = (items: readonly HeldItem[]) => items.reduce((sum, i) => sum + sizeOf(i), 0);
/** The box is open above the best sprint, or above what is in it. */
const topOf = ({ items, average, past }: HoldData): number => Math.max(1, Math.max(average ?? 0, ...past.map((p) => p.done)) + 1, total(items) + 1);

export function layHold(room: WorkRoom, data: HoldData, step: number): HoldLayout {
  const { width, small } = room;
  const { average, past } = data;
  // Those with no estimate lie at the foot, so that everything over them stands on the scale.
  const items = [...data.items].sort((a, b) => Number(a.size !== null) - Number(b.size !== null));
  const size = (key: string, or: number) => room.sizeOf(key) ?? { width: or, height: small };
  const keys = [...(average === null ? [] : ['average']), ...past.map((p) => `past:${p.key}`)];
  // Half of the width at most, so large letters leave the box its own.
  const most = width / 2 - TICK - 6;
  const side = keys.length ? Math.min(most, Math.max(...keys.map((key) => size(key, 74).width))) + TICK + 6 : 0;
  const W = width - side;
  const least = small + 6;
  const top = topOf(data);
  const thin = items.filter((i) => i.size === null).length * least;
  const base = top * step + thin + 6;
  const mouth = Math.max(average ?? 0, ...past.map((p) => p.done));
  const shapes: Shape[] = [];
  const slots: HoldSlot[] = [];
  let y = base - PAD + 1;
  for (const item of items) {
    const h = item.size === null ? least : item.size * step;
    y -= h;
    const slot = { key: item.key, x: PAD + 1, y: y + 1, w: W - 2 * (PAD + 1), h: Math.max(3, h - 4) };
    slots.push(slot);
    shapes.push({ d: box(slot.x + 0.75, slot.y + 0.75, slot.w - 1.5, Math.max(1.5, slot.h - 1.5), Math.min(9, slot.h / 2)), line: item.dashed ? 'planned' : 'ink', width: 1.5, ...(item.dashed ? { dash: '4 4' } : { fill: 'raised' }) });
  }
  const at = (points: number) => base - PAD + 1 - thin - points * step;
  const rim = Math.max(1, at(mouth || top - 1) - 6);
  const wall = `M1 ${rim.toFixed(1)}V${(base - CORNER).toFixed(1)}a${CORNER} ${CORNER} 0 0 0 ${CORNER} ${CORNER}H${(W - 1 - CORNER).toFixed(1)}a${CORNER} ${CORNER} 0 0 0 ${CORNER} ${-CORNER}V${rim.toFixed(1)}`;
  shapes.unshift({ d: wall, line: 'ink', width: WALL, round: true });

  const places: WorkPlace[] = [];
  const marks = [...past.map((p) => ({ key: `past:${p.key}`, y: at(p.done) })), ...(average === null ? [] : [{ key: 'average', y: at(average) }])];
  for (const p of past) shapes.push({ d: across(W + 2, W + TICK, at(p.done)), line: 'planned', width: 1.5 });
  if (average !== null) shapes.push({ d: across(0, W + TICK, at(average)), line: 'ink', width: 1.5 });
  // Their words keep off each other: the lowest first, and down again from the top where that has no more room.
  const said = marks.sort((a, b) => b.y - a.y || Number(b.key === 'average') - Number(a.key === 'average')).map((mark) => ({ ...mark, half: size(mark.key, 74).height / 2 }));
  let edge = Infinity;
  for (const mark of said) {
    mark.y = Math.min(mark.y, edge - mark.half);
    edge = mark.y - mark.half;
  }
  edge = 0;
  for (const mark of [...said].reverse()) {
    mark.y = Math.max(mark.y, edge + mark.half);
    edge = mark.y + mark.half;
  }
  for (const { key, y: middle } of said) places.push({ key, s: W + TICK + 4, y: middle, w: most, mid: true, silent: true });
  return { height: base + WALL, shapes, places, slots };
}

export interface LyingLayout {
  height: number;
  shapes: Shape[];
  /** `average`, and `size:<key>` for an item with room for its figure. `share`: how large the figure may stand in a narrow one, of its own size. */
  places: (WorkPlace & { share?: number })[];
}

/** An item's figure is in letters of 14, and none is ever smaller than 13. */
const FIGURE = { of: 14, least: 13 };

/** The same box lying down, for a phone: it stays under the page's name while the backlog goes by. */
export function layLying(room: WorkRoom, { items, average, past }: HoldData): LyingLayout {
  const { width, small } = room;
  const most = Math.max(1, average ?? 0, ...past.map((p) => p.done), total(items));
  const unit = (width - 6) / most;
  const said = room.sizeOf('average') ?? { width: 84, height: small };
  const top = average === null ? 2 : said.height + 7;
  const tall = Math.max(30, small + 10);
  const foot = top + tall + 9;
  const shapes: Shape[] = [{ d: `M${width - 1} ${top}H13a12 12 0 0 0 -12 12V${foot - 12}a12 12 0 0 0 12 12H${width - 1}`, line: 'ink', width: WALL, round: true }];
  const places: LyingLayout['places'] = [];
  let x = 5;
  for (const { key, size, dashed } of items) {
    if (!size) continue;
    const w = Math.max(3, size * unit - 4);
    shapes.push({ d: box(x + 0.75, top + 5.25, w - 1.5, tall - 1.5, Math.min(8, w / 2)), line: dashed ? 'planned' : 'ink', width: 1.5, ...(dashed ? { dash: '4 4' } : { fill: 'raised' }) });
    const words = room.sizeOf(`size:${key}`)?.width ?? 9;
    // One point is as wide as ever when the letters are twice as large, so its figure grows as far as it lets it. The
    // figure is measured in more room than the box has, or a wide one would seem to fit.
    const share = words + 4 <= w ? 1 : (w - 2) / words;
    if (share === 1 || share * FIGURE.of * room.scale >= FIGURE.least) places.push({ key: `size:${key}`, s: x + w / 2, y: top + 4.5 + tall / 2, w: Math.max(w, small * 4), a: 'mid', mid: true, silent: true, ...(share < 1 ? { share } : {}) });
    x += size * unit;
  }
  if (average !== null) {
    const at = 3 + average * unit;
    shapes.push({ d: down(at, top - 3, foot + 3), line: 'ink', width: 1.5 });
    places.push({ key: 'average', s: Math.min(Math.max(0, at - said.width / 2), width - said.width), y: 0, w: width, silent: true });
  }
  return { height: foot + 4, shapes, places };
}
