/**
 * Jabal Sahr clinics booking, step 3c's fixture project (docs/reports-and-sponsor.md section 18.2), for
 * step 3f-b's journeys and screenshots of continuous flow and converting (docs/delivery-and-agile.md
 * sections 14, 15 and 22.2): its shell written by the database's owner, its Schedule made through the
 * API as Layla makes it, and, for the shots, the same project in continuous flow as journey F17 leaves
 * it. Demo data, fictional and written by us.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext } from '@playwright/test';
import { buildSchedule, JABAL_SAHR, type Call } from '../fixtures/second-project';
import { E2E_DB } from '../server-env';
import { trpc } from './helpers';
import { moveDay } from './wadi-ghaim';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export { JABAL_SAHR };

/** The items Layla adds to the backlog once the work runs in continuous flow. */
export const FLOW_ITEMS = ['Show each clinic’s hours', 'List the doctors', 'Book a slot', 'Cancel a slot', 'Remind by text message', 'Keep a waiting list'] as const;

/** Journey F17's moves, one on each of six working days (Jabal Sahr works Sunday to Thursday). */
export const FLOW_MOVES: readonly { on: string; item: string; to: 'In progress' | 'In review' | 'Done' }[] = [
  { on: '2027-03-10', item: 'Show each clinic’s hours', to: 'In progress' },
  { on: '2027-03-11', item: 'List the doctors', to: 'In progress' },
  { on: '2027-03-14', item: 'Show each clinic’s hours', to: 'In review' },
  { on: '2027-03-15', item: 'Book a slot', to: 'In progress' },
  { on: '2027-03-16', item: 'Cancel a slot', to: 'In progress' },
  { on: '2027-03-17', item: 'Show each clinic’s hours', to: 'Done' },
];

/** The day the journeys and the demo's other projects are dated around. */
export const DEMO_DAY = '2027-03-10';

/** A tRPC call by its path, as the person signed in on the request context. */
export const caller =
  (request: APIRequestContext): Call =>
  <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') =>
    trpc<T>(request, procedure, input, kind);

/** Writes Jabal Sahr's shell (with the empty project's) as the database's owner, then builds its Schedule through the API as the person signed in on `request`. */
export async function makeJabalSahr(request: APIRequestContext): Promise<void> {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-projects.ts'], { cwd: root, env: { ...process.env, PG_DATABASE: E2E_DB }, stdio: 'inherit' });
  await buildSchedule(caller(request));
}

type Preview = { projectVersion: number; mark: string; rowsChanged: number };

/** Converts a project as its preview shows it, as the project manager signed in on `request`. */
export async function convertProject(request: APIRequestContext, projectId: string, to: 'step_by_step' | 'sprints' | 'mixed' | 'flow', phases?: string[]): Promise<void> {
  const preview = await trpc<Preview>(request, 'approach.conversion', { projectId, to, phases }, 'query');
  await trpc(request, 'approach.convert', { projectId, to, phases, version: preview.projectVersion, mark: preview.mark, language: 'en' }, 'mutation');
}

type BoardColumn = { id: string; preset: string | null; name: string | null; items: { id: string; name: string; version: number }[] };

/** Moves an item to the column of that name on the flow board, through the same route as the board's menu. */
export async function moveItem(request: APIRequestContext, projectId: string, item: string, to: 'In progress' | 'In review' | 'Done'): Promise<void> {
  const board = await trpc<{ columns: BoardColumn[] }>(request, 'flow.board', { projectId }, 'query');
  const preset = { 'In progress': 'in_progress', 'In review': 'in_review', Done: 'done' }[to];
  const row = board.columns.flatMap((c) => c.items).find((i) => i.name === item)!;
  const column = board.columns.find((c) => c.preset === preset)!;
  await trpc(request, 'sprints.moveItem', { projectId, taskId: row.id, version: row.version, columnId: column.id }, 'mutation');
}

/**
 * Jabal Sahr in continuous flow as journeys F18, F16 and F17 leave it, for the shots: on 10 March 2027,
 * converted to Mixed (its task "Open booking to patients" into sprints) and back, so it keeps three
 * sprints read-only, then to Continuous flow; its six items added, Release 1 tied to Booking live, and
 * one move on each of six working days to Wednesday 17 March 2027, the day the shots read. Made the
 * first time a shot needs it; afterwards, only the pinned day is set again.
 */
export async function ensureJabalFlow(request: APIRequestContext): Promise<string> {
  const projects = await trpc<{ id: string; approachChoice?: { choice: string } }[]>(request, 'projects.list', undefined, 'query');
  if (!projects.some((p) => p.id === JABAL_SAHR.project)) {
    await moveDay(request, DEMO_DAY);
    await makeJabalSahr(request);
  }
  const project = await trpc<{ approachChoice: { choice: string } }>(request, 'projects.get', { projectId: JABAL_SAHR.project }, 'query');
  if (project.approachChoice.choice !== 'flow') {
    await moveDay(request, DEMO_DAY);
    const plan0 = await trpc<{ tasks: { id: string; name: string }[] }>(request, 'plan.get', { projectId: JABAL_SAHR.project }, 'query');
    await convertProject(request, JABAL_SAHR.project, 'mixed', [plan0.tasks.find((t) => t.name === 'Open booking to patients')!.id]);
    await convertProject(request, JABAL_SAHR.project, 'step_by_step');
    await convertProject(request, JABAL_SAHR.project, 'flow');
    for (const name of FLOW_ITEMS) await trpc(request, 'backlog.add', { projectId: JABAL_SAHR.project, kind: 'task', name, parentId: null, criteria: [] }, 'mutation');
    const plan = await trpc<{ tasks: { id: string; name: string }[] }>(request, 'plan.get', { projectId: JABAL_SAHR.project }, 'query');
    const live = plan.tasks.find((t) => t.name === 'Booking live')!;
    await trpc(request, 'releases.create', { projectId: JABAL_SAHR.project, name: null, milestoneId: live.id, plannedOn: '2027-06-24' }, 'mutation');
    for (const m of FLOW_MOVES) {
      await moveDay(request, m.on);
      await moveItem(request, JABAL_SAHR.project, m.item, m.to);
    }
  }
  await moveDay(request, FLOW_MOVES.at(-1)!.on);
  return JABAL_SAHR.project;
}

type Client = { connect(): Promise<void>; query(text: string, params?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>; end(): Promise<void> };
const pg = createRequire(path.join(root, 'packages/db/package.json'))('pg') as { Client: new (o: { connectionString: string }) => Client };

/**
 * Everything a person entered on a project's plan, as the table owner reads it: each task's name,
 * place, duration and progress, its people, links, comments and check-ins. Journey F18 reads it
 * before and after the round trip, as the server's own test does; it only reads.
 */
export async function enteredOn(project: string): Promise<Record<string, Record<string, unknown>[]>> {
  const c = new pg.Client({ connectionString: `postgres://almodeer_owner:almodeer_owner@${process.env.PG_HOST ?? 'localhost:5432'}/${E2E_DB}` });
  await c.connect();
  try {
    const q = async (text: string) => (await c.query(text, [project])).rows;
    return {
      tasks: await q('select id, parent_id, position, name, duration, kind, status, percent_complete, deadline::text, owed_to_party_id from plan_task where project_id = $1 order by id'),
      assignments: await q('select task_id, person_id, allocation from task_assignment where project_id = $1 order by task_id, person_id'),
      links: await q('select predecessor_id, successor_id, type, lag from task_link where project_id = $1 order by predecessor_id, successor_id'),
      comments: await q('select id, task_id, body from task_comment where project_id = $1 order by id'),
      checkins: await q('select id, task_id, person_id, confidence from commitment_checkin where project_id = $1 order by id'),
    };
  } finally {
    await c.end();
  }
}
