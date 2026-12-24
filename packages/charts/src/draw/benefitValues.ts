import { round } from '../geometry';
import type { DrawnFrame, DrawnLabel } from './benefitTracks';
import { across, box, down, type Shape } from './shapes';

/**
 * One benefit period by period, from zero, with its target across it (docs/ui/pages/roles.md section 14). A measured value
 * ends its bar square and has its figure on it, the one from before is grey, and a period with neither keeps its place. Where
 * the figures no longer fit beside each other the periods turn into rows, and where a row has no room for its bar between
 * its name and its figure the bar goes under both.
 */
export interface ValuePlace {
  value: number | null;
  /** From before measuring started. */
  before: boolean;
  /** The target's day falls in it: its bar is still to come. */
  target: boolean;
  /** Words stand in its place. */
  note: boolean;
}

/** `split` is a period's name on two lines: "Sep" over "before". */
export type ValuePiece = { is: 'target' } | { is: 'event' } | { is: 'name'; i: number; split?: true } | { is: 'value' | 'note'; i: number };

export interface ValuePen {
  width: (piece: ValuePiece) => number;
  height: (piece: ValuePiece, room: number) => number;
}

export interface ValuesOf {
  places: readonly ValuePlace[];
  target: number | null;
  /** How many places stand before what the page marks, such as go-live; null where nothing is marked. */
  event: number | null;
}

interface Room {
  width: number;
  scale: number;
  lines: { small: number; note: number };
}

/** The columns one drawing holds. */
const MOST = 14;
/** From here on a drawing has the taller columns. */
const WIDE = 560;
const DOTS = '2 5';
/** Between a target's name and its line. */
const OVER = 5;

export function benefitValues(of: ValuesOf, room: Room, pen: ValuePen): DrawnFrame<ValuePiece> {
  if (!of.places.some(({ value }) => value !== null)) return { height: 0, under: [], over: [], labels: [] };
  return columns(of, room, pen) ?? rows(of, room, pen);
}

/** From the lowest figure or zero to the highest. */
function spanOf({ places, target }: ValuesOf): { low: number; high: number } {
  const figures = [0, ...places.flatMap(({ value }) => (value === null ? [] : [value])), ...(target === null ? [] : [target])];
  const [low, high] = [Math.min(...figures), Math.max(...figures)];
  return low === high ? { low, high: low + 1 } : { low, high };
}

const solid = (d: string, before: boolean): Shape => ({ d, fill: before ? 'mute' : 'ink' });
const toCome = (x: number, y: number, w: number, h: number, r: number): Shape => ({ d: box(x + 0.75, y + 0.75, Math.max(0, w - 1.5), Math.max(0, h - 1.5), r), line: 'ink', width: 1.5, dash: '4 4' });
/** A target's dots over a bar that reaches past it, along a level or an upright run. */
const through = (from: number, to: number, at: number, upright = false): Shape => {
  let d = '';
  for (let dot = from + 2.5; dot + 2 <= to; dot += 7) d += upright ? `M${round(at - 0.75)} ${round(dot)}h1.5v2h-1.5Z` : `M${round(dot)} ${round(at - 0.75)}h2v1.5h-2Z`;
  return { d, fill: 'ground' };
};

/** Nothing where the figures and the names don't fit beside each other. */
function columns(of: ValuesOf, { width, scale: k, lines }: Room, pen: ValuePen): DrawnFrame<ValuePiece> | null {
  const { places, target, event } = of;
  if (places.length > MOST) return null;
  const named = target === null ? 0 : pen.width({ is: 'target' }) + 1;
  const { low, high } = spanOf(of);
  const tall = width / k < WIDE ? 170 : 220;
  const top = lines.small + 34 * k;
  const Y = (value: number) => top + tall - ((value - low) / (high - low)) * tall;
  const base = Y(0);
  const valueH = pen.height({ is: 'value', i: places.findIndex(({ value }) => value !== null) }, width);
  const line = target === null ? base : Y(target);

  const fit = (across_: number) => {
    const step = across_ / places.length;
    const names = places.map((_, i): ValuePiece | null => {
      const [whole, split]: ValuePiece[] = [{ is: 'name', i }, { is: 'name', i, split: true }];
      return pen.width(whole!) + 4 <= step ? whole! : pen.width(split!) + 4 <= step ? split! : null;
    });
    const figures = places.every(({ value }, i) => value === null || pen.width({ is: 'value', i }) + 4 <= step);
    // Words in an empty place take several short lines, never more than the place is tall.
    const notes = places.every(({ note }, i) => !note || (step >= 44 * k && pen.height({ is: 'note', i }, step - 6) <= Math.min(tall, 5 * lines.small)));
    return figures && notes && names.every((name) => name !== null) ? { step, names: names as ValuePiece[] } : null;
  };
  // Over its line at the end, unless a column there stands in the way; then past the line's end.
  const inTheWay = (step: number) =>
    places.some(({ value, note }, i) => {
      if ((i + 1) * step <= width - named - 6) return false;
      const [head, foot] = value !== null ? [Y(Math.max(0, value)) - valueH, Y(Math.min(0, value))] : note ? [base - pen.height({ is: 'note', i }, step - 6) - 6, base] : [0, 0];
      return head < line && foot > line - lines.note - OVER;
    });
  let room = width;
  let set = fit(room);
  const aside = !!set && target !== null && inTheWay(set.step);
  if (aside) {
    room = width - named - 14;
    set = width / k >= WIDE ? fit(room) : null;
  }
  if (!set) return null;
  const { step, names } = set;

  const under: Shape[] = [];
  const over: Shape[] = [];
  const labels: DrawnLabel<ValuePiece>[] = [];
  const cw = Math.min(72, step * 0.62);
  const floor = top + tall;
  places.forEach(({ value, before, target: due, note }, i) => {
    const x = i * step + (step - cw) / 2;
    const mid = x + cw / 2;
    if (value !== null) {
      const [head, foot] = [Y(Math.max(0, value)), Y(Math.min(0, value))];
      under.push(solid(box(x, head, cw, Math.max(1.5, foot - head), 3), before));
      if (target !== null && head < line - 2 && foot > line + 2) over.push(through(x, x + cw, line));
      const w = pen.width({ is: 'value', i }) + 1;
      labels.push({ key: `value:${i}`, piece: { is: 'value', i }, s: mid, y: head - valueH - 1, w, a: 'mid' });
    } else if (due && target !== null) {
      const [head, foot] = [Math.min(line, base), Math.max(line, base)];
      if (foot - head > 3) under.push(toCome(x, head, cw, foot - head, 3));
    }
    if (note) {
      const h = pen.height({ is: 'note', i }, step - 6);
      labels.push({ key: `note:${i}`, piece: { is: 'note', i }, s: mid, y: base - h - 6, w: step - 6, a: 'mid' });
    }
    labels.push({ key: `name:${i}`, piece: names[i]!, s: mid, y: floor + 6, w: step - 2, a: 'mid' });
  });
  under.push({ d: across(0, room, base), line: 'ink', width: 1.5 });
  if (target !== null) {
    under.push({ d: across(0, aside ? room + 6 : width, line), line: 'ink', width: 1.5, dash: DOTS });
    labels.push(aside ? { key: 'target', piece: { is: 'target' }, s: width, y: line, w: named, a: 'end', mid: true } : { key: 'target', piece: { is: 'target' }, s: width, y: line - lines.note - OVER, w: named, a: 'end' });
  }
  if (event !== null) {
    const x = Math.min(room, event * step);
    const w = pen.width({ is: 'event' }) + 1;
    under.unshift({ d: down(x, lines.small + 6, floor), line: 'planned', width: 1.5 });
    labels.push({ key: 'event', piece: { is: 'event' }, s: Math.max(w / 2, Math.min(width - w / 2, x)), y: 0, w, a: 'mid' });
  }
  const nameH = Math.max(...names.map((name) => pen.height(name, step - 2)));
  return { height: Math.ceil(floor + 6 + nameH), under, over, labels };
}

const THICK = 14;

/** A row a period: its name, its bar and its figure. */
function rows(of: ValuesOf, { width, scale: k, lines }: Room, pen: ValuePen): DrawnFrame<ValuePiece> {
  const { places, target } = of;
  const { low, high } = spanOf(of);
  const names = Math.max(...places.map((_, i) => pen.width({ is: 'name', i }))) + 12;
  const figures = Math.max(...places.map(({ value }, i) => (value === null ? 0 : pen.width({ is: 'value', i })))) + 14;
  const apart = width - names - figures < 130;
  const [from, to] = apart ? [0, width] : [names, width - figures];
  const X = (value: number) => from + ((value - low) / (high - low)) * (to - from);
  const goal = target === null ? null : X(target);

  const under: Shape[] = [];
  const over: Shape[] = [];
  const labels: DrawnLabel<ValuePiece>[] = [];
  const headed = goal === null ? 0 : Math.min(width, pen.width({ is: 'target' }) + 1);
  const headH = goal === null ? 0 : pen.height({ is: 'target' }, headed);
  if (goal !== null) labels.push({ key: 'target', piece: { is: 'target' }, s: Math.max(headed / 2, Math.min(width - headed / 2, goal)), y: 0, w: headed, a: 'mid' });
  const bars = ({ value, before, target: due }: ValuePlace, y: number) => {
    const end = value ?? (due ? target : null);
    if (end === null) return;
    const [a, b] = [Math.min(X(0), X(end)), Math.max(X(0), X(end))];
    if (value === null) under.push(toCome(a, y, b - a, THICK, 2));
    else under.push(solid(box(a, y, Math.max(1.5, b - a), THICK, 2), before));
    if (value !== null && goal !== null && a < goal - 2 && b > goal + 2) over.push(through(y, y + THICK, goal, true));
  };
  let y = headH ? headH + 10 : 0;
  /** Where the target's line stops for words. */
  const stops: [number, number][] = [];

  if (apart) {
    // The target is marked on each bar: a line through every name would cross its words.
    places.forEach((place, i) => {
      const { value, note } = place;
      const [nameW, wordsW] = [pen.width({ is: 'name', i }) + 1, value !== null ? pen.width({ is: 'value', i }) + 1 : note ? pen.width({ is: 'note', i }) + 1 : 0];
      const beside = nameW + wordsW + 14 <= width;
      labels.push({ key: `name:${i}`, piece: { is: 'name', i }, s: 0, y, w: Math.min(nameW, width) });
      let h = pen.height({ is: 'name', i }, Math.min(nameW, width));
      if (wordsW) {
        const piece: ValuePiece = value !== null ? { is: 'value', i } : { is: 'note', i };
        const w = Math.min(wordsW, width);
        if (beside) h = Math.max(h, pen.height(piece, w));
        labels.push({ key: `${piece.is}:${i}`, piece, s: beside ? width : 0, y: beside ? y : y + h, w, ...(beside ? { a: 'end' as const } : {}) });
        if (!beside) h += pen.height(piece, w);
      }
      y += h + 4;
      if (value !== null || (place.target && target !== null)) {
        bars(place, y);
        if (goal !== null) {
          const at = Math.max(1, Math.min(width - 1, goal));
          under.push({ d: down(at, y - 4, y), line: 'ink', width: 2 }, { d: down(at, y + THICK, y + THICK + 4), line: 'ink', width: 2 });
        }
        y += THICK + 4;
      }
      y += i < places.length - 1 ? 12 : 1;
    });
    return { height: Math.ceil(y), under, over, labels };
  }

  const row = Math.max(34, 30 * k);
  places.forEach((place, i) => {
    const { value, note } = place;
    const mid = y + row / 2;
    labels.push({ key: `name:${i}`, piece: { is: 'name', i }, s: 0, y: mid, w: names - 6, mid: true });
    bars(place, mid - THICK / 2);
    if (value !== null) {
      const w = figures - 6;
      const s = Math.max(X(0), X(value)) + 8;
      const own = pen.width({ is: 'value', i }) + 1;
      labels.push({ key: `value:${i}`, piece: { is: 'value', i }, s, y: mid, w: own, mid: true });
      if (goal !== null && goal > s - 5 && goal < s + Math.min(own, w) + 5) stops.push([mid - lines.note / 2, mid + lines.note / 2]);
    } else if (note) {
      const w = width - from;
      const h = pen.height({ is: 'note', i }, w);
      labels.push({ key: `note:${i}`, piece: { is: 'note', i }, s: from, y: mid, w, mid: true });
      if (goal !== null && goal < from + Math.min(w, pen.width({ is: 'note', i }) + 1) + 5) stops.push([mid - h / 2, mid + h / 2]);
    }
    y += row;
  });
  if (goal !== null) {
    let at = headH + 4;
    for (const [a, b] of [...stops, [y - 4, y] as [number, number]]) {
      if (a - at > 4) under.push({ d: down(goal, at, a), line: 'ink', width: 1.5, dash: DOTS });
      at = b;
    }
  }
  return { height: Math.ceil(round(y)), under, over, labels };
}
