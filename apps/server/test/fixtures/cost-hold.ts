/**
 * THE COST FIXTURE, WRITTEN BY US for the status tests (docs/reports-and-sponsor.md section 18.2): a
 * fictional project, "Cost hold fixture" (CHK), whose only reason is the cost forecast building up,
 * so the 10 working days it must hold can be seen on their own (section 1, item 15). The name was
 * checked against public listings of companies and healthcare providers before this file was
 * written, and is kept.
 *
 * In the demo organisation, with no client party, Layla Haddad as project manager and Omar Saleh as
 * sponsor, and no baseline. "Build the booking pages" runs 60 working days from Sunday 7 February 2027,
 * 20% done, with no contract deadline; "Pages live" follows it, due on Thursday 30 December 2027 under
 * Clause 2.1, owed to no party: the key date. One budget line of SAR 100,000.00 counts that task, and
 * one cost of SAR 30,000.00 was entered for 28 February 2027.
 *
 * Work done is SAR 20,000.00, so SAR 1.00 of work has cost SAR 1.50, and the forecast at the rate so
 * far is SAR 150,000.00, above the budget. The correction changes the cost to SAR 20,000.00, which
 * brings the forecast to SAR 100,000.00, within the budget. With no baseline the earliest date stands
 * in for the likely finish, well before the key date, so the cost reason is the only one that builds.
 *
 * No route creates a project in this phase, so the fixture is written by the database's owner, as
 * the demo is seeded; the correction is made through the API, as the project manager would make it.
 */
import type pg from 'pg';
import { DEMO } from '@almodeer/db';

export const COST_HOLD = {
  project: '01a2309e-9c00-7000-8000-00000000c001',
  partyUs: '01a2309e-9c00-7000-8000-00000000c002',
  personLayla: '01a2309e-9c00-7000-8000-00000000c004',
  personOmar: '01a2309e-9c00-7000-8000-00000000c005',
  build: '01a2309e-9c00-7000-8000-00000000c010',
  live: '01a2309e-9c00-7000-8000-00000000c011',
  line: '01a2309e-9c00-7000-8000-00000000c020',
  cost: '01a2309e-9c00-7000-8000-00000000c030',
  name: 'Cost hold fixture',
  code: 'CHK',
  /** SAR 100,000.00 and SAR 30,000.00, and the corrected SAR 20,000.00, in halalas. */
  budgetMinor: 10_000_000,
  costMinor: 3_000_000,
  correctedMinor: 2_000_000,
} as const;

/** The fixture's ids and code: the same fixture can be written twice, as the tests that correct it need. */
export type CostHold = { [K in keyof typeof COST_HOLD]: (typeof COST_HOLD)[K] extends number ? number : string };

/** Writes the cost fixture as the database's owner. */
export async function insertCostHold(owner: pg.Client, f: CostHold = COST_HOLD): Promise<void> {
  const org = DEMO.org;
  await owner.query('begin');
  try {
    await owner.query(
      `insert into project (id, org_id, name, code, phase, approach, starts_on, finishes_on, currency)
       values ($1, $2, $3, $4, 'initiating', 'predictive', '2027-02-07', '2027-12-30', 'SAR')`,
      [f.project, org, f.name, f.code],
    );
    await owner.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Sarab Systems', 'internal')", [f.partyUs, org, f.project]);
    for (const [person, user, title, role] of [
      [f.personLayla, DEMO.users.layla, 'Project manager', 'manager'],
      [f.personOmar, DEMO.users.omar, 'Delivery director', 'sponsor'],
    ] as const) {
      await owner.query('insert into person (id, org_id, project_id, party_id, name, role_title, email, user_id) values ($1, $2, $3, $4, $5, $6, $7, $8)', [
        person,
        org,
        f.project,
        f.partyUs,
        user.name,
        title,
        user.email,
        user.id,
      ]);
      await owner.query('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [
        org,
        f.project,
        user.id,
        role,
        f.partyUs,
        person,
      ]);
    }
    const layla = DEMO.users.layla.id;
    await owner.query(
      `insert into plan_task (id, org_id, project_id, position, name, duration, constraint_type, constraint_date, percent_complete, status, created_by)
       values ($1, $2, $3, 1024, 'Build the booking pages', 60, 'SNET', '2027-02-07', 20, 'in_progress', $4)`,
      [f.build, org, f.project, layla],
    );
    await owner.query(
      `insert into plan_task (id, org_id, project_id, position, name, duration, deadline, deadline_source, created_by)
       values ($1, $2, $3, 2048, 'Pages live', 0, '2027-12-30', 'Clause 2.1', $4)`,
      [f.live, org, f.project, layla],
    );
    await owner.query("insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type) values (app.uuidv7(), $1, $2, $3, $4, 'FS')", [org, f.project, f.build, f.live]);
    await owner.query("insert into budget_line (id, org_id, project_id, name, planned_minor, task_id, created_by) values ($1, $2, $3, 'Booking pages', $4, $5, $6)", [
      f.line,
      org,
      f.project,
      f.budgetMinor,
      f.build,
      layla,
    ]);
    await owner.query(
      "insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by) values ($1, $2, $3, $4, $5, '2027-02-28', 'Booking pages, February', $6)",
      [f.cost, org, f.project, f.line, f.costMinor, layla],
    );
    await owner.query('commit');
  } catch (error) {
    await owner.query('rollback');
    throw error;
  }
}
