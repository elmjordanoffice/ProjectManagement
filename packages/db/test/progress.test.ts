/**
 * How a task's status and percent are kept in step: the app draws a press by `inStep` (packages/domain/src/taskProgress.ts)
 * before the server has answered, so it must say what the database will save (app.update_task_progress).
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { inStep, type WorkStatus } from '@almodeer/domain';
import { planId } from '../seed/plan';
import { Conn, DEMO, U, prepareTestDatabase } from './harness';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const NOW = [0, 1, 40, 99, 100];
const SETS: { status?: WorkStatus; percent?: number }[] = [
  { status: 'not_started' },
  { status: 'in_progress' },
  { status: 'done' },
  { percent: 0 },
  { percent: 35 },
  { percent: 100 },
  { status: 'in_progress', percent: 0 },
  { status: 'in_progress', percent: 100 },
  { status: 'not_started', percent: 60 },
  { status: 'done', percent: 60 },
];

it('the app draws every press as the database saves it', async () => {
  await app.as(U.layla.id, DEMO.org, async (q) => {
    const task = planId('review');
    let version = Number((await q('select version from plan_task where id = $1', [task]))[0]!.version);
    const save = async (status: string | null, percent: number | null) => {
      version = Number((await q('select app.update_task_progress($1, $2, $3::task_status, $4::smallint) as version', [task, version, status, percent]))[0]!.version);
      const row = (await q('select status, percent_complete from plan_task where id = $1', [task]))[0]!;
      return { status: row.status, percent: Number(row.percent_complete) };
    };
    for (const now of NOW)
      for (const set of SETS) {
        const was = await save(null, now);
        const saved = await save(set.status ?? null, set.percent ?? null);
        expect(inStep(was.percent, set), `${now} then ${JSON.stringify(set)}`).toEqual(saved);
      }
  });
});
