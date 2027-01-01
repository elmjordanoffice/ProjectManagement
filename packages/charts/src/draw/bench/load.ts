import { across, box, type Shape } from '../shapes';

/**
 * A person's weeks: a block for each, as tall as its days of planned work, under a line at the week's own working days.
 * None of the work has begun, so every block is an outline. What is over the line stands on it as a block of its own, in
 * the soft yellow of what is at risk. It is heavier and hatched as well, so nothing is told by the colour alone, and it is
 * never red: how much work somebody has isn't a date that was missed.
 */
export interface LoadWeek {
  /** Days of planned work in it. */
  days: number;
  /** The days it has to do them in. */
  line: number;
}

/** Weeks one after another with the same work over the line. */
export interface LoadRun {
  from: number;
  to: number;
  over: number;
}

export const daysOver = ({ days, line }: LoadWeek): number => Math.max(0, Math.round((days - line) * 10) / 10);

export function overRuns(weeks: readonly LoadWeek[]): LoadRun[] {
  const runs: LoadRun[] = [];
  weeks.forEach((week, i) => {
    const over = daysOver(week);
    if (!over) return;
    const last = runs.at(-1);
    if (last && last.to === i - 1 && last.over === over) last.to = i;
    else runs.push({ from: i, to: i, over });
  });
  return runs;
}

/** The most that is over the line, and the first weeks it lasts. */
export const worstRun = (weeks: readonly LoadWeek[]): LoadRun | null => overRuns(weeks).reduce<LoadRun | null>((most, run) => (most && most.over >= run.over ? most : run), null);

export interface LoadLook {
  width: number;
  /** A day's height. */
  unit: number;
  /** Room over the blocks for what is said of a run, or none where it is said beside the drawing. */
  lift?: number;
  /** Room over each block that is over the line for that week's own days, where no run is said. */
  count?: number;
}

export interface LoadLayout {
  height: number;
  /** One week's part of the width. */
  pitch: number;
  shapes: Shape[];
  /** The words over each run: their middle, their top, and the width they may take before they run into the blocks beside it. */
  runs: { run: LoadRun; x: number; y: number; w: number }[];
  /** The days of each week that is over the line: their middle and their top. */
  counts: { days: number; x: number; y: number }[];
}

const WIDEST = 56;
const OUTLINE = 1.5;
const HEAVY = 2;
const HATCH = 7;
/** Of the at-risk yellow: a ground the slanting lines are read on. */
export const OVER_TINT = 0.35;
export const HATCH_INK = 0.55;
/** Between the words of a run and what stands beside them. */
const APART = 8;

/** How far the words of the first and the last week may reach past the row, where space is kept free beside it. */
export const PAST_ROW = 12;

/** Where words over a run begin and end: in the middle of its weeks, and hardly past the ends of the row. */
export function runWordsAt(x: number, long: number, width: number, past: number): { from: number; to: number } {
  const from = Math.max(0 - past, Math.min(width - long + past, x - long / 2));
  return { from, to: from + long };
}

/** Which runs can be said in full, each `long` wide: those that keep clear of the blocks beside them and of each other's words. */
export function saidInFull(runs: LoadLayout['runs'], long: readonly number[], width: number, past: number): boolean[] {
  const at = runs.map((run, i) => runWordsAt(run.x, long[i]!, width, past));
  // At an end of the row the words are moved inwards, towards the block beside them.
  const clear = runs.map(({ x, w }, i) => at[i]!.from >= x - w / 2 && at[i]!.to <= x + w / 2);
  return runs.map((_, i) => clear[i]! && (i === 0 || at[i - 1]!.to + APART <= at[i]!.from) && (i === runs.length - 1 || at[i]!.to + APART <= at[i + 1]!.from));
}

/** An outline whose line lies within the box it is given. */
const outline = (x: number, y: number, w: number, h: number, width: number, r: number): Shape => ({ d: box(x + width / 2, y + width / 2, w - width, h - width, r), fill: 'ground', line: 'ink', width });

/** Slanting lines in a box, cut at its edges. */
function hatch(x: number, y: number, w: number, h: number): Shape | null {
  if (w <= 0 || h <= 0) return null;
  const foot = y + h;
  const n = (v: number) => Number(v.toFixed(1));
  let d = '';
  for (let c = HATCH; c < w + h; c += HATCH) d += `M${n(x + Math.max(0, c - h))} ${n(foot - Math.min(c, h))}L${n(x + Math.min(c, w))} ${n(foot - Math.max(0, c - w))}`;
  return d ? { d, line: 'ink', width: 1, opacity: HATCH_INK } : null;
}

export function layLoad(weeks: readonly LoadWeek[], { width, unit, lift = 0, count = 0 }: LoadLook): LoadLayout {
  const pitch = width / Math.max(1, weeks.length);
  const wide = Math.max(8, Math.min(WIDEST, pitch - (lift ? 22 : 7)));
  const line = Math.max(0, ...weeks.map((week) => week.line));
  const tallest = Math.max(line, ...weeks.map((week) => week.days));
  const some = weeks.some((week) => daysOver(week) > 0);
  const said = lift > 0 && some;
  const base = (said ? lift + 1 : count && some ? count + 1 : HEAVY) + tallest * unit;
  const blocks: Shape[] = [];
  // Each stretch of the line stands at its weeks' own working days, so a week with a holiday has a lower one.
  const lines: Shape[] = [];
  weeks.forEach((week, i) => {
    const before = lines.at(-1);
    if (before && weeks[i - 1]!.line === week.line) before.d = before.d.replace(/H.*$/, `H${Number(((i + 1) * pitch).toFixed(2))}`);
    else lines.push({ d: across(i * pitch, (i + 1) * pitch, base - week.line * unit), line: 'planned', width: 1 });
    if (week.days <= 0) return;
    const x = i * pitch + (pitch - wide) / 2;
    const within = Math.min(week.days, week.line) * unit;
    if (within > 0) blocks.push(outline(x, base - within, wide, within, OUTLINE, Math.min(4, within / 2)));
    const over = daysOver(week) * unit;
    if (!over) return;
    const top = base - within - over;
    const around = outline(x, top, wide, over, HEAVY, Math.max(0.5, Math.min(4, over / 2 - 1)));
    blocks.push({ d: around.d, fill: 'ground' }, { d: around.d, fill: 'risk', opacity: OVER_TINT }, { d: around.d, line: 'ink', width: HEAVY });
    const slants = hatch(x + HEAVY, top + HEAVY, wide - HEAVY * 2, over - HEAVY * 2);
    if (slants) blocks.push(slants);
  });
  return {
    height: base + 1,
    pitch,
    shapes: [{ d: across(0, width, base), line: 'hair', width: 1 }, ...lines, ...blocks],
    runs: said
      ? overRuns(weeks).map((run) => {
          const top = Math.min(...weeks.slice(run.from, run.to + 1).map((week) => base - (Math.min(week.days, week.line) + run.over) * unit));
          return { run, x: ((run.from + run.to + 1) / 2) * pitch, y: top - lift, w: (run.to - run.from + 1) * pitch + pitch - wide - APART };
        })
      : [],
    counts: count ? weeks.flatMap((week, i) => (daysOver(week) ? [{ days: week.days, x: (i + 0.5) * pitch, y: base - week.days * unit - count }] : [])) : [],
  };
}
