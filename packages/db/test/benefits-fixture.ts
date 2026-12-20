/**
 * Benefits after go-live for the database tests (migration 0109; docs/closure-and-portfolio.md section 5),
 * written by the test harness as the table owner, past row-level security, so the access tests have rows
 * to act on. Not part of the demo seed: QLR's benefits are played through the routes by
 * apps/server/scripts/benefits.ts.
 */
import type pg from 'pg';
import { DEMO } from '../seed/demo';
import { fixtureId } from './registers-fixture';

/** Rows of the other organisation, so another organisation's benefits have rows to miss. */
export const OTHER_BENEFIT = {
  entry: '01a2309f-0000-7000-8000-0000000005b1',
  import: '01a2309f-0000-7000-8000-0000000005b2',
  value: '01a2309f-0000-7000-8000-0000000005b3',
  verdict: '01a2309f-0000-7000-8000-0000000005b4',
} as const;

/** A benefit of the other organisation, measured, with an imported value and a verdict. */
export async function insertOtherBenefits(c: pg.Client, other: { org: string; project: string; person: string; userId: string }): Promise<void> {
  const base = [other.org, other.project];
  await c.query(
    `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, 'benefit', 'Other benefit', $4, 'planned', '2027-01-01', $5, 'confirmed', 'manager', $6, $6)`,
    [OTHER_BENEFIT.entry, ...base, other.person, { measure: 'Other measure.', startingValue: null, target: null, targetDate: null, unit: 'cases', better: 'up', decimals: 0, targetValue: 10, measureFrom: { date: '2027-01-01' }, every: 'month', valuesFrom: 'Other report' }, other.userId],
  );
  await c.query(
    `insert into benefit_import (id, org_id, project_id, file_key, sha256, file_name, rows_read, rows_kept, imported_on, imported_by)
     values ($1, $2, $3, $4, $5, 'other.xlsx', 1, 1, '2027-03-01', $6)`,
    [OTHER_BENEFIT.import, ...base, `${other.org}/${'a'.repeat(64)}`, 'a'.repeat(64), other.userId],
  );
  await c.query(
    `insert into benefit_value (id, org_id, project_id, benefit_id, kind, for_on, value, source, import_id, recorded_on, recorded_by)
     values ($1, $2, $3, $4, 'value', '2027-01-31', 7, 'import', $5, '2027-03-01', $6)`,
    [OTHER_BENEFIT.value, ...base, OTHER_BENEFIT.entry, OTHER_BENEFIT.import, other.userId],
  );
  await c.query(
    `insert into benefit_verdict (id, org_id, project_id, benefit_id, verdict, reason, facts, on_day, by_user)
     values ($1, $2, $3, $4, 'stopped', 'Other reason.', '{}', '2027-03-02', $5)`,
    [OTHER_BENEFIT.verdict, ...base, OTHER_BENEFIT.entry, other.userId],
  );
}

/** A third benefit on the demo project, owned by Yousef Karim, a team member, beside the register fixture's two owned by Omar Saleh. */
export const TEAM_BENEFIT = fixtureId('benefit:3');

export async function insertTeamBenefit(c: pg.Client): Promise<void> {
  await c.query(
    `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, 'benefit', 'Clinic staff answer fewer booking calls.', $4, 'planned', '2027-03-01', $5, 'confirmed', 'manager', $6, $6)`,
    [TEAM_BENEFIT, DEMO.org, DEMO.project, DEMO.people.yousef, { measure: 'Booking calls answered by clinic staff, a month.', startingValue: null, target: null, targetDate: null }, DEMO.users.layla.id],
  );
}
