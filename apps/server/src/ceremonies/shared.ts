/**
 * What the ceremonies' routes share (docs/delivery-and-agile.md section 10): the project's day, set
 * for the transaction so the history the database writes carries it, who the caller is on the project
 * and which responsibilities they hold, and a sprint found by its number. Every answer of the database
 * is the caller's own: their row-level security decides what they read.
 */
import { TRPCError } from '@trpc/server';
import { createCalendar, type Calendar } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import { todayIn } from '../plan/snapshot';

/** The project's day, set as `app.today` for the transaction (docs/architecture.md section 3.14), with its calendar. */
export async function projectDay(tx: Tx, projectId: string, pinned: string | undefined): Promise<{ today: string; calendar: Calendar }> {
  const row = (await tx.execute<{ time_zone: string; working_weekdays: number[]; holidays: string[] }>(sql`select time_zone, working_weekdays, holidays::text[] as holidays from project where id = ${projectId}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const today = todayIn(row.time_zone, pinned);
  await tx.execute(sql`select set_config('app.today', ${today}, true)`);
  return { today, calendar: createCalendar({ workingWeekdays: row.working_weekdays, holidays: row.holidays }) };
}

/** Who the caller is on the project: their person, and what they hold on top of their role. */
export interface Caller {
  person: string | null;
  /** The project manager or co-manager. */
  manages: boolean;
  projectManager: boolean;
  /** The managers and the team lead: they run the sprints and record the team's records. */
  runsSprints: boolean;
  /** The managers and the team on our side: they read stand-up answers and retrospectives. */
  readsTeamRecords: boolean;
  /** Those who read the plan: the managers, the team and the sponsor. */
  seesPlan: boolean;
  productOwner: boolean;
  role: string | null;
}

/**
 * Whether a review's or retrospective's "Held on" is a day it could have been held on: from the
 * sprint's last day, from which the record is offered and which it takes by default, to today
 * (docs/delivery-and-agile.md sections 10.2 and 10.3).
 */
export function heldOnFits(sprint: Pick<SprintRow, 'endsOn'>, heldOn: string, today: string): boolean {
  return heldOn >= sprint.endsOn && heldOn <= today;
}

export async function caller(tx: Tx, projectId: string): Promise<Caller> {
  const row = (
    await tx.execute<{ person: string | null; manages: boolean; pm: boolean; runs: boolean; team: boolean; plan: boolean; po: boolean; role: string | null }>(
      sql`select (select id from person where project_id = ${projectId} and user_id = app.user_id() limit 1) as person,
                 app.manages_project(${projectId}) as manages, app.is_project_manager(${projectId}) as pm, app.runs_sprints(${projectId}) as runs,
                 app.reads_team_records(${projectId}) as team, app.sees_plan(${projectId}) as plan, app.is_product_owner(${projectId}) as po,
                 app.project_role(${projectId})::text as role`,
    )
  ).rows[0]!;
  return { person: row.person, manages: row.manages, projectManager: row.pm, runsSprints: row.runs, readsTeamRecords: row.team, seesPlan: row.plan, productOwner: row.po, role: row.role };
}

export type SprintRow = {
  id: string;
  number: number;
  name: string | null;
  goal: string | null;
  startsOn: string;
  endsOn: string;
  state: 'planned' | 'active' | 'closed' | 'cancelled';
};

const SPRINT = sql`select id, number, name, goal, starts_on::text as "startsOn", ends_on::text as "endsOn", state from sprint`;

/** A sprint of the project by its number, as the caller reads it; refused as not found for anyone who does not read the plan. */
export async function sprintByNumber(tx: Tx, projectId: string, number: number): Promise<SprintRow> {
  const row = (await tx.execute<SprintRow>(sql`${SPRINT} where project_id = ${projectId} and number = ${number}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** The running sprint, if any. */
export async function activeSprint(tx: Tx, projectId: string): Promise<SprintRow | null> {
  return (await tx.execute<SprintRow>(sql`${SPRINT} where project_id = ${projectId} and state = 'active'`)).rows[0] ?? null;
}

/** The person's name who leads the team, for "It reaches Yousef Karim, the team lead." */
export async function teamLeadName(tx: Tx, projectId: string): Promise<string | null> {
  return (await tx.execute<{ name: string }>(sql`select pe.name from agile_setup s join person pe on pe.id = s.team_lead_id where s.project_id = ${projectId}`)).rows[0]?.name ?? null;
}

export const notAllowed = () => new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
