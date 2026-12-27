/**
 * A benefit's values as the places of one timeline (docs/ui/pages/roles.md section 14): its value from before, each
 * period with or without a value, the one that can be recorded next, and the one its target falls in. A period without a
 * value keeps its place, so nothing looks measured that wasn't; a long stretch of them is one place that says how many.
 */
import { addDays, dueSince, firstPeriodEnd, nextPeriodEnd, periodEnd, periodStart, type BenefitEvery } from './benefits';

export type TimelineKind =
  /** Before measuring started. */
  | 'before'
  | 'value'
  /** Nothing was to be recorded then, or its time hasn't come. */
  | 'empty'
  /** It has ended and holds no value. */
  | 'due'
  /** The one that runs now. */
  | 'next'
  /** Its target's day falls in it. */
  | 'target'
  /** Several periods with nothing in them, or values left out of the drawing. */
  | 'gap'
  | 'earlier';

export interface TimelinePlace {
  kind: TimelineKind;
  /** The period's last day, or the value's own day; of several, the first's. */
  for: string;
  value?: string;
  /** Of `gap` and `earlier`: how many. */
  count?: number;
  /** Of `next`: the day its value can be recorded from. */
  from?: string;
}

export interface BenefitTimeline {
  places: TimelinePlace[];
  /** How many places stand before the day it went live, or before the day measuring started; null while it hasn't. */
  startsAfter: number | null;
}

export interface TimelineOf {
  every: BenefitEvery | undefined;
  baseline: { for: string; value: string } | null;
  /** Oldest first, one a period. */
  measured: readonly { for: string; value: string }[];
  startedOn: string | null;
  /** The day it went live, where measuring starts with go-live: the mark is that day's, and it may be days before measuring starts. */
  liveOn?: string | null;
  targetDate: string | null;
  /** A verdict has closed it: the drawing ends at its last value. */
  closed: boolean;
}

/** More empty periods than this in a row stand as one. */
const EMPTY = 2;
/** The places a drawing has room for, and the values it then keeps. */
const MOST = 14;
const KEPT = 9;

export function benefitTimeline({ every, baseline, measured, startedOn, liveOn = null, targetDate, closed }: TimelineOf, today: string): BenefitTimeline {
  const before: TimelinePlace[] = baseline ? [{ kind: 'before', ...baseline }] : [];
  const values = measured.map(({ for: on, value }): TimelinePlace => ({ kind: 'value', for: on, value }));
  if (!before.length && !values.length) return { places: [], startsAfter: null };
  const target = closed || targetDate === null ? null : targetDate;
  const places = every === 'month' || every === 'quarter' ? periodic({ every, before: before[0], values, startedOn, target, closed }, today) : [...before, ...values, ...(target && target > (values.at(-1)?.for ?? '') ? [{ kind: 'target' as const, for: target }] : [])];
  const shown = shorten(places);
  if (startedOn === null) return { places: shown, startsAfter: null };
  const starts = shown.filter((place) => place.for < startedOn).length;
  if (liveOn === null) return { places: shown, startsAfter: starts };
  // A day late in its month or quarter stands at that one's end, and never past the first that is measured.
  const passed = (end: string) => (every === 'month' || every === 'quarter' ? middleOf(every, end) : end) < liveOn;
  return { places: shown, startsAfter: Math.min(starts, shown.filter((place) => passed(place.for)).length) };
}

const middleOf = (every: BenefitEvery, end: string) => {
  const start = periodStart(every, end);
  return addDays(start, Math.floor((Date.parse(end) - Date.parse(start)) / 86_400_000 / 2));
};

function periodic(of: { every: 'month' | 'quarter'; before: TimelinePlace | undefined; values: TimelinePlace[]; startedOn: string | null; target: string | null; closed: boolean }, today: string): TimelinePlace[] {
  const { every, before, values, startedOn, closed } = of;
  const target = of.target && periodEnd(every, of.target);
  const held = new Map(values.map((place) => [place.for, place]));
  const first = before ? periodEnd(every, before.for) : (values[0]?.for ?? null);
  const start = startedOn && firstPeriodEnd(every, startedOn);
  const running = !closed && start ? periodEnd(every, today) : null;
  const last = [first, values.at(-1)?.for, running, target].reduce<string>((a, b) => (b && b > a ? b : a), '');
  const out: TimelinePlace[] = [];
  for (let end = first!; end <= last; end = nextPeriodEnd(every, end)) {
    const value = held.get(end);
    if (value) out.push(value);
    else if (before && end === first) out.push({ ...before, for: end });
    else if (end === target) out.push({ kind: 'target', for: end });
    else if (end === running) out.push({ kind: 'next', for: end, from: dueSince(end) });
    else out.push({ kind: start && end >= start && end < today ? 'due' : 'empty', for: end });
  }
  return out;
}

/** Long stretches with nothing in them as one place each, and the oldest values as one where there is no room for all. */
function shorten(places: TimelinePlace[]): TimelinePlace[] {
  const runs: TimelinePlace[][] = [];
  for (const place of places) {
    const run = runs.at(-1);
    if (run && place.kind === 'empty' && run[0]!.kind === 'empty') run.push(place);
    else runs.push([place]);
  }
  const short = runs.flatMap((run) => (run.length > EMPTY ? [{ kind: 'gap' as const, for: run[0]!.for, count: run.length }] : run));
  const left = short.filter(({ kind }) => kind === 'value' || kind === 'due').length - KEPT;
  if (short.length <= MOST || left < 2) return short;
  const at = short.findIndex(({ kind }) => kind === 'value' || kind === 'due');
  // From the first value on, what is left out is counted as values: the periods without one are said on the page.
  let gone = 0;
  let to = at;
  while (gone < left) {
    if (['value', 'due'].includes(short[to]!.kind)) gone += 1;
    to += 1;
  }
  const count = short.slice(at, to).filter(({ kind }) => kind === 'value').length;
  return [...short.slice(0, at), { kind: 'earlier', for: short[at]!.for, count }, ...short.slice(to)];
}
