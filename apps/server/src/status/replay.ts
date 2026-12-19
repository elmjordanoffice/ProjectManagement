/**
 * The finish forecast's chances on the server (docs/foresight.md section 5; docs/architecture.md
 * section 3.16): the status pipeline reads the progress history through `app.forecast_inputs`, as the
 * manager it runs as, and works out the replay with packages/domain's engine, the one the app uses. The
 * replay names no person and reads no check-in (E90); the status rule does not read it (E91).
 */
import { finishChances, flowChances, sprintChances, type AgileFinishForecast, type FinishChances, type ProgressHistory, type ReleaseChances, type StatusResult } from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import type { ReadEvidence } from './evidence';

/** What the pipeline worked out: the step-by-step chances, and each release's on work in sprints or flow. */
export interface Replay {
  finish: FinishChances | null;
  releases: ReleaseChances[] | null;
}

/** The progress history up to a day, as the manager the pipeline runs as reads it. */
export async function readHistory(tx: Tx, projectId: string, day: string): Promise<ProgressHistory | null> {
  const row = (await tx.execute<{ inputs: ProgressHistory | null }>(sql`select app.forecast_inputs(${projectId}, ${day}::date) as inputs`)).rows[0];
  return row?.inputs ?? null;
}

/**
 * The replay for the run's day. Step by step: the stretches. Sprints: the last closed sprints. Continuous
 * flow: the four-week stretches of finished items. Mixed: the releases from their sprints; the
 * step-by-step tasks' own chances are not worked out on a Mixed project in this version.
 */
export function workOutReplay(read: ReadEvidence, result: StatusResult, history: ProgressHistory | null): Replay {
  const schedule = read.evidence.schedule;
  const agile = read.evidence.agile;
  if (!agile) return { finish: history ? finishChances(schedule, history, result.forecast) : null, releases: null };
  const calendar = createCalendar({ workingWeekdays: schedule.calendar.workingWeekdays, holidays: schedule.calendar.holidays });
  const forecast = result.forecast as AgileFinishForecast;
  const deadlines = new Map(schedule.tasks.map((t) => [t.id, t.deadline]));
  const dueOf = (milestoneId: string) => deadlines.get(milestoneId) ?? null;
  const releases =
    agile.cadence === 'flow'
      ? flowChances({ today: result.forecast.today, forecasts: forecast.agile.releases, dueOf, finished: (agile.finished ?? []).map((f) => f.on), calendar })
      : sprintChances({ today: result.forecast.today, forecasts: forecast.agile.releases, dueOf, sprints: agile.sprints, sprintWeeks: agile.sprintWeeks, calendar });
  return { finish: null, releases };
}
