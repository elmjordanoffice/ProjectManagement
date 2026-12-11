/**
 * The seeded Qamar patient portal as the status rule, the forecasts and the rings read it, built
 * from the seed's own TypeScript (packages/db/seed) without a database: the plan through the
 * scheduling package's reader, and the budget lines and costs by running `seedRegisters` against a
 * client that only records the rows it would insert. A change to the seed shows up here as a changed
 * figure in the tests that pin the demo's figures (docs/reports-and-sponsor.md section 18.4).
 */
import { BUDGET_LINES, registerId, seedRegisters } from '../../../db/seed/registers';
import { insertsInto, planId, recordingClient, SEED_IDS, seedPlanData, type SeedPlan } from '../../../schedule/src/test/seedPlan';
import { budgetFigures } from '../budget';
import { atRiskSeries, type TrendCommitment } from '../confidenceTrend';
import type { ScheduleEvidence } from '../forecast';
import { countsForConfidence, type StatusEvidence } from '../status';

export { planId, registerId, SEED_IDS };

export interface SeedProject {
  plan: SeedPlan;
  schedule: ScheduleEvidence;
  /** The budget lines with the task each counts, and the costs typed, in halalas. */
  lines: { id: string; name: string; taskId: string; plannedMinor: bigint; spentMinor: bigint }[];
  costs: { lineId: string; on: string; amountMinor: bigint }[];
  /** The budget's totals as app.budget_summary computes them. */
  budget: { lines: number; plannedMinor: bigint; spentMinor: bigint; earnedMinor: bigint; costs: number; costsTo: string | null };
}

export async function seedProject(): Promise<SeedProject> {
  const plan = await seedPlanData();
  const { client, rows } = recordingClient();
  const review = plan.baseline.tasks[planId('review')]!;
  await seedRegisters(client, {
    org: SEED_IDS.org,
    project: SEED_IDS.project,
    users: { layla: SEED_IDS.users.layla, hana: SEED_IDS.users.hana },
    people: { layla: SEED_IDS.people.layla, yousef: SEED_IDS.people.yousef },
    reviewDates: { start: review.start, finish: review.finish },
  });
  const costs = insertsInto(rows, 'cost_entry').map((p) => ({ lineId: String(p[3]), amountMinor: BigInt(p[4] as number), on: String(p[5]) }));
  const names = new Map(BUDGET_LINES.map((l) => [registerId(`line:${l.key}`), l.name]));
  const lines = insertsInto(rows, 'budget_line').map((p) => {
    const id = String(p[0]);
    return { id, name: names.get(id)!, taskId: String(p[5]), plannedMinor: BigInt(p[4] as number), spentMinor: costs.filter((c) => c.lineId === id).reduce((a, c) => a + c.amountMinor, 0n) };
  });
  const figures = budgetFigures(
    lines.map((l) => ({ id: l.id, plannedMinor: l.plannedMinor, taskId: l.taskId, spentMinor: l.spentMinor })),
    plan.tasks.map((t) => ({ id: t.id, parentId: t.parentId, duration: t.duration, percentComplete: t.percentComplete })),
  );
  const schedule: ScheduleEvidence = {
    startsOn: plan.startsOn,
    finishesOn: plan.finishesOn,
    calendar: { workingWeekdays: plan.calendar.workingWeekdays, holidays: plan.calendar.holidays },
    tasks: plan.tasks.map((t) => ({
      id: t.id,
      parentId: t.parentId,
      position: t.position,
      name: t.name,
      duration: t.duration,
      mode: 'auto',
      manualStart: null,
      constraintType: t.constraint.type,
      constraintDate: t.constraint.date,
      deadline: t.deadline,
      deadlineSource: t.deadlineSource,
      altDeadline: t.altDeadline,
      altDeadlineSource: t.altDeadlineSource,
      percentComplete: t.percentComplete,
      status: t.status,
      owedToParty: t.owedToPartyId !== null,
    })),
    links: plan.links.map((l) => ({ ...l, lagUnit: 'd' })),
    baseline: { savedOn: plan.baseline.savedAt, tasks: plan.baseline.tasks },
  };
  return {
    plan,
    schedule,
    lines,
    costs,
    budget: {
      lines: lines.length,
      plannedMinor: figures.plannedMinor,
      spentMinor: figures.spentMinor,
      earnedMinor: figures.earnedMinor,
      costs: costs.length,
      costsTo: costs.map((c) => c.on).sort().at(-1) ?? null,
    },
  };
}

/** The seed's commitments (assigned leaf tasks), each with its owners' check-ins by person id. */
export function seedCommitments(seed: SeedProject, extra: SeedPlan['checkins'] = []): (TrendCommitment & { taskId: string })[] {
  const assigned = new Set(seed.plan.assignments.map((a) => a.taskId));
  const checkins = [...seed.plan.checkins, ...extra];
  return seed.plan.tasks
    .filter((t) => assigned.has(t.id) && !seed.plan.tasks.some((c) => c.parentId === t.id))
    .map((t) => ({
      taskId: t.id,
      doneOn: null,
      checkins: checkins.filter((k) => k.taskId === t.id).map((k) => ({ owner: k.personId, on: k.checkedOn, confidence: k.confidence })),
    }));
}

/**
 * The evidence app.status_evidence would return for the seed: its Schedule and baseline, its budget
 * totals with the costs summed by date, and the per-day count of commitments owed to a party or
 * carrying a contract date whose owners say at risk or will miss. The seed records no acceptance,
 * no payment request and no contract rule, so no duty.
 */
export function seedEvidence(seed: SeedProject, extra: SeedPlan['checkins'] = []): StatusEvidence {
  const byDay = new Map<string, bigint>();
  for (const c of seed.costs) byDay.set(c.on, (byDay.get(c.on) ?? 0n) + c.amountMinor);
  const counted = new Set(seed.schedule.tasks.filter(countsForConfidence).map((t) => t.id));
  return {
    schedule: seed.schedule,
    accepted: [],
    duties: [],
    payments: [],
    budget: {
      currency: 'SAR',
      lines: seed.budget.lines,
      plannedMinor: String(seed.budget.plannedMinor),
      earnedMinor: String(seed.budget.earnedMinor),
      costs: [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([on, amount]) => ({ on, amountMinor: String(amount) })),
    },
    confidence: atRiskSeries(
      seedCommitments(seed, extra).filter((c) => counted.has(c.taskId)),
      seed.plan.today,
    ),
  };
}
