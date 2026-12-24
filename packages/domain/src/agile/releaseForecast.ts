/**
 * The release forecast (docs/delivery-and-agile.md section 12.3; decision E52): "Will the release
 * land, and when?"
 *
 * 1. Done per sprint: the average of what was done in the last three closed sprints.
 * 2. What is left: what is not done in this release and in every release before it in order, because
 *    the team works through the backlog in order and earlier releases come first.
 * 3. Sprints needed: what is left divided by the average, rounded up.
 * 4. Counted from the next sprint: the current sprint's unfinished work is already in what is left, so
 *    its remaining days are not counted again. Sprints beyond those planned are laid out back to back
 *    at the project's sprint length, on its calendar.
 * 5. The likely date is the last day of the last sprint needed; the planned date is the release's own.
 * 6. Before three sprints have closed, no likely date. With an average of nought, no likely date, and
 *    the status rule counts it as after the milestone's due date.
 *
 * Points only when every item it counts has an estimate, and every sprint it averages was recorded in
 * points; otherwise items (decision E48). Every figure is worked in whole tenths or whole items, so
 * "rounded up" is exact.
 */
import type { Calendar } from '@almodeer/schedule';
import { statesAtEndOf, statesNow, type ItemStateRow } from './history';
import { amountOf, oneDecimal, totalsWhole, type CountUnit, type EstimateMode } from './model';
import { closedSprints, sprintsAhead, type SprintRow } from './sprints';

/** A release's row (section 8.1). */
export interface ReleaseRow {
  id: string;
  number: number;
  name: string;
  /** The milestone it delivers, a task of duration 0; null for a release no contract date names. */
  milestoneId: string | null;
  /** The end of the last sprint planned for it, which the managers set. */
  plannedOn: string | null;
  /** The day it was marked delivered, if it has been. */
  deliveredOn: string | null;
}

/** A backlog item as the forecast reads it: no name, no person. */
export interface ForecastItem {
  id: string;
  releaseId: string | null;
  estimateTenths: number | null;
  done: boolean;
}

/**
 * - forecast: a likely date;
 * - too_early: fewer than three sprints have closed;
 * - nothing_done: the last three sprints finished nothing, so no date is given;
 * - delivered: marked delivered.
 */
export type ReleaseForecastCase = 'forecast' | 'too_early' | 'nothing_done' | 'delivered';

export interface ReleaseForecast {
  releaseId: string;
  number: number;
  name: string;
  milestoneId: string | null;
  plannedOn: string | null;
  deliveredOn: string | null;
  case: ReleaseForecastCase;
  unit: CountUnit;
  /** Items it counts with no estimate, when it counts items on a project that counts points. */
  unestimated: number;
  /** This release's items: all of them, those done, those left. */
  scope: number;
  done: number;
  left: number;
  /** What is left in this release and every release before it in order. */
  leftWithBefore: number;
  /** Done per sprint: the average of the last three closed sprints, to one decimal; null before three have closed. */
  perSprint: number | null;
  /** What each of the last three closed sprints finished, the oldest first. */
  lastThree: number[];
  /** The sprints needed after the current one; null without a likely date. */
  sprintsNeeded: number | null;
  /** The last day of the last sprint needed; null without one. */
  likely: string | null;
}

export interface ReleaseForecastInput {
  today: string;
  releases: readonly ReleaseRow[];
  items: readonly ForecastItem[];
  sprints: readonly Pick<SprintRow, 'id' | 'number' | 'startsOn' | 'endsOn' | 'state' | 'done'>[];
  estimates: EstimateMode;
  sprintWeeks: number;
  calendar: Calendar;
}

/** Each release's forecast, in release order. */
export function releaseForecasts(input: ReleaseForecastInput): ReleaseForecast[] {
  const releases = [...input.releases].sort((a, b) => a.number - b.number);
  const lastThree = closedSprints(input.sprints)
    .filter((s) => s.done !== null)
    .slice(-3);
  const measured = lastThree.length === 3;
  const averagedInPoints = measured && lastThree.every((s) => s.done!.pointsTenths !== null);
  return releases.map((release, index): ReleaseForecast => {
    const own = input.items.filter((i) => i.releaseId === release.id);
    // A release delivered with work still open leaves that work to be done: it counts here as before (E52).
    const earlier = new Set(releases.slice(0, index).map((r) => r.id));
    const leftItems = input.items.filter((i) => !i.done && (i.releaseId === release.id || (i.releaseId !== null && earlier.has(i.releaseId))));
    const counted = [...own, ...leftItems];
    const unestimated = new Set(counted.filter((i) => i.estimateTenths === null).map((i) => i.id)).size;
    const unit: CountUnit = input.estimates === 'points' && unestimated === 0 && (!measured || averagedInPoints) ? 'points' : 'items';
    const whole = (list: readonly ForecastItem[]) => (unit === 'items' ? list.length : list.reduce((a, i) => a + (i.estimateTenths ?? 0), 0));
    const scope = whole(own);
    const doneWhole = whole(own.filter((i) => i.done));
    const leftWithBefore = whole(leftItems);
    const doneThree = measured ? lastThree.map((s) => totalsWhole(s.done!, unit)!) : [];
    const sum = doneThree.reduce((a, b) => a + b, 0);
    const base = {
      releaseId: release.id,
      number: release.number,
      name: release.name,
      milestoneId: release.milestoneId,
      plannedOn: release.plannedOn,
      deliveredOn: release.deliveredOn,
      unit,
      unestimated: input.estimates === 'points' ? unestimated : 0,
      scope: amountOf(scope, unit),
      done: amountOf(doneWhole, unit),
      left: amountOf(scope - doneWhole, unit),
      leftWithBefore: amountOf(leftWithBefore, unit),
      perSprint: measured ? oneDecimal(amountOf(sum, unit) / 3) : null,
      lastThree: doneThree.map((d) => amountOf(d, unit)),
      sprintsNeeded: null,
      likely: null,
    };
    if (release.deliveredOn !== null) return { ...base, case: 'delivered' };
    if (!measured) return { ...base, case: 'too_early' };
    if (sum === 0) return { ...base, case: 'nothing_done' };
    // left ÷ (sum ÷ 3), rounded up, in whole numbers.
    const needed = Math.ceil((3 * leftWithBefore) / sum);
    const likely = needed === 0 ? input.today : sprintsAhead(input.sprints, needed, input.sprintWeeks, input.today, input.calendar).at(-1)!.endsOn;
    return { ...base, case: 'forecast', sprintsNeeded: needed, likely };
  });
}

/** Where a release's likely date falls against its milestone's due date; null without both. */
export function againstDue(likely: string | null, due: string | null): 'before' | 'on' | 'after' | null {
  if (!likely || !due) return null;
  return likely < due ? 'before' : likely === due ? 'on' : 'after';
}

/**
 * Whether a release counts as likely after its milestone's due date, for the status rule and the
 * Schedule ring: its likely date is after the due date, or the last three sprints finished nothing.
 * Before three sprints have closed, it does not count either way.
 */
export function likelyAfterDue(forecast: Pick<ReleaseForecast, 'case' | 'likely'>, due: string | null): boolean {
  if (due === null) return false;
  if (forecast.case === 'nothing_done') return true;
  return forecast.case === 'forecast' && againstDue(forecast.likely, due) === 'after';
}

/** A release bar on Plan → Backlog (section 6.2): each release not yet delivered, done of scope on one scale, with its dates. */
export interface ReleaseBar {
  releaseId: string;
  name: string;
  unit: CountUnit;
  done: number;
  scope: number;
  due: string | null;
  likely: string | null;
  /** "Likely after its due date", in red with the dates. */
  afterDue: boolean;
}

export function releaseBars(forecasts: readonly ReleaseForecast[], dueOf: (milestoneId: string) => string | null): ReleaseBar[] {
  return forecasts
    .filter((f) => f.case !== 'delivered')
    .map((f) => {
      const due = f.milestoneId ? dueOf(f.milestoneId) : null;
      return { releaseId: f.releaseId, name: f.name, unit: f.unit, done: f.done, scope: f.scope, due, likely: f.likely, afterDue: likelyAfterDue(f, due) };
    });
}

/**
 * The release progress chart's figures (section 12.3, `{{chart.burnup}}`), sprint by sprint: the
 * release's scope and what of it was done at the start of its first sprint, at the end of each closed
 * sprint's last day and now, from the items' history, in the forecast's unit.
 */
export interface ReleaseProgressPoint {
  day: string;
  scope: number;
  done: number;
  /** The point for today, where the forecast's dashed line starts. */
  today: boolean;
}

export function releaseProgress(releaseId: string, rows: readonly ItemStateRow[], sprints: readonly Pick<SprintRow, 'startsOn' | 'endsOn' | 'state' | 'number'>[], today: string, unit: CountUnit, calendar: Calendar): ReleaseProgressPoint[] {
  const figures = (states: ReadonlyMap<string, ItemStateRow>) => {
    const own = [...states.values()].filter((s) => s.releaseId === releaseId);
    const size = (s: ItemStateRow) => (unit === 'items' ? 1 : (s.estimateTenths ?? 0));
    return { scope: amountOf(own.reduce((a, s) => a + size(s), 0), unit), done: amountOf(own.filter((s) => s.category === 'done').reduce((a, s) => a + size(s), 0), unit) };
  };
  const started = [...sprints].filter((s) => s.state !== 'planned' && s.state !== 'cancelled').sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const out: ReleaseProgressPoint[] = [];
  const first = started[0];
  if (first) out.push({ day: first.startsOn, ...figures(statesAtEndOf(rows, calendar.previousWorkday(first.startsOn))), today: false });
  for (const s of closedSprints(started)) if (s.endsOn < today) out.push({ day: s.endsOn, ...figures(statesAtEndOf(rows, s.endsOn)), today: false });
  out.push({ day: today, ...figures(statesNow(rows)), today: true });
  return out;
}

/**
 * The release progress chart's axis (section 12.3): the last day of each sprint, those held and
 * planned, then those the forecast lays out after them to its likely date, numbered on from the last.
 * The chart names them under the axis: on a phone only the first, today's and the likely one.
 */
export function releaseAxis(
  sprints: readonly Pick<SprintRow, 'state' | 'startsOn' | 'endsOn' | 'number'>[],
  forecast: Pick<ReleaseForecast, 'case' | 'sprintsNeeded'>,
  weeks: number,
  today: string,
  calendar: Calendar,
): { number: number; endsOn: string }[] {
  const held = [...sprints].filter((s) => s.state !== 'cancelled').sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.number - b.number);
  const out = held.map((s) => ({ number: s.number, endsOn: s.endsOn }));
  if (forecast.case !== 'forecast' || !forecast.sprintsNeeded) return out;
  let next = Math.max(0, ...sprints.map((s) => s.number)) + 1;
  for (const s of sprintsAhead(sprints, forecast.sprintsNeeded, weeks, today, calendar)) if (!out.some((o) => o.endsOn === s.endsOn)) out.push({ number: next++, endsOn: s.endsOn });
  return out;
}
