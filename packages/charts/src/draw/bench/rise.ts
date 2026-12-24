import { dayNumber } from '../../time';
import { across, down, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';

/**
 * A release on its way (docs/delivery-and-agile.md section 8.4): what each sprint left done stands solid, and on it, in
 * outline, the sprints it still takes at the pace so far, up to the line of all there is to do. So the likely date is
 * never drawn without the steps it was reached by.
 */

export interface RisePoint {
  day: string;
  scope: number;
  done: number;
}

export interface RiseStep {
  /** Where the sprint before it ends; nothing where it begins today. */
  from: string | null;
  day: string;
  done: number;
}

export interface Pace {
  /** What each of the coming sprints, or weeks, is counted on to finish. */
  each: number;
  done: number;
  scope: number;
  /** What the releases before this one still need, which is done first. */
  before: number;
}

/** What is done by each of the days ahead, at the pace so far, until all of it is. */
export function stepsAhead({ each, done, scope, before }: Pace, days: readonly string[]): RiseStep[] {
  const steps: RiseStep[] = [];
  for (const [i, day] of days.entries()) {
    const by = Math.min(scope, done + Math.max(0, each * (i + 1) - before));
    if (by > done) steps.push({ from: days[i - 1] ?? null, day, done: by });
    if (by >= scope) break;
  }
  return steps;
}

export interface RiseData {
  /** What was done and what there was to do, sprint by sprint and then today. */
  points: readonly RisePoint[];
  ahead: readonly RiseStep[];
  /** Today, while it isn't delivered. */
  today: string | null;
  /** Its milestone's date. */
  due: string | null;
}

export interface RiseLayout {
  height: number;
  shapes: Shape[];
  /** `today`, `due`, `likely`, `scope`, `done` or, where it stands in the solid step, `inside`, and `day:<index>` under each step, the ones ahead after those that were. */
  places: WorkPlace[];
  /** What had no room in the drawing, for whoever draws it to say beside it. */
  unsaid: string[];
}

const GAP = 3;

export function layRise(room: WorkRoom, { points, ahead, today, due }: RiseData, tall: number): RiseLayout {
  const { width, small } = room;
  const size = (key: string, or: number) => room.sizeOf(key) ?? { width: or, height: small };
  const days = [...points.map(({ day }) => day), ...ahead.map(({ day }) => day), ...(due ? [due] : [])].map(dayNumber);
  const from = Math.min(...days);
  const last = Math.max(...days, from + 1);
  // The milestone's diamond keeps its whole shape at the edge.
  const end = width - 8;
  const X = (day: string) => ((dayNumber(day) - from) / (last - from)) * end;
  const base = tall - small - 14;
  const [dueH, scopeH] = [due ? size('due', 130).height : small, size('scope', 70).height];
  const head = dueH + Math.max(small, scopeH) + 12;
  const most = Math.max(1, ...points.map(({ scope }) => scope));
  const at = (amount: number) => base - (amount / most) * (base - head);
  const shapes: Shape[] = [{ d: across(0, width, base), line: 'planned', width: 1 }];
  const places: WorkPlace[] = [];
  const unsaid: string[] = [];

  const bar = (a: number, b: number, amount: number, by: number): string => {
    const [left, right, top] = [a + GAP / 2 + by, b - GAP / 2 - by, at(amount) + by];
    const r = Math.max(0, Math.min(5, (right - left) / 2, (base - top) / 2));
    return `M${left.toFixed(2)} ${base}V${(top + r).toFixed(2)}a${r} ${r} 0 0 1 ${r} ${-r}H${(right - r).toFixed(2)}a${r} ${r} 0 0 1 ${r} ${r}V${base}Z`;
  };
  const bars: { a: number; b: number }[] = [];
  points.forEach(({ day, done }, i) => {
    if (!i) return;
    const [a, b] = [X(points[i - 1]!.day), X(day)];
    if (done > 0 && b - a > GAP) shapes.push({ d: bar(a, b, done, 0), fill: 'ink' });
    bars.push({ a, b });
  });
  const now = points.at(-1);
  for (const { from: begun, day, done } of ahead) {
    const [a, b] = [X(begun ?? now!.day), X(day)];
    if (b - a > GAP + 2) shapes.push({ d: bar(a, b, done, 0.75), line: due && day > due ? 'late' : 'control', width: 1.5 });
    bars.push({ a, b });
  }

  const likely = ahead.at(-1);
  if (now) {
    let scope = `M0 ${at(points[0]!.scope).toFixed(1)}`;
    for (const point of points.slice(1)) scope += `H${X(point.day).toFixed(1)}V${at(point.scope).toFixed(1)}`;
    shapes.push({ d: `${scope}H${Math.max(X(likely?.day ?? now.day), due ? X(due) : 0).toFixed(1)}`, line: 'ink', width: 1.5 });
    places.push({ key: 'scope', s: 0, y: at(points[0]!.scope) - scopeH - 4, w: width });
  }

  // Over the drawing: today and the milestone on the first line, the likely date on the second, so neither runs into the other.
  const beside = (key: string, x: number, y: number, or: number): { s: number; e: number } => {
    const { width: wide } = size(key, or);
    const s = Math.min(Math.max(0, x - wide / 2), width - wide);
    places.push({ key, s, y, w: width });
    return { s, e: s + wide };
  };
  const dueAt = due ? beside('due', X(due), 0, 130) : null;
  if (due) {
    shapes.push({ d: down(X(due), small + 4, base), line: 'control', width: 1.5 });
    const [x, y, r] = [X(due), base, 6];
    shapes.push({ d: `M${x.toFixed(1)} ${y - r}L${(x + r).toFixed(1)} ${y}L${x.toFixed(1)} ${y + r}L${(x - r).toFixed(1)} ${y}Z`, fill: 'paper', line: 'ink', width: 1.75 });
  }
  if (today) {
    const wide = size('today', 40).width;
    const x = X(today);
    shapes.push({ d: down(x, small + 4, base), line: 'today', width: 2 });
    const s = Math.min(Math.max(0, x - wide / 2), width - wide);
    if (!dueAt || s + wide + 8 <= dueAt.s || s >= dueAt.e + 8) places.push({ key: 'today', s, y: 0, w: width, silent: true });
  }
  if (now && now.done > 0) {
    const { a, b } = bars[points.length - 2] ?? { a: 0, b: 0 };
    const wide = (room.sizeOf('inside') ?? size('done', 60)).width;
    // Over the ones before it, unless what there was to do is written there.
    const over = at(now.done) - size('done', 60).height - 4;
    const free = over >= at(points[0]!.scope) - 2 || b - wide - 4 >= size('scope', 70).width + 8;
    // In the last solid step where there is room for it, or over the ones before it.
    if (wide + 8 <= b - a && base - at(now.done) >= small + 8) places.push({ key: 'inside', s: (a + b) / 2, y: at(now.done) + 5, w: b - a, a: 'mid' });
    else if (b - wide - 4 >= 0 && over > at(now.scope) + 2 && free) places.push({ key: 'done', s: b - wide - 4, y: over, w: width });
    else unsaid.push('done');
  }
  if (likely) {
    // Past the scope's words and today's line, and before the milestone's where it is likely by then.
    const over = Math.max(size('scope', 70).width + 12, today ? X(today) + 6 : 0);
    const wide = size('likely', 110).width;
    const edge = due && likely.day <= due ? X(due) - 6 : width;
    const s = Math.max(over, Math.min(X(likely.day), edge) - wide);
    if (s + wide <= edge) places.push({ key: 'likely', s, y: at(now!.scope) - small - 4, w: width });
    else unsaid.push('likely');
  }

  // Under each step its name, where all have room. Where not, under the last of them, and under the first while it keeps clear of that.
  const fits = bars.every(({ a, b }, i) => size(`day:${i}`, 48).width + 4 <= b - a);
  const named = bars.map(({ a, b }, i) => {
    const wide = size(`day:${i}`, 48).width;
    const mid = Math.min(Math.max(wide / 2, (a + b) / 2), width - wide / 2);
    return { mid, s: mid - wide / 2, e: mid + wide / 2 };
  });
  const final = named.at(-1);
  named.forEach((name, i) => {
    if (!fits && name !== final && (i || name.e + 8 > final!.s)) return;
    places.push({ key: `day:${i}`, s: name.mid, y: base + 10, w: width, a: 'mid', silent: true });
  });
  return { height: tall, shapes, places, unsaid };
}
