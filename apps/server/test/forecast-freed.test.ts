/**
 * Work done never makes the likely finish later (E180; docs/reports-and-sponsor.md section 6.1), through the routes on the seed. A task's
 * planned days count only from the day it was free to go ahead, so the status's evidence carries the days for it: when each task began,
 * and when a done one came to count as done, which for a milestone delivered earlier is the day its party accepted it.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, withContext } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { readStatusEvidence } from '../src/status/evidence';
import { recordSeededStatus } from '../src/status/seed';
import { baseEnv, client as clientFor, signIn } from './helpers';

const P = DEMO.project;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
type Who = 'layla' | 'salma';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

beforeAll(async () => {
  await prepareTestDatabase();
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of ['layla', 'salma'] as const) cookies[who] = await signIn(built.app, DEMO.users[who].email);
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await pools?.app.end();
  await pools?.auth.end();
});

const finish = async () => {
  const { forecast } = await api('layla').status.read.query({ projectId: P });
  return { earliest: forecast!.earliest, likely: forecast!.likely };
};
const done = async (key: string) => {
  const { version } = (await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === planId(key))!;
  await api('layla').tasks.updateProgress.mutate({ taskId: planId(key), version, status: 'done' });
};
const recorded = async (key: string, day: string) => {
  const got = await withContext(createDb(pools.app), { userId: DEMO.users.layla.id, orgId: DEMO.org }, (tx) => readStatusEvidence(tx, P, day, DEMO.users.layla.id, day));
  const { startedOn, finishedOn, countedDoneOn } = got!.evidence.schedule.tasks.find((t) => t.id === planId(key))!;
  return { startedOn, finishedOn, countedDoneOn };
};

describe('work done and the likely finish', () => {
  it('each piece of the design done on 10 March brings the likely date nearer, though it frees what the baseline planned long ago', async () => {
    expect(await finish()).toEqual({ earliest: '2027-09-26', likely: '2027-12-08' });
    await done('sdd');
    // It was 16 December: ten days the baseline had planned for the prototype's review came in with nothing done.
    expect(await finish()).toEqual({ earliest: '2027-09-26', likely: '2027-11-01' });
    await done('ux');
    expect(await finish()).toEqual({ earliest: '2027-09-14', likely: '2027-09-14' });
    await done('review');
    expect(await finish()).toEqual({ earliest: '2027-09-01', likely: '2027-09-01' });
    // The seed keeps the day the design document was begun; the review's is the day its progress first rose from nothing.
    expect(await recorded('sdd', '2027-03-10')).toEqual({ startedOn: '2027-02-02', finishedOn: '2027-03-10', countedDoneOn: undefined });
    expect(await recorded('review', '2027-03-10')).toEqual({ startedOn: '2027-03-10', finishedOn: '2027-03-10', countedDoneOn: undefined });
  });

  it('a milestone delivered a week before the client accepts it frees the build on the day it is accepted, so accepting it never moves the date later', async () => {
    const layla = api('layla');
    const delivery = await layla.acceptance.deliver.mutate({ taskId: planId('m2'), deliveredOn: '2027-03-10', reviewRuleId: null, payFactId: null });
    const shared = await layla.acceptance.share.mutate({ id: delivery.id, version: delivery.version });
    env.ALMODEER_TODAY = '2027-03-21';
    const waiting = await finish();
    await api('salma').acceptance.answer.mutate({ id: delivery.id, version: shared.version, projectId: P, accept: true, note: null });
    expect(await recorded('m2', '2027-03-21')).toMatchObject({ finishedOn: '2027-03-10', countedDoneOn: '2027-03-21' });
    const accepted = await finish();
    expect(accepted.earliest! <= waiting.earliest!).toBe(true);
    expect(accepted.likely! <= waiting.likely!).toBe(true);
    // The build can go ahead from here. Left alone for two weeks, it moves the date later by more than the two weeks.
    env.ALMODEER_TODAY = '2027-04-04';
    const alone = await finish();
    const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
    expect(days(accepted.earliest!, alone.earliest!)).toBeLessThanOrEqual(14);
    expect(days(accepted.likely!, alone.likely!)).toBeGreaterThan(14);
  });
});
