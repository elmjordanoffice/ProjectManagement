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
import type { ScheduleEvidence } from '../forecast';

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
