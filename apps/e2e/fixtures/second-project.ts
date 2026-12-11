/**
 * FIXTURE PROJECTS WRITTEN BY US for the sponsor's journeys and the status tests
 * (docs/reports-and-sponsor.md section 18.2). Both are fictional, in the demo organisation, with
 * Layla Haddad as project manager and Omar Saleh as sponsor. The names "Jabal Sahr clinics booking"
 * and "Jabal Sahr Clinics" were checked against public listings of companies and healthcare providers
 * before this file was written, and are kept.
 *
 * - Jabal Sahr clinics booking (JSB), for its fictional client Jabal Sahr Clinics, from 1 February
 *   2027 to 30 June 2027, with no baseline and no budget. "Load the clinic list" runs 10 working days
 *   from Monday 1 March 2027 to Sunday 14 March 2027, 70% done, owned by Layla; its milestone "Clinic
 *   list loaded" is due on Sunday 14 March 2027 under Clause 3.2, owed to no party. "Open booking to
 *   patients" follows for 20 working days, then "Booking live", the key date, due on Wednesday 30 June
 *   2027 under Clause 3.4. On 10 March 2027 it is On track, and the rule foresees At risk from Monday
 *   15 March 2027.
 * - An empty project, with no Schedule, registers, budget or rules, for the too-little-data states.
 *
 * No route creates a project in this phase (the demo's project is seeded), so each project's shell,
 * its parties, people and members, is written by the database's owner (`insertShells`), as the seed
 * writes the demo's. Everything else is made through the API, as Layla would make it
 * (`buildSchedule`).
 */

/** The shells' ids, fixed so a journey can find them. */
export const JABAL_SAHR = {
  project: '01a2309e-9c00-7000-8000-00000000a001',
  partyUs: '01a2309e-9c00-7000-8000-00000000a002',
  partyClient: '01a2309e-9c00-7000-8000-00000000a003',
  personLayla: '01a2309e-9c00-7000-8000-00000000a004',
  personOmar: '01a2309e-9c00-7000-8000-00000000a005',
  name: 'Jabal Sahr clinics booking',
  code: 'JSB',
  client: 'Jabal Sahr Clinics',
  startsOn: '2027-02-01',
  finishesOn: '2027-06-30',
} as const;

export const EMPTY_PROJECT = {
  project: '01a2309e-9c00-7000-8000-00000000b001',
  partyUs: '01a2309e-9c00-7000-8000-00000000b002',
  personLayla: '01a2309e-9c00-7000-8000-00000000b004',
  personOmar: '01a2309e-9c00-7000-8000-00000000b005',
  name: 'Empty project fixture',
  code: 'EPF',
} as const;

/** The demo organisation and the two people on both projects (packages/db/seed/demo.ts). */
const ORG = '01a2309e-2400-7474-937c-3092767fea7f';
const LAYLA = { id: '01a2309e-3f58-7912-b3c2-0ce960fb1f33', name: 'Layla Haddad', email: 'layla@sarab.example' };
const OMAR = { id: '01a2309e-4b10-7b4b-9ddc-35f76baa1834', name: 'Omar Saleh', email: 'omar@sarab.example' };

/** What runs a statement as the database's owner: a pg client, or anything shaped like one. */
export type OwnerQuery = (text: string, params?: unknown[]) => Promise<unknown>;

/** Writes both projects' shells, their parties, people and members. Safe to run again: it replaces them. */
export async function insertShells(query: OwnerQuery): Promise<void> {
  await query('begin');
  try {
    await query('delete from project where id = any($1::uuid[])', [[JABAL_SAHR.project, EMPTY_PROJECT.project]]);
    await query(
      `insert into project (id, org_id, name, code, phase, approach, starts_on, finishes_on, currency)
       values ($1, $2, $3, $4, 'initiating', 'predictive', $5, $6, 'SAR')`,
      [JABAL_SAHR.project, ORG, JABAL_SAHR.name, JABAL_SAHR.code, JABAL_SAHR.startsOn, JABAL_SAHR.finishesOn],
    );
    await query(`insert into project (id, org_id, name, code, phase, approach, currency) values ($1, $2, $3, $4, 'initiating', 'predictive', 'SAR')`, [
      EMPTY_PROJECT.project,
      ORG,
      EMPTY_PROJECT.name,
      EMPTY_PROJECT.code,
    ]);
    const parties: [string, string, string, string][] = [
      [JABAL_SAHR.partyUs, JABAL_SAHR.project, 'Sarab Systems', 'internal'],
      [JABAL_SAHR.partyClient, JABAL_SAHR.project, JABAL_SAHR.client, 'client'],
      [EMPTY_PROJECT.partyUs, EMPTY_PROJECT.project, 'Sarab Systems', 'internal'],
    ];
    for (const [id, project, name, kind] of parties) {
      await query('insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, $4, $5)', [id, ORG, project, name, kind]);
    }
    const people: [string, string, string, { id: string; name: string; email: string }, string, string][] = [
      [JABAL_SAHR.personLayla, JABAL_SAHR.project, JABAL_SAHR.partyUs, LAYLA, 'Project manager', 'manager'],
      [JABAL_SAHR.personOmar, JABAL_SAHR.project, JABAL_SAHR.partyUs, OMAR, 'Delivery director', 'sponsor'],
      [EMPTY_PROJECT.personLayla, EMPTY_PROJECT.project, EMPTY_PROJECT.partyUs, LAYLA, 'Project manager', 'manager'],
      [EMPTY_PROJECT.personOmar, EMPTY_PROJECT.project, EMPTY_PROJECT.partyUs, OMAR, 'Delivery director', 'sponsor'],
    ];
    for (const [id, project, party, user, title, role] of people) {
      await query('insert into person (id, org_id, project_id, party_id, name, role_title, email, user_id) values ($1, $2, $3, $4, $5, $6, $7, $8)', [
        id,
        ORG,
        project,
        party,
        user.name,
        title,
        user.email,
        user.id,
      ]);
      await query('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [
        ORG,
        project,
        user.id,
        role,
        party,
        id,
      ]);
    }
    await query('commit');
  } catch (error) {
    await query('rollback');
    throw error;
  }
}

/** A tRPC call as the person signed in: a procedure's path, its input, and whether it reads or changes. */
export type Call = <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => Promise<T>;

type Added = { id: string; version: number };
type PlanTask = { id: string; name: string; version: number };

/** Jabal Sahr's Schedule, made through the API as Layla, its project manager. */
export async function buildSchedule(call: Call): Promise<void> {
  const projectId = JABAL_SAHR.project;
  const load = await call<Added>(
    'plan.addTask',
    { projectId, name: 'Load the clinic list', duration: 10, start: '2027-03-01', assignees: [{ personId: JABAL_SAHR.personLayla, allocation: 100 }] },
    'mutation',
  );
  const loaded = await call<Added>('plan.addTask', { projectId, name: 'Clinic list loaded', milestone: true, deadline: '2027-03-14' }, 'mutation');
  const booking = await call<Added>('plan.addTask', { projectId, name: 'Open booking to patients', duration: 20 }, 'mutation');
  const live = await call<Added>('plan.addTask', { projectId, name: 'Booking live', milestone: true, deadline: JABAL_SAHR.finishesOn }, 'mutation');
  await call('plan.addLink', { predecessorId: load.id, successorId: loaded.id }, 'mutation');
  await call('plan.addLink', { predecessorId: loaded.id, successorId: booking.id }, 'mutation');
  await call('plan.addLink', { predecessorId: booking.id, successorId: live.id }, 'mutation');
  const version = async (id: string) => (await call<{ tasks: PlanTask[] }>('plan.get', { projectId }, 'query')).tasks.find((t) => t.id === id)!.version;
  await call('plan.updateTask', { taskId: loaded.id, version: await version(loaded.id), deadlineSource: 'Clause 3.2' }, 'mutation');
  await call('plan.updateTask', { taskId: live.id, version: await version(live.id), deadlineSource: 'Clause 3.4' }, 'mutation');
  await call('plan.setProgressMany', { projectId, tasks: [{ taskId: load.id, version: await version(load.id), percent: 70 }] }, 'mutation');
}
