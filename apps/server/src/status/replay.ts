/**
 * The finish forecast's chances on the server (docs/foresight.md section 5; docs/architecture.md
 * section 3.16): the status pipeline reads the progress history through `app.forecast_inputs`, as the
 * manager it runs as, and works out the replay with packages/domain's engine, the one the app uses. The
 * replay names no person and reads no check-in (E90); the status rule does not read it (E91).
 */
import { createHash } from 'node:crypto';
import {
  finishChances,
  flowChances,
  sprintChances,
  type AgileFinishForecast,
  type FinishChances,
  type FinishForecast,
  type ProgressHistory,
  type ReleaseChances,
  type ScheduleEvidence,
  type StatusResult,
} from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import type { ReadEvidence } from './evidence';

/**
 * The step-by-step replay runs the Schedule once for each distinct stretch pace, which on a large plan
 * with a long history takes most of a second. It reads only the Schedule's evidence (the tasks, links,
 * calendar and baseline), the progress history up to the day and step 3c's forecast for that day, and
 * gives the same answer whenever those are the same; so each answer is kept under a fingerprint of
 * exactly those inputs (sha-256 of their JSON) and reused by every read, the status pipeline's and the
 * time machine's alike, until one of them changes. A change to the plan, a new progress event or a new
 * day makes a new fingerprint, and the replay is worked out again. Kept in this process only, the most
 * recent first, at most `KEPT` answers.
 */
const KEPT = 200;
const replays = new Map<string, FinishChances>();

/** The fingerprint of what a replay reads. */
export function replayFingerprint(evidence: ScheduleEvidence, history: ProgressHistory, forecast: FinishForecast): string {
  return createHash('sha256').update(JSON.stringify([evidence, history, forecast])).digest('hex');
}

/** The finish forecast's chances, worked out once for the same plan, history and day, and reused after. */
export function finishChancesOnce(evidence: ScheduleEvidence, history: ProgressHistory, forecast: FinishForecast): FinishChances {
  const key = replayFingerprint(evidence, history, forecast);
  const found = replays.get(key);
  if (found) {
    replays.delete(key);
    replays.set(key, found);
    return found;
  }
  const worked = finishChances(evidence, history, forecast);
  replays.set(key, worked);
  if (replays.size > KEPT) replays.delete(replays.keys().next().value!);
  return worked;
}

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
  if (!agile) return { finish: history ? finishChancesOnce(schedule, history, result.forecast) : null, releases: null };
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
