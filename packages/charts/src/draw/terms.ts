import { round } from '../geometry';
import { monthStarts } from '../time';
import { contractDay, diamond, touching } from './marks';
import { across, box, dayScale, down, namedMonths, type Shape } from './shapes';
import { flags, type Flown } from './flags';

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
  /** The day it was met, where that isn't its own: its mark stands there, and the contract's on the contract's day. */
  metOn?: number | null;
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
  /** How tall a line of words is, and how wide the gap between two of them. */
  line: number;
  space: number;
  /** How wide a date is as it is said, and what follows it, each on a line of its own: how wide its words are. */
  day: (i: number) => number;
  name: (i: number) => readonly (readonly number[])[];
  /** How tall a share's name comes out in a column, and how wide the longest word of it is. */
  foot: (i: number, room: number) => number;
  word: (i: number) => number;
  /** How wide a month's name is, with its year or without. */
  month: (on: number, year: boolean) => number;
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
  names: (TermPlace & Pick<Flown, 'h' | 'end' | 'lines'>)[];
  months: { on: number; s: number; y: number; year: boolean }[];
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

/** Between the names of two shares. */
const APART = 8;

/**
 * Where the name of each share stands: under its own box, and as wide. One whose longest word is wider than its box takes
 * the room it lacks from its neighbours, which keep what their own words need, so that no name lies on another's.
 */
function feetOf(boxes: readonly { x: number; w: number }[], width: number, word: (i: number) => number): { from: number; to: number }[] {
  const feet = boxes.map((b, i) => {
    const own = Math.min(Math.max(b.w - APART, word(i)), width);
    const from = Math.min(width - own, Math.max(0, b.x + b.w / 2 - own / 2));
    return { from, to: from + own };
  });
  const over = (i: number) => feet[i]!.to + APART - feet[i + 1]!.from;
  const spare = (i: number) => Math.max(0, feet[i]!.to - feet[i]!.from - word(i));
  // From the start each gives what it can to the one before it and is pushed on by the rest; from the end, back again.
  for (let i = 0; i < feet.length - 1; i++) {
    if (over(i) <= 0) continue;
    feet[i + 1]!.from += Math.min(over(i), spare(i + 1));
    feet[i]!.to -= Math.min(Math.max(0, over(i)), spare(i));
    const rest = Math.max(0, over(i));
    feet[i + 1]!.from += rest;
    feet[i + 1]!.to += rest;
  }
  for (let i = feet.length - 1, end = width; i >= 0; end = feet[i]!.from - APART, i--) {
    const past = Math.max(0, feet[i]!.to - end);
    const gives = Math.min(past, spare(i));
    feet[i]!.to -= past;
    feet[i]!.from -= past - gives;
  }
  return feet;
}

/** The dates over their line, and the fee under it. */
export function terms(facts: TermFacts, room: TermRoom): TermsDrawn {
  const { width: w, scale: k } = room;
  const { dates, today } = facts;
  const first = Math.min(today, ...dates.map((d) => Math.min(d.on, d.metOn ?? d.on)));
  const last = Math.max(today, ...dates.map((d) => Math.max(d.on, d.or ?? 0, d.metOn ?? 0)));
  const from = first - 2;
  const to = last + Math.max(14, Math.round((last - first) * 0.14));
  const X = dayScale(from, to, 0, w);
  const at = dates.map((d) => X.at(d.on));
  // One that was missed says so before any other has its name, then the next of them and the last.
  const next = dates.findIndex((d) => d.on >= today);
  const { of, tall } = flags(
    dates.map((d, i) => ({ x: at[i]!, head: room.day(i), after: room.name(i), first: missed(d, today) || i === next || i === dates.length - 1, rather: d.on >= today })),
    { width: w, scale: k, line: room.line, space: room.space },
  );
  const Y = Math.max(tall + 2, 26);
  const T = X.at(today);

  const under: Shape[] = [];
  const over: Shape[] = [];
  const names = of.map(({ i, up, ...one }) => {
    const late = missed(dates[i]!, today);
    under.push({ d: down(at[i]!, Y - up + 3, Y), line: late ? 'late' : 'planned', width: late ? 1.75 : 1.25 });
    return { ...one, i, y: Y - up };
  });
  under.push({ d: across(0, w, Y), line: 'planned', width: 1.5 });
  over.push({ d: box(0, Y - 2.5, Math.max(T, 2), 5, 2.5), fill: 'ink' });
  dates.forEach((date, i) => {
    const second = date.or === null ? null : X.at(date.or);
    if (date.left != null) over.push(...diamond('left', X.at(date.left), Y, { r: 5 }));
    if (second !== null && !touching(at[i]!, second)) over.push(contractDay(second, Y));
    const met = X.at(date.metOn ?? date.on);
    if (date.met) over.push(...(touching(at[i]!, met) ? [] : [contractDay(at[i]!, Y)]), ...diamond('met', met, Y));
    else over.push(contractDay(at[i]!, Y));
  });
  over.push({ d: down(T, Y - 12, Y + 14), line: 'today', width: 2.5, round: true });

  const by = Y + 9;
  // One whose name would stand under Today is left out with its mark.
  const near = (x: number, own: number) => x > T - own - 10 && x < T + 52 * k;
  const shown = namedMonths(monthStarts(from, to), X.at, room.month).filter(({ x, w: own }) => x < w - own - 8 && !near(x, own));
  under.push(...shown.map(({ x }): Shape => ({ d: down(x, by + 3, by + 3 + 11 * k), line: 'planned', width: 1 })));
  const months = shown.map(({ on, x, year }) => ({ on, s: x + 5, y: by, year }));

  if (facts.shares.length === 0) {
    return { height: by + 20 * k, under, over, names, months, today: { s: T + 6, y: by }, shares: [], feet: [] };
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
  const feet = feetOf(bar.boxes, w, room.word).map(({ from, to }, i) => ({ i, s: (from + to) / 2, y: B + H + 8, w: to - from }));
  return {
    height: B + H + 8 + Math.max(...feet.map((f) => room.foot(f.i, f.w))),
    under,
    over,
    names,
    months,
    today: { s: T + 6, y: by },
    shares: bar.boxes.map((b, i) => ({ i, s: b.x + b.w / 2, y: B + H / 2, w: b.w, met: b.met })),
    feet,
  };
}
