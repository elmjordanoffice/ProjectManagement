import { marks, most } from '@almodeer/tokens';
import { estimateTextWidth } from '../../geometry';
import { diamond, stone, stoneWidth, type StoneState } from '../marks';
import { down, type Shape } from '../shapes';
import { sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

/**
 * Every commitment on one ground line, in the order of its date, a gap between the months (docs/ui/pages/roles.md
 * section 7). Each keeps the stone of its state, so what is past its date stands up out of the line, and today is the
 * line between what was due and what is to come. On a phone each month has a line of its own, with the contract's days in
 * it at the end. Past twenty in a month nobody counts stones: each state then stands once, with its number.
 */
export interface MonthsData {
  /** Today, "2027-03-10". */
  today: string;
  items: readonly { on: string; state: StoneState }[];
  /** The months in which the contract gives a day, "2027-03". */
  contract: readonly string[];
  /** A month's name. */
  monthName: (month: string) => string;
}

export interface MonthsLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
}

/** The order the states are counted in, where stones give way to numbers. */
const ORDER = ['done', 'late', 'risk', 'open'] as const;

const EACH = 24;
/** The room of a stone with what parts it from its number and from the next one, at the size it is drawn in. */
const STONE = 26;
/** How far such a stone may give way before the row does. */
const SMALLEST = 0.7;

export function layMonths(room: WorkRoom, { today, items, contract, monthName }: MonthsData): MonthsLaid {
  const { width, scale: k, small, note } = room;
  const size = sizeIn(room);
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  const groups: { month: string; items: MonthsData['items'][number][] }[] = [];
  for (const item of [...items].sort((a, b) => a.on.localeCompare(b.on))) {
    const month = item.on.slice(0, 7);
    if (groups.at(-1)?.month !== month) groups.push({ month, items: [] });
    groups.at(-1)!.items.push(item);
  }
  if (groups.length === 0) return { height: 0, shapes, places };
  const now = { line: 'today', width: 2, round: true } as const;
  const need = items.length * EACH + groups.length * 18;
  const full = Math.max(...groups.map((g) => g.items.length));
  const nameOf = (month: string) => size(`name:${month}`).width || estimateTextWidth(monthName(month), 14 * k);
  const nameW = Math.max(...groups.map((g) => nameOf(g.month))) + 18;
  const rows = width / k < Math.min(700, need * 0.8);
  const step = Math.min(EACH * k, (width - nameW - 8) / full);

  if (full > most.stones || (rows ? step < 17 : width / items.length < 15)) {
    const number = estimateTextWidth(String(Math.max(...groups.flatMap((g) => ORDER.map((state) => g.items.filter((x) => x.state === state).length)))), 16 * k);
    // The stones give way to the numbers, down to a size. Where that isn't enough, in large letters on a phone, each month's numbers stand under its name.
    const under = (width - nameW) / ORDER.length < STONE * SMALLEST * k + number;
    const from = under ? 0 : nameW;
    const col = Math.min(96 * k, (width - from) / ORDER.length);
    const s = Math.min(k, (col - number) / STONE);
    const line = Math.max(34 * k, note + 12) + (under ? note : 0);
    let y = 4;
    for (const g of groups) {
      const middle = y + note / 2;
      const counted = middle + (under ? note : 0);
      places.push({ key: `name:${g.month}`, s: 0, y: middle, w: under ? width : nameW, mid: true });
      ORDER.forEach((state, i) => {
        if (!g.items.some((x) => x.state === state)) return;
        const x = from + i * col + 10 * s;
        shapes.push(stone(state, x, counted + marks.stone.flat[1] * 0.6 * s, s));
        places.push({ key: `count:${g.month}:${state}`, s: x + 14 * s, y: counted, w: col - 24 * s, mid: true });
      });
      if (g.month === today.slice(0, 7)) shapes.push({ d: down(nameW - 8, middle - note / 2, middle + note / 2), ...now });
      y += line;
    }
    return { height: y - (line - note * (under ? 2 : 1)) + 4, shapes, places };
  }

  if (rows) {
    const s = Math.min(1.1 * k, step / 19);
    const line = Math.max(34, note + 10);
    let y = 6;
    for (const g of groups) {
      const middle = y + line / 2 - 3;
      const base = middle + 5 * s;
      places.push({ key: `name:${g.month}`, s: 0, y: middle, w: nameW, mid: true });
      const at = (i: number) => nameW + 8 * k + i * step;
      g.items.forEach((item, i) => {
        shapes.push(stone(item.state, at(i), base, s));
        const next = g.items[i + 1];
        if (item.on < today && next && next.on >= today) shapes.push({ d: down(at(i + 0.5), base - marks.stone.upright[1] * s - 4, base + 4), ...now });
      });
      // The contract's days stand at the line's end, where the stones leave them their room.
      const own = size(`own:${g.month}`).width;
      if (contract.includes(g.month) && at(g.items.length - 0.5) + own + 34 <= width) {
        places.push({ key: `own:${g.month}`, s: width, y: middle, w: width - nameW, a: 'end', mid: true });
        shapes.push(...diamond('promised', width - own - 17, middle, { r: 4.5 }));
      }
      y += line;
    }
    return { height: y, shapes, places };
  }

  const grow = Math.min(1.5, (width / need) * 1.02);
  const wide = Math.min(34, (width - groups.length * 16 * grow) / items.length);
  // Where nothing of today's month was due yet, today stands in that month still: after the tick at its start, before its first stone.
  const month = today.slice(0, 7);
  const opens = groups.some((g, i) => i > 0 && g.month === month && g.items[0]!.on >= today);
  const inside = opens ? 14 * k : 0;
  const gap = (width - items.length * wide - inside) / groups.length;
  const s = Math.min(1.7, wide / 19);
  const base = small + 14 + marks.stone.upright[1] * s;
  let x = 0;
  let line: number | null = null;
  let last: string | null = null;
  const starts = groups.map((g) => {
    const start = x;
    if (opens && g.month === month) {
      line = x + inside / 2;
      x += inside;
    }
    g.items.forEach((item, i) => {
      if (line === null && last && last < today && item.on >= today) line = x - (i === 0 ? gap / 2 : 0);
      shapes.push(stone(item.state, x + wide / 2, base, Math.min(s, wide / (stoneWidth('open') + 3))));
      last = item.on;
      x += wide;
    });
    x += gap;
    return start;
  });
  // A month's name needs its own room: with large text only every second one is named, always evenly.
  const fits = (each: number) => groups.every((g, i) => i % each !== 0 || i + each >= groups.length || starts[i]! + 14 + nameOf(g.month) <= starts[i + each]!);
  const each = [1, 2, 3].find(fits) ?? 4;
  groups.forEach((g, i) => {
    if (i % each !== 0) return;
    shapes.push({ d: down(starts[i]! + 1, base + 12, base + 12 + 14 * k), line: 'planned', width: 1 });
    places.push({ key: `name:${g.month}`, s: Math.min(starts[i]! + 7, width - nameOf(g.month)), y: base + 10, w: nameOf(g.month) + 8, silent: true });
  });
  if (line !== null) {
    const mark = todayMark(room, line, small + 6, base + 6, { wordY: 0 });
    shapes.push(mark.shape);
    places.push({ ...mark.place, silent: true });
  }
  return { height: base + 12 + small, shapes, places };
}
