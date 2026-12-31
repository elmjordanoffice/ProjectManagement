import { round } from '../geometry';
import { monthStarts } from '../time';
import { contractDay, diamond, touching } from './marks';
import { across, box, dayScale, down, evenly, type Shape } from './shapes';
import { nameSteps } from './nameSteps';

/**
 * What was signed, on one line (docs/ui/pages/roles.md section 17): the contract's dates over it, each with its
 * name, and under it the fee as one bar cut into its shares, each joined to the date that releases it. A share
 * whose date has come is solid; one whose date was missed has a red edge; one that nothing dates is joined to
 * nothing. Dates and shares keep one order, so no two joins cross.
 */
export interface TermDate {
  /** Its day, and the other one while the contract gives two. */
  on: number;
  or: number | null;
  met: boolean;
  /** What it is for was delivered on `on` and waits for its party, so it is neither met nor missed (docs/architecture.md 3.19). */
  delivered?: boolean;
  /** A place a date stood at, once the contract no longer holds it. */
  left?: number | null;
}

export interface TermShare {
  /** Of the whole fee. */
  part: number;
  /** The date that releases it, by its place among the dates. */
  date: number | null;
  /** Its date has come, though it stands on none of the line's. */
  met?: boolean;
}

export interface TermFacts {
  today: number;
  /** In the order of their days. */
  dates: readonly TermDate[];
  shares: readonly TermShare[];
}

export interface TermRoom {
  width: number;
  /** The reader's text size. */
  scale: number;
  /** How wide a date's words come out on one line, and how tall a share's name does in a column. */
  name: (i: number) => number;
  foot: (i: number, room: number) => number;
  /** How wide a month's name is. */
  month: number;
}

export interface TermPlace {
  i: number;
  s: number;
  y: number;
  w: number;
}

export interface TermsDrawn {
  height: number;
  under: Shape[];
  over: Shape[];
  names: (TermPlace & { end: boolean })[];
  months: { on: number; s: number; y: number }[];
  today: { s: number; y: number } | null;
  shares: (TermPlace & { met: boolean })[];
  feet: TermPlace[];
}

export const missed = (date: Pick<TermDate, 'on' | 'or' | 'met' | 'delivered'>, today: number): boolean => !date.met && !date.delivered && Math.max(date.on, date.or ?? 0) < today;

/** The bar of the fee: its shares side by side, as wide as they are large. */
export function feeBar(facts: TermFacts, width: number, y: number, h: number): { shapes: Shape[]; boxes: { x: number; w: number; met: boolean; late: boolean }[] } {
  const whole = facts.shares.reduce((sum, s) => sum + s.part, 0) || 1;
  let x = 0;
  const boxes = facts.shares.map((s) => {
    const w = (s.part / whole) * width;
    const date = s.date === null ? null : (facts.dates[s.date] ?? null);
    const at = { x, w, met: s.met ?? date?.met ?? false, late: date !== null && missed(date, facts.today) && s.met !== true };
    x += w;
    return at;
  });
  const shapes = boxes.map((b): Shape => {
    const edge = b.late ? 2 : 1.5;
    const d = box(b.x + 1.5, y + edge / 2, Math.max(b.w - 3, 2), h - edge, 6);
    return b.met ? { d, fill: 'ink' } : { d, fill: 'ground', line: b.late ? 'late' : 'ink', width: edge };
  });
  return { shapes, boxes };
}

/** Under this much of the page's own points the names have no room beside each other, and the bar stands alone over rows. */
export const TERMS_WIDE = 700;

const STEP = 25;

/** The dates over their line, and the fee under it. */
export function terms(facts: TermFacts, room: TermRoom): TermsDrawn {
  const { width: w, scale: k } = room;
  const { dates, today } = facts;
  const first = Math.min(today, ...dates.map((d) => d.on));
  const last = Math.max(today, ...dates.map((d) => Math.max(d.on, d.or ?? 0)));
  const from = first - 2;
  const to = last + Math.max(14, Math.round((last - first) * 0.14));
  // The scale gives way until the name of every date stands inside the drawing.
  const end = Math.min(w - 8, ...dates.map((d, i) => ((w - 12 - room.name(i)) * (to - from)) / Math.max(1, d.on - from)));
  const X = dayScale(from, to, 0, Math.max(end, w * 0.55));
  const at = dates.map((d) => X.at(d.on));
  // A name that would still run past the end stands before its stem.
  const turned = dates.map((_, i) => at[i]! + 9 + room.name(i) > w);
  const steps = nameSteps(at.map((x, i) => ({ x, start: turned[i] ? x - room.name(i) - 9 : x + 9, width: room.name(i) })));
  const step = STEP * k;
  const Y = Math.max(0, ...steps.map((s) => s + 1)) * step + 26;
  const T = X.at(today);

  const under: Shape[] = [];
  const over: Shape[] = [];
  const names = dates.map((date, i) => {
    const y = Y - 22 - (steps[i]! + 1) * step + 4;
    const late = missed(date, today);
    under.push({ d: down(at[i]!, y + 6, Y), line: late ? 'late' : 'planned', width: late ? 1.75 : 1.25 });
    return { i, s: turned[i] ? at[i]! - 9 : at[i]! + 9, y, w: room.name(i) + 8, end: turned[i]! };
  });
  under.push({ d: across(0, w, Y), line: 'planned', width: 1.5 });
  over.push({ d: box(0, Y - 2.5, Math.max(T, 2), 5, 2.5), fill: 'ink' });
  dates.forEach((date, i) => {
    const second = date.or === null ? null : X.at(date.or);
    if (date.left != null) over.push(...diamond('left', X.at(date.left), Y, { r: 5 }));
    if (second !== null && !touching(at[i]!, second)) over.push(contractDay(second, Y));
    over.push(...(date.met ? diamond('met', at[i]!, Y) : [contractDay(at[i]!, Y)]));
  });
  over.push({ d: down(T, Y - 12, Y + 14), line: 'today', width: 2.5, round: true });

  const by = Y + 9;
  const months = evenly(monthStarts(from, to).map((on) => ({ on, x: X.at(on), w: room.month }))).filter(({ x }) => x < w - room.month - 8);
  under.push(...months.map(({ x }): Shape => ({ d: down(x, by + 3, by + 3 + 11 * k), line: 'planned', width: 1 })));
  const near = (x: number) => x > T - room.month - 10 && x < T + 52 * k;

  if (facts.shares.length === 0) {
    return { height: by + 20 * k, under, over, names, months: months.filter(({ x }) => !near(x)).map(({ on, x }) => ({ on, s: x + 5, y: by })), today: { s: T + 6, y: by }, shares: [], feet: [] };
  }
  // Each share is joined to its date by a line that leaves the axis, crosses in its own lane and comes down on the share's middle.
  const top = by + 18 * k + 12;
  const B = top + 46;
  const H = 60 * k;
  const bar = feeBar(facts, w, B, H);
  bar.boxes.forEach((b, i) => {
    const date = facts.shares[i]!.date;
    if (date === null || !dates[date]) return;
    const x = at[date]!;
    const mid = b.x + b.w / 2;
    const lane = top + 8 + (mid < x ? i : bar.boxes.length - 1 - i) * 6;
    under.push({ d: `M${round(x)} ${round(by + 18 * k - 2)}V${round(lane)}H${round(mid)}V${round(B)}`, line: b.late ? 'late' : 'ink', width: 1.5 });
  });
  under.push(...bar.shapes);
  const feet = bar.boxes.map((b, i) => {
    const own = Math.max(b.w - 8, 100 * k);
    return { i, s: Math.min(w - own / 2, Math.max(own / 2, b.x + b.w / 2)), y: B + H + 8, w: own };
  });
  return {
    height: B + H + 8 + Math.max(...feet.map((f) => room.foot(f.i, f.w))),
    under,
    over,
    names,
    months: months.filter(({ x }) => !near(x)).map(({ on, x }) => ({ on, s: x + 5, y: by })),
    today: { s: T + 6, y: by },
    shares: bar.boxes.map((b, i) => ({ i, s: b.x + b.w / 2, y: B + H / 2, w: b.w, met: b.met })),
    feet,
  };
}
