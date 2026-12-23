/**
 * The demo's registers (docs/spaces-and-registers.md section 18.1): the internal cost budget and its
 * costs, typed as if by Hana Aziz, the co-manager, and the one decided decision of
 * docs/living-plans.md section 15. Nothing else is seeded: register entries are drafted in the
 * journeys, as the plans are, because the seed confirms no contract content. Fictional demo data,
 * like the demo contract and plan.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { DecisionEvidence, DecisionOption } from '@almodeer/domain';
import { planId } from './plan';

/** Deterministic ids, so reseeding keeps links in the app stable. */
export function registerId(key: string): string {
  const h = createHash('sha256').update(`almodeer-demo-registers:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309e-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** The budget lines, in halalas, each with the Schedule task whose progress counts as its work done. Total SAR 3,600,000.00. */
export const BUDGET_LINES: { key: string; name: string; plannedMinor: number; task: string }[] = [
  { key: 'startup', name: 'Start-up', plannedMinor: 12_000_000, task: 'startup' },
  { key: 'design', name: 'Design', plannedMinor: 48_000_000, task: 'design' },
  { key: 'build', name: 'Build and integrate', plannedMinor: 135_000_000, task: 'build' },
  { key: 'hosting', name: 'Hosting (Bayan Hosting)', plannedMinor: 42_000_000, task: 'hosting' },
  { key: 'testing', name: 'Testing', plannedMinor: 54_000_000, task: 'testing' },
  { key: 'golive', name: 'Training and go-live', plannedMinor: 33_000_000, task: 'golive' },
  { key: 'warranty', name: 'Warranty and handover', plannedMinor: 36_000_000, task: 'warranty' },
];

/** The costs typed so far, in halalas: SAR 406,500.00 spent by 10 March 2027. */
export const COSTS: { key: string; on: string; line: string; description: string; amountMinor: number }[] = [
  { key: 'startup-jan', on: '2027-01-31', line: 'startup', description: 'Start-up costs for January', amountMinor: 11_850_000 },
  { key: 'design-jan', on: '2027-01-31', line: 'design', description: 'Design costs for January', amountMinor: 9_600_000 },
  { key: 'design-feb', on: '2027-02-28', line: 'design', description: 'Design costs for February', amountMinor: 19_200_000 },
];

export const DESIGN_REVIEW = {
  id: registerId('decision:design-review'),
  question: 'How do we run the client’s design review?',
  options: [
    { id: 'workshop', label: 'One review workshop with the client', origin: 'manager', consequence: null },
    { id: 'written', label: 'Written comments on each section', origin: 'manager', consequence: null },
  ] satisfies DecisionOption[],
  chosen: 'workshop',
  reason: 'A workshop gathers all comments in one sitting, inside the ten working days clause 7.1 allows.',
  decidedOn: '2027-02-24',
  /** How long before the demo's today, 10 March 2027, that is: its time is kept that many days back, so it reads as that day. */
  daysAgo: 14,
  lookBackOn: '2027-03-10',
} as const;

export async function seedRegisters(
  client: pg.Client,
  ids: {
    org: string;
    project: string;
    users: { layla: string; hana: string };
    people: { layla: string; yousef: string };
    /** The dates the saved baseline gives the design review, which the decision's evidence keeps. */
    reviewDates: { start: string; finish: string };
  },
): Promise<void> {
  // Every row here shares the transaction's now(), so each is set a millisecond after the one before:
  // lines and costs then list in the order they were typed.
  for (const [i, line] of BUDGET_LINES.entries()) {
    await client.query(
      `insert into budget_line (id, org_id, project_id, name, planned_minor, task_id, origin, created_by, created_at)
       values ($1, $2, $3, $4, $5, $6, 'typed', $7, now() + $8 * interval '1 millisecond')`,
      [registerId(`line:${line.key}`), ids.org, ids.project, line.name, line.plannedMinor, planId(line.task), ids.users.hana, i],
    );
  }
  for (const [i, cost] of COSTS.entries()) {
    await client.query(
      `insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, source, created_by, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, 'typed', $8, now() + $9 * interval '1 millisecond')`,
      [registerId(`cost:${cost.key}`), ids.org, ids.project, registerId(`line:${cost.line}`), cost.amountMinor, cost.on, cost.description, ids.users.hana, i],
    );
  }
  // The seed confirms no contract content, so the decision's evidence holds its task's dates alone.
  const evidence: DecisionEvidence = {
    facts: [],
    dueDates: [],
    tasks: [{ id: planId('review'), start: ids.reviewDates.start, finish: ids.reviewDates.finish, deadline: null }],
  };
  await client.query(
    `insert into decision (id, org_id, project_id, kind, question, task_id, involved_person_ids, options, raised_on, status, chosen_option,
       reason, evidence, decided_by, decided_on, decided_at, look_back_on, created_by)
     values ($1, $2, $3, 'general', $4, $5, $6, $7, $8, 'decided', $9, $10, $11, $12, $8, now() - make_interval(days => $14), $13, $12)`,
    [
      DESIGN_REVIEW.id,
      ids.org,
      ids.project,
      DESIGN_REVIEW.question,
      planId('review'),
      [ids.people.layla, ids.people.yousef],
      JSON.stringify(DESIGN_REVIEW.options),
      DESIGN_REVIEW.decidedOn,
      DESIGN_REVIEW.chosen,
      DESIGN_REVIEW.reason,
      evidence,
      ids.users.layla,
      DESIGN_REVIEW.lookBackOn,
      DESIGN_REVIEW.daysAgo,
    ],
  );
}
