/**
 * The likely Schedule of a project with sprints (docs/delivery-and-agile.md section 17.3; decisions
 * E52 and E57), worked out in memory, never changing the plan:
 *
 * 1. Start from the moved Schedule of step 3c: unfinished step-by-step work after today. A phase that
 *    runs in sprints is not step-by-step work: once its first sprint has started it stays where it is.
 * 2. Each release's likely date (releaseForecast.ts): a milestone a release delivers is expected no
 *    earlier than that date, as a "start no earlier than".
 * 3. A phase that runs in sprints lasts at least until the latest likely date of the releases whose
 *    items it holds, so the work after it moves with it. A release delivered with work still open holds
 *    its phase as before: delivering it moves its milestone, and never the finish, earlier.
 * 4. The step-by-step pace, measured over the step-by-step tasks only: each unfinished step-by-step
 *    task's remaining days are divided by it and rounded up, and the engine runs again. Stretching the
 *    whole span, as step 3c does for Step by step, would count the sprints' delay twice.
 * 5. The likely finish is the key date's finish on that Schedule; the earliest is its finish on the
 *    moved Schedule with every release at its planned date.
 *
 * Before three sprints have closed, releases sit at their planned dates; before the pace can be
 * measured, step-by-step tasks keep their durations; when neither can be measured, the likely finish
 * is the earliest and the forecast is too early, with both reasons. A release whose last three sprints
 * finished nothing gives no likely date, as a pace below 0.2 does. A key date's milestone that no release
 * delivers and no other work leads to gets no date at all, as in Step by step (`isUnlinked`).
 */
import { moveUnfinishedWork, schedule, sprintEngineInput, type Calendar, type LinkInput, type MoveTaskInput, type ScheduleResult, type SprintState } from '@almodeer/schedule';
import { againstContract, calendarFor, FORECAST_THRESHOLDS, isUnlinked, keyTaskOf, moveInputOf, openWorkEnds, paceMeasurable, paceSoFar, unlinkedOf, type FinishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from '../forecast';
import { countUnit, wholeOf, type EstimateMode, type ItemKind, type SprintTotals } from './model';
import { flowReleaseForecasts } from './flow';
import { releaseForecasts, type ReleaseForecast } from './releaseForecast';

/**
 * What a project with sprints adds to the status evidence (`app.status_evidence`, section 17.3): its
 * sprints, releases, and each backlog row's sprint and estimate, with no name of a person and in a
 * fixed order, so the fingerprint stays stable. Estimates are whole tenths, as evidence holds integers.
 */
export interface AgileEvidence {
  /** How the work runs: Sprints or continuous flow (`agile`), or Mixed (`hybrid`). */
  approach: 'agile' | 'hybrid';
  /** Agile work in sprints, or in continuous flow (3f-b), whose releases are forecast from the items finished per week. */
  cadence?: 'sprints' | 'flow';
  /** In continuous flow: the day each item that is done was last finished. */
  finished?: readonly { id: string; on: string }[];
  sprintWeeks: number;
  estimates: EstimateMode;
  /** Rows that run in sprints, with the sprints each plans for. */
  phases: readonly { id: string; plannedSprints: number }[];
  sprints: readonly { id: string; number: number; startsOn: string; endsOn: string; state: SprintState; phaseId: string | null; planned: SprintTotals | null; done: SprintTotals | null }[];
  releases: readonly { id: string; number: number; name: string; milestoneId: string | null; plannedOn: string | null; deliveredOn: string | null }[];
  /** Every backlog row: epics, stories, bugs and the tasks among them. */
  items: readonly { id: string; kind: ItemKind; sprintId: string | null; releaseId: string | null; estimateTenths: number | null; done: boolean }[];
}

/** What the forecast adds for work in sprints, for its card and its method text. */
export interface AgileForecast {
  /** Sprints: the key date follows the releases; Mixed: the step-by-step pace stretches each step-by-step task too; continuous flow: the releases follow the items finished per week. */
  method: 'sprints' | 'mixed' | 'flow';
  releases: ReleaseForecast[];
  /** Why there is too little data: releases before three sprints have closed; the step-by-step pace before it can be measured. */
  tooEarly: ('releases' | 'pace')[];
  /** The step-by-step pace, when measured. */
  stepPace: { doneDays: number; plannedDays: number; value: number } | null;
  /** Each phase's block on the likely Schedule. */
  phases: { id: string; start: string; finish: string }[];
}

export interface AgileFinishForecast extends FinishForecast {
  agile: AgileForecast;
}

export interface LikelySchedule {
  forecast: AgileFinishForecast;
  /**
   * The Schedule the dates the contract sets are expected on (status.ts `contractDates`): unfinished
   * step-by-step work after today, each release's milestone held to its likely date (or its planned
   * date before there is one), and each phase lasting until its releases. Not stretched by the pace,
   * as step 3c's expected dates are not.
   */
  expected: { before: ScheduleResult; after: ScheduleResult };
  /** The moved Schedule with every release at its planned date: what the earliest finish is read from. */
  earliest: ScheduleResult;
  /** The rows in sprints, which the engine leaves out, with the days of their sprints. */
  inSprints: { id: string; start: string | null; finish: string | null }[];
  /** The likely Schedule itself, for Report → Health's method and the tests. */
  likely: ScheduleResult | null;
}

/** The step-by-step tasks: the engine's leaves that are not phases in sprints and are not milestones. */
const stepLeaves = (result: ScheduleResult, phases: ReadonlySet<string>) => result.tasks.filter((t) => !t.summary && !phases.has(t.id));

/** Applies the holds of steps 2 and 3 and schedules: milestones no earlier than their release's date, phases lasting until their releases'. */
function withHolds(tasks: readonly MoveTaskInput[], links: readonly LinkInput[], at: { projectStart: string; calendar: Calendar; today: string }, milestoneHolds: ReadonlyMap<string, string>, phaseUntil: ReadonlyMap<string, string>): ScheduleResult {
  const held = tasks.map((t): MoveTaskInput => {
    const hold = milestoneHolds.get(t.id);
    if (!hold || t.mode === 'manual' || !(t.constraint.type === 'ASAP' || t.constraint.type === 'SNET')) return t;
    const date = t.constraint.type === 'SNET' && t.constraint.date && t.constraint.date > hold ? t.constraint.date : hold;
    return { ...t, constraint: { type: 'SNET', date } };
  });
  const run = (list: readonly MoveTaskInput[]) => schedule({ projectStart: at.projectStart, calendar: at.calendar, statusDate: at.today, tasks: list, links });
  let current = held;
  let result = run(current);
  // A phase's start never depends on its own length, so lengthening each from its start reaches a fixed point within as many rounds as there are phases.
  for (let round = 0; round <= phaseUntil.size; round++) {
    let changed = false;
    current = current.map((t) => {
      const until = phaseUntil.get(t.id);
      if (!until) return t;
      const base = held.find((h) => h.id === t.id)!.duration;
      const start = result.tasks.find((r) => r.id === t.id)!.start;
      const need = until >= start ? at.calendar.workdaysBetween(start, until) + 1 : 0;
      const duration = Math.max(base, need);
      if (duration !== t.duration) changed = true;
      return duration === t.duration ? t : { ...t, duration };
    });
    if (!changed) break;
    result = run(current);
  }
  return result;
}

/**
 * The likely Schedule and the finish forecast of a project with sprints, on a day. `given` holds the
 * step-by-step pace already measured on the plan as it is, null when it cannot be: What if changes the work
 * still to come, never the pace so far.
 */
export function likelySchedule(evidence: ScheduleEvidence, agile: AgileEvidence, today: string, given?: { pace: { doneHundredths: number; plannedDays: number } | null }): LikelySchedule {
  const calendar = calendarFor(evidence);
  const input = moveInputOf(evidence, today, calendar);
  const phaseIds = new Set(agile.phases.map((p) => p.id));
  const parentOf = new Map(evidence.tasks.map((t) => [t.id, t.parentId]));
  const phaseOf = (id: string): string | null => {
    for (let at = parentOf.get(id) ?? null; at; at = parentOf.get(at) ?? null) if (phaseIds.has(at)) return at;
    return null;
  };
  const workItems = agile.items.filter((i) => i.kind !== 'epic');

  // Each phase's progress: its points done of its scope, or items when it counts items (section 5.3).
  const phasePercent = new Map<string, number>();
  for (const p of agile.phases) {
    const own = workItems.filter((i) => phaseOf(i.id) === p.id);
    const unit = countUnit(own, agile.estimates);
    const total = wholeOf(own, unit);
    phasePercent.set(p.id, total === 0 ? 0 : (100 * wholeOf(own.filter((i) => i.done), unit)) / total);
  }
  const startedPhases = new Set(agile.sprints.filter((s) => s.phaseId && (s.state === 'active' || s.state === 'closed')).map((s) => s.phaseId!));
  const tasks = input.tasks.map((t): MoveTaskInput => {
    if (!phaseIds.has(t.id)) return t;
    const percent = phasePercent.get(t.id) ?? 0;
    return { ...t, percentComplete: percent, status: percent >= 100 ? 'done' : startedPhases.has(t.id) ? 'in_progress' : 'not_started' };
  });
  const prepared = sprintEngineInput(tasks, input.links, { phases: agile.phases, items: agile.items.map((i) => ({ id: i.id, sprintId: i.sprintId })), sprints: agile.sprints, sprintWeeks: agile.sprintWeeks }, calendar);
  const at = { projectStart: input.projectStart, calendar, today };
  const moved = moveUnfinishedWork({ ...at, tasks: prepared.tasks, links: prepared.links, keep: prepared.started });

  // Step 2: the releases, from the points done per sprint, or in continuous flow from the items finished per week (section 14.4).
  const forecastItems = workItems.map((i) => ({ id: i.id, releaseId: i.releaseId, estimateTenths: i.estimateTenths, done: i.done }));
  const forecast = (list: AgileEvidence['releases']): ReleaseForecast[] =>
    agile.cadence === 'flow'
      ? flowReleaseForecasts({ today, releases: list, items: forecastItems, finished: new Map((agile.finished ?? []).map((f) => [f.id, f.on])), calendar })
      : releaseForecasts({ today, releases: list, items: forecastItems, sprints: agile.sprints, estimates: agile.estimates, sprintWeeks: agile.sprintWeeks, calendar });
  const releases = forecast(agile.releases);
  // Delivering a release does none of the work left open in it, or in those before it: that work is done on the day it would be
  // done had the release not been delivered, and holds its phase until then. The milestone is delivered, so nothing holds it past
  // today, its own deadline neither.
  const delivered = new Set(releases.filter((r) => r.case === 'delivered').map((r) => r.releaseId));
  const working = forecast(agile.releases.map((r) => ({ ...r, deliveredOn: null }))).filter((r) => !delivered.has(r.releaseId) || r.leftWithBefore > 0);
  const releasesMeasured = working.some((r) => r.case === 'forecast' || r.case === 'nothing_done');
  const handedOver = releases.flatMap((r) => (r.milestoneId && delivered.has(r.releaseId) && evidence.tasks.some((t) => t.id === r.milestoneId && t.status !== 'done') ? [[r.milestoneId, today] as const] : []));
  const datedBy = (pick: (r: ReleaseForecast) => string | null) => {
    const milestoneHolds = new Map<string, string>(handedOver);
    const phaseUntil = new Map<string, string>();
    for (const r of working) {
      const date = pick(r);
      if (!date) continue;
      if (r.milestoneId && !delivered.has(r.releaseId)) milestoneHolds.set(r.milestoneId, date);
      for (const p of new Set(workItems.filter((i) => i.releaseId === r.releaseId).map((i) => phaseOf(i.id)))) {
        if (p && (phaseUntil.get(p) ?? '') < date) phaseUntil.set(p, date);
      }
    }
    return { milestoneHolds, phaseUntil };
  };
  const planned = datedBy((r) => r.plannedOn);
  const likelyDates = datedBy((r) => (r.case === 'forecast' ? r.likely : r.plannedOn));
  const earliestResult = withHolds(moved.tasks, prepared.links, at, planned.milestoneHolds, planned.phaseUntil);
  const expectedResult = withHolds(moved.tasks, prepared.links, at, likelyDates.milestoneHolds, likelyDates.phaseUntil);

  // Step 4: the step-by-step pace, over the step-by-step tasks only.
  const engineEvidence: ScheduleEvidence = {
    ...evidence,
    tasks: prepared.tasks.map((t) => {
      const own = evidence.tasks.find((s) => s.id === t.id)!;
      return { ...own, duration: t.duration, percentComplete: t.percentComplete, status: (t as MoveTaskInput).status } satisfies ScheduleTaskEvidence;
    }),
    links: evidence.links.filter((l) => prepared.links.some((p) => p.id === l.id)),
  };
  const isStep = (id: string) => !phaseIds.has(id);
  const stepWork = stepLeaves(moved.before, phaseIds).some((t) => t.duration > 0 && t.percentComplete < 100);
  const measure = () => (paceMeasurable(engineEvidence, moved, today, calendar, isStep) ? paceSoFar(engineEvidence, moved, today, calendar, isStep) : null);
  const paceFigures = !stepWork ? null : given ? given.pace : measure();
  const stepPace = paceFigures && paceFigures.plannedDays > 0 ? { doneDays: paceFigures.doneHundredths / 100, plannedDays: paceFigures.plannedDays, value: Math.min(1, paceFigures.doneHundredths / (paceFigures.plannedDays * 100)) } : null;
  const { done: minDone, planned: minPlanned } = FORECAST_THRESHOLDS.minPace;
  const paceTooSlow = paceFigures !== null && stepPace !== null && paceFigures.doneHundredths * minPlanned < paceFigures.plannedDays * 100 * minDone;

  const tooEarly: AgileForecast['tooEarly'] = [];
  if (!releasesMeasured && working.length > 0) tooEarly.push('releases');
  if (stepWork && !stepPace) tooEarly.push('pace');

  const key = keyTaskOf(evidence, { after: earliestResult });
  const finishOf = (result: ScheduleResult) => (key ? result.tasks.find((t) => t.id === key.id)!.finish : result.projectFinish);
  const contract = key ? { date: key.deadline!, source: key.deadlineSource } : evidence.finishesOn ? { date: evidence.finishesOn, source: null } : null;
  const earliest = finishOf(earliestResult);
  const remaining = Math.max(0, calendar.workdaysBetween(today, earliest));
  const sideOf = (date: string): FinishForecast['against'] => (contract ? againstContract(date, contract.date, calendar) : null);
  const agileOf = (result: ScheduleResult | null): AgileForecast => ({
    method: agile.approach === 'hybrid' ? 'mixed' : agile.cadence === 'flow' ? 'flow' : 'sprints',
    releases,
    tooEarly,
    stepPace,
    phases: result ? agile.phases.flatMap((p) => result.tasks.filter((t) => t.id === p.id).map((t) => ({ id: p.id, start: t.start, finish: t.finish }))) : [],
  });
  const base: AgileFinishForecast = {
    case: 'no_schedule',
    today,
    key: key ? { taskId: key.id, name: key.name } : null,
    contract,
    earliest,
    likely: null,
    latest: null,
    pace: stepPace,
    remaining,
    needed: null,
    baselineSavedOn: evidence.baseline?.savedOn ?? null,
    finish: null,
    against: null,
    oneDate: false,
    done: null,
    agile: agileOf(null),
  };
  const schedules = { expected: { before: moved.before, after: expectedResult }, earliest: earliestResult, inSprints: prepared.dated.map((d) => ({ id: d.id, start: d.start, finish: d.finish })) };
  if (!earliestResult.tasks.some((t) => !t.summary)) return { forecast: { ...base, earliest: null, remaining: null }, ...schedules, likely: null };

  const inSprints = new Set([...phaseIds, ...agile.items.map((i) => i.id), ...agile.releases.flatMap((r) => r.milestoneId ?? [])]);
  if (key && isUnlinked(key.id, evidence, { tasks: prepared.tasks, links: prepared.links, inSprints })) {
    // The backlog is dated by its sprints and its releases' plan; a day that has passed says nothing of work still open.
    const open = new Set(evidence.tasks.filter((t) => t.status !== 'done' && t.percentComplete < 100).map((t) => t.id));
    const ends = [openWorkEnds(earliestResult), ...prepared.dated.filter((d) => open.has(d.id)).map((d) => d.finish), ...working.filter((r) => r.leftWithBefore > 0).map((r) => r.plannedOn)];
    const workEnds = ends.reduce<string | null>((last, on) => (on !== null && on >= today && (last === null || on > last) ? on : last), null);
    return { forecast: { ...base, case: 'unlinked', earliest: null, pace: null, remaining: null, unlinked: unlinkedOf(evidence, workEnds, inSprints), agile: agileOf(expectedResult) }, ...schedules, likely: null };
  }

  const nothingDone = working.some((r) => r.case === 'nothing_done' && r.leftWithBefore > 0);
  if (nothingDone || paceTooSlow) {
    return { forecast: { ...base, case: 'too_slow', against: contract ? { side: 'after', days: null, workingDays: null } : null, agile: agileOf(expectedResult) }, ...schedules, likely: null };
  }
  if (!releasesMeasured && !stepPace) {
    const kase = stepWork && evidence.baseline === null ? 'no_baseline' : 'too_early';
    return { forecast: { ...base, case: kase, finish: earliest, against: sideOf(earliest), agile: agileOf(earliestResult) }, ...schedules, likely: null };
  }

  // Each unfinished step-by-step task's remaining days, divided by the pace and rounded up.
  const original = new Map(input.tasks.map((t) => [t.id, t]));
  const stretched = moved.tasks.map((t): MoveTaskInput => {
    const was = original.get(t.id);
    if (!stepPace || stepPace.value >= 1 || !was || !isStep(t.id)) return t;
    const isLeaf = !moved.before.tasks.find((b) => b.id === t.id)?.summary;
    if (!isLeaf || was.duration === 0 || t.status === 'done' || t.percentComplete >= 100) return t;
    const left = t.percentComplete === 0 ? was.duration : Math.max(1, Math.ceil((was.duration * (100 - t.percentComplete)) / 100));
    const numerator = left * paceFigures!.plannedDays * 100;
    const atPace = Math.floor(numerator / paceFigures!.doneHundredths) + (numerator % paceFigures!.doneHundredths === 0 ? 0 : 1);
    return { ...t, duration: t.duration - left + atPace };
  });
  const likelyResult = withHolds(stretched, prepared.links, at, likelyDates.milestoneHolds, likelyDates.phaseUntil);
  const likely = finishOf(likelyResult);
  // A team finishing faster than planned brings the likely finish before the planned one: the earliest is then the likely finish itself.
  const soonest = likely < earliest ? likely : earliest;
  return {
    forecast: {
      ...base,
      case: 'range',
      earliest: soonest,
      remaining: Math.max(0, calendar.workdaysBetween(today, soonest)),
      likely,
      latest: likely,
      needed: Math.max(0, calendar.workdaysBetween(today, likely)),
      finish: likely,
      against: sideOf(likely),
      oneDate: likely === soonest,
      agile: agileOf(likelyResult),
    },
    ...schedules,
    likely: likelyResult,
  };
}
