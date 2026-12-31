/**
 * Done per sprint (docs/delivery-and-agile.md section 12.2): velocity in Jira's and Scrum's words,
 * "done per sprint" in Almodeer's. For each closed sprint, what it held at its start and what was done
 * at its close, as `app.start_sprint` and `app.close_sprint` record them; the reference is the
 * average of the last three closed sprints. It counts the team's work: nothing here, or anywhere in
 * Almodeer, is counted by person. Done below planned is not a fault, so nothing here is coloured.
 */
import { inSprint, statesAt, statesBefore, statesNow, type ItemStateRow } from './history';
import { amountOf, countUnit, oneDecimal, totalsOf, totalsWhole, wholeOf, type CountUnit, type EstimateMode, type SprintTotals } from './model';
import { closedSprints, type SprintRow } from './sprints';

/** What a sprint's start and close record, from the items' history: what it held at its start, and what was done in it as it stood when closed. */
export function recordedTotals(rows: readonly ItemStateRow[], sprint: { id: string; startedAt: string | null; closedAt: string | null }): { planned: SprintTotals | null; done: SprintTotals | null } {
  return {
    planned: sprint.startedAt ? totalsOf(inSprint(statesAt(rows, sprint.startedAt), sprint.id)) : null,
    done: sprint.closedAt ? totalsOf(inSprint(statesBefore(rows, sprint.closedAt), sprint.id).filter((s) => s.category === 'done')) : null,
  };
}

/** What a sprint came to: the one count every page gives of it, "7 of 21 points". */
export interface SprintCount {
  unit: CountUnit;
  /** What was done, of `total`: what was in the sprint when it closed. */
  done: number;
  total: number;
  /** The part of the total that came in after the start and stayed. */
  added: number;
  /** What the sprint held at its start, for a page about its plan alone; null when an item had no estimate then and the count is in points. */
  planned: number | null;
}

/**
 * What a sprint came to, from the items' history, as they and their estimates stood at its close; while it runs, what
 * closing it now would record. So an item taken out during the sprint is in none of it, and one estimated anew counts at its
 * new size without having come in. Null for a sprint that never started or was cancelled: its items went back.
 */
export function sprintCount(rows: readonly ItemStateRow[], sprint: Pick<SprintRow, 'id' | 'state'> & { startedAt: string | null; closedAt: string | null }, mode: EstimateMode): SprintCount | null {
  if (!sprint.startedAt || (sprint.state !== 'active' && sprint.state !== 'closed')) return null;
  const everIn = new Set(rows.filter((r) => r.sprintId === sprint.id).map((r) => r.itemId));
  const own = rows.filter((r) => everIn.has(r.itemId));
  const atStart = inSprint(statesAt(own, sprint.startedAt), sprint.id);
  const atClose = inSprint(sprint.state === 'closed' && sprint.closedAt ? statesBefore(own, sprint.closedAt) : statesNow(own), sprint.id);
  const unit = countUnit(atClose, mode);
  const size = (items: readonly ItemStateRow[]) => amountOf(wholeOf(items, unit), unit);
  const first = new Set(atStart.map((s) => s.itemId));
  return {
    unit,
    done: size(atClose.filter((s) => s.category === 'done')),
    total: size(atClose),
    added: size(atClose.filter((s) => !first.has(s.itemId))),
    planned: unit === 'points' && atStart.some((s) => s.estimateTenths === null) ? null : size(atStart),
  };
}

/** How many closed sprints the chart draws: the last six (the phone draws the last three). */
export const VELOCITY_SHOWN = 6;
/** How many closed sprints the average needs, and covers. */
export const VELOCITY_AVERAGED = 3;

/**
 * - none: no sprint has closed, so nothing is drawn;
 * - too_few: one or two have closed: "The average needs three.";
 * - measured: three or more have closed.
 */
export type VelocityCase = 'none' | 'too_few' | 'measured';

export interface Velocity {
  case: VelocityCase;
  unit: CountUnit;
  /** How many sprints have closed. */
  closed: number;
  /** The last six closed sprints, the oldest first, each with what it held at its start and what was done at its close. */
  sprints: { id: string; number: number; startsOn: string; endsOn: string; planned: number | null; done: number }[];
  /** What the last three finished, the oldest first. */
  lastThree: number[];
  /** Their average, to one decimal; null before three have closed. */
  average: number | null;
}

/**
 * Done per sprint from the closed sprints' recorded totals. Points only when every sprint drawn was
 * recorded in points (no item without an estimate) and the project counts points; otherwise items.
 */
export function velocity(sprints: readonly Pick<SprintRow, 'id' | 'number' | 'startsOn' | 'endsOn' | 'state' | 'planned' | 'done'>[], mode: EstimateMode): Velocity {
  const closed = closedSprints(sprints).filter((s) => s.done !== null);
  const shown = closed.slice(-VELOCITY_SHOWN);
  const inPoints = mode === 'points' && shown.every((s) => s.done!.pointsTenths !== null && (s.planned === null || s.planned.pointsTenths !== null));
  const unit: CountUnit = inPoints ? 'points' : 'items';
  const figure = (t: SprintTotals | null) => (t === null ? null : amountOf(totalsWhole(t, unit)!, unit));
  const drawn = shown.map((s) => ({ id: s.id, number: s.number, startsOn: s.startsOn, endsOn: s.endsOn, planned: figure(s.planned), done: figure(s.done)! }));
  const lastThree = closed.length >= VELOCITY_AVERAGED ? drawn.slice(-VELOCITY_AVERAGED).map((s) => s.done) : [];
  return {
    case: closed.length === 0 ? 'none' : closed.length < VELOCITY_AVERAGED ? 'too_few' : 'measured',
    unit,
    closed: closed.length,
    sprints: drawn,
    lastThree,
    average: lastThree.length === VELOCITY_AVERAGED ? oneDecimal(lastThree.reduce((a, b) => a + b, 0) / VELOCITY_AVERAGED) : null,
  };
}
