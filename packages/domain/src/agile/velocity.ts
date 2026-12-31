/**
 * Done per sprint (docs/delivery-and-agile.md section 12.2): velocity in Jira's and Scrum's words,
 * "done per sprint" in Almodeer's. For each closed sprint, what it held at its start and what was done
 * at its close, as `app.start_sprint` and `app.close_sprint` record them; the reference is the
 * average of the last three closed sprints. It counts the team's work: nothing here, or anywhere in
 * Almodeer, is counted by person. Done below planned is not a fault, so nothing here is coloured.
 */
import { inSprint, statesAt, statesBefore, type ItemStateRow } from './history';
import { amountOf, oneDecimal, totalsOf, totalsWhole, type CountUnit, type EstimateMode, type SprintTotals } from './model';
import { closedSprints, type SprintRow } from './sprints';

/** What a sprint's start and close record, from the items' history: what it held at its start, and what was done in it as it stood when closed. */
export function recordedTotals(rows: readonly ItemStateRow[], sprint: { id: string; startedAt: string | null; closedAt: string | null }): { planned: SprintTotals | null; done: SprintTotals | null } {
  return {
    planned: sprint.startedAt ? totalsOf(inSprint(statesAt(rows, sprint.startedAt), sprint.id)) : null,
    done: sprint.closedAt ? totalsOf(inSprint(statesBefore(rows, sprint.closedAt), sprint.id).filter((s) => s.category === 'done')) : null,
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
