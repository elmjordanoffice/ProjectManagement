import { round } from '../geometry';
import { box, down, type Shape } from './shapes';
import { nameSteps } from './nameSteps';

/**
 * The whole budget as one bar, cut by its lines to scale: spent is solid from the start of each. Past the budget's edge
 * stands what the work would cost more, hatched because it is a forecast, with both ends it could reach. The drawing gives
 * names and proportions; the amounts stand once, in the table under it. Where it is narrow each line has a bar of its own,
 * on one scale, and those bars are the table.
 */
export interface BudgetCut {
  id: string;
  planned: number;
  spent: number;
}

/** The two totals the work could cost; neither while it is too early to say. */
export interface BudgetEnds {
  plan: number | null;
  pace: number | null;
}

/** The words of the drawing. `rest` stands for the lines there is no room for. */
export type BudgetPiece = { is: 'budget' | 'plan' | 'pace' | 'rest' } | { is: 'line'; id: string };

export interface BudgetPen {
  width: (piece: BudgetPiece) => number;
  height: (piece: BudgetPiece, room: number) => number;
}

export interface BudgetBarLabel {
  key: string;
  piece: BudgetPiece;
  s: number;
  y: number;
  w: number;
  a?: 'start' | 'end';
}

export interface BudgetRoom {
  width: number;
  scale: number;
  lines: { note: number };
}

export interface BudgetFrame {
  height: number;
  under: Shape[];
  over: Shape[];
  labels: BudgetBarLabel[];
}

/** Under this width of a drawing, with larger text counted as width taken away, a name can't stand at its own part of one bar. */
export const BUDGET_WIDE = 600;
/** The lines one bar is cut by before the last ones stand together. */
const LINES = 12;
/** A cost past this many times the budget stands at the edge, where its words give it. */
const MOST = 2;
const TALL = 44;
const LOW = 14;
/** From a stem to its name. */
const STEM = 8;

/** Strokes that rise to the reading side: what isn't there yet, and is over. */
export function hatch(x: number, y: number, w: number, h: number, every = 6, width = 1.5): Shape {
  let d = '';
  for (let i = -h + every / 2; i < w; i += every) {
    const [a, b] = [Math.max(0, i), Math.min(w, i + h)];
    if (b > a) d += `M${round(x + a)} ${round(y + h - (a - i))}L${round(x + b)} ${round(y + h - (b - i))}`;
  }
  return { d, line: 'late', width };
}

const outline = (x: number, y: number, w: number, h: number, r: number, line: 'control' | 'late' | 'ink' = 'control'): Shape => ({ d: box(x + 0.75, y + 0.75, Math.max(0, w - 1.5), h - 1.5, r), line, width: 1.5 });
const solid = (x: number, y: number, w: number, h: number, r: number): Shape => ({ d: box(x, y, w, h, r), fill: 'ink' });
/** What is over: outlined in red and hatched. */
const beyond = (x: number, y: number, w: number, h: number, r: number, every?: number): Shape[] => (w < 3 ? [{ d: down(x + w / 2, y, y + h), line: 'late', width: Math.max(1.5, w) }] : [outline(x, y, w, h, r, 'late'), hatch(x + 1.5, y + 1.5, w - 3, h - 3, every)]);

/** The first lines as they come, and what the others hold together. */
export function budgetCuts(lines: readonly BudgetCut[]): { cuts: readonly BudgetCut[]; rest: { count: number; planned: number; spent: number } | null } {
  if (lines.length <= LINES + 1) return { cuts: lines, rest: null };
  const others = lines.slice(LINES);
  const sum = (of: (line: BudgetCut) => number) => others.reduce((all, line) => all + of(line), 0);
  return { cuts: lines.slice(0, LINES), rest: { count: others.length, planned: sum((l) => l.planned), spent: sum((l) => l.spent) } };
}

export function budgetFrame(lines: readonly BudgetCut[], { plan, pace }: BudgetEnds, { width, scale: k, lines: { note } }: BudgetRoom, pen: BudgetPen): BudgetFrame {
  const budget = lines.reduce((all, line) => all + line.planned, 0);
  if (!budget) return { height: 0, under: [], over: [], labels: [] };
  const reach = Math.min(MOST * budget, Math.max(budget, plan ?? 0, pace ?? 0));
  const per = (width - 2) / reach;
  const edge = budget * per;
  const at = (sum: number) => Math.min(sum, reach) * per;
  const step = Math.max(note + 5, 25 * k);
  const under: Shape[] = [];
  const over: Shape[] = [];
  const labels: BudgetBarLabel[] = [];

  // Each end is named before its own stem, the furthest highest, so no stem runs through a word.
  const ends: { is: 'budget' | 'plan' | 'pace'; x: number }[] = [{ is: 'budget', x: edge }];
  if (plan !== null && plan > budget) ends.push({ is: 'plan', x: at(plan) });
  if (pace !== null && pace > budget) ends.push({ is: 'pace', x: at(pace) });
  const top = ends.length * step + 12;
  ends.forEach(({ is, x }, i) => {
    const y = (ends.length - 1 - i) * step;
    const s = is === 'budget' ? x + 0.5 : x - 1;
    under.push({ d: down(s, y + 4, top + (is === 'budget' ? TALL + 8 : 1)), line: is === 'budget' ? 'ink' : 'late', width: is === 'budget' ? 2 : 1.5 });
    labels.push({ key: is, piece: { is }, s: s - STEM, y, w: s - STEM, a: 'end' });
  });

  const { cuts, rest } = budgetCuts(lines);
  let x = 0;
  const places = [...cuts.map((line) => ({ ...line, piece: { is: 'line', id: line.id } as BudgetPiece })), ...(rest ? [{ id: 'rest', ...rest, piece: { is: 'rest' } as BudgetPiece }] : [])].map((line) => {
    const place = { ...line, x, w: line.planned * per };
    x += place.w;
    return place;
  });
  for (const { x: from, w, planned, spent } of places) {
    if (w <= 0) continue;
    // 3 between two parts, as far as a small one has it to give.
    const air = Math.min(1.5, w / 4);
    const r = Math.min(5, w / 4);
    under.push(outline(from + air / 2, top, w - air, TALL, r));
    const done = Math.min(1, spent / planned) * w;
    if (done > air) over.push(solid(from + air / 2, top, Math.max(1, done - air), TALL, Math.min(r, done / 3)));
  }
  if (reach > budget) {
    const end = at(reach);
    under.push(...beyond(edge + 2.5, top, end - edge - 2.5, TALL, 4));
    if (plan !== null && plan > budget && plan < reach) over.push({ d: down(at(plan), top, top + TALL), line: 'late', width: 2.5 });
  }

  const names = places
    .filter(({ planned }) => planned > 0)
    .map(({ piece, id, x: from }) => {
      const stem = from + 1.5;
      const own = pen.width(piece) + 1;
      // Near the far edge a name takes a second line, and starts before its stem where even that has no room.
      const w = Math.min(own, Math.max(width - stem - STEM, Math.min(own, 120 * k)));
      return { piece, id, x: stem, start: Math.min(stem + STEM, width - w), width: w, high: w < own ? pen.height(piece, w) : note };
    })
    .map((name) => ({ ...name, tall: Math.ceil((name.high - 1) / step) }));
  const steps = nameSteps(names);
  const first = top + TALL + 12;
  let height = top + TALL;
  names.forEach(({ piece, id, x: stem, start, width: w, high }, i) => {
    const y = first + steps[i]! * step;
    // A name that starts before its stem hangs under it.
    under.push({ d: down(stem, top + TALL + 2, start > stem ? y + note - 5 : y - 1), line: 'planned', width: 1 });
    labels.push({ key: `line:${id}`, piece, s: start, y, w });
    height = Math.max(height, y + high);
  });
  return { height: Math.ceil(height), under, over, labels };
}

/** One line's own bar: its budget as an outline, what is spent of it solid. `most` is the longest of the bars it is read beside. */
export function lineBar(width: number, { planned, spent }: Pick<BudgetCut, 'planned' | 'spent'>, most: number): { height: number; under: Shape[]; over: Shape[] } {
  const per = most > 0 ? width / most : 0;
  const all = Math.max(4, planned * per);
  const done = Math.min(planned, spent) * per;
  return { height: LOW + 1, under: [outline(0, 0, all, LOW + 1, 4)], over: done > 0 ? [solid(0, 0, Math.max(3, done), LOW + 1, Math.min(4, done / 2))] : [] };
}

/** What would be over the budget, on the same scale as the lines' own bars. */
export function overBar(width: number, by: number, most: number): { height: number; under: Shape[] } {
  return { height: LOW + 1, under: beyond(0, 0, Math.max(8, (most > 0 ? width / most : 0) * by), LOW + 1, 3) };
}

/** What a line has cost over what its work is worth, one bar under the other on one scale; what is over is hatched. */
export function worthBars(width: number, { spent, worth }: { spent: number; worth: number }, most: number): { height: number; under: Shape[] } {
  const per = most > 0 ? (width - 1) / most : 0;
  const level = Math.min(spent, worth) * per;
  const under: Shape[] = level > 0 ? [solid(0, 0, Math.max(2, level), LOW, Math.min(4, level / 2))] : [];
  if (spent > worth) under.push(...beyond(level > 0 ? level + 2 : 0, 0, Math.max(3, (spent - worth) * per - (level > 0 ? 2 : 0)), LOW, 3, 5));
  if (worth > 0) under.push(outline(0, LOW + 6, Math.max(4, worth * per), LOW, 4, 'ink'));
  return { height: LOW * 2 + 6, under };
}
