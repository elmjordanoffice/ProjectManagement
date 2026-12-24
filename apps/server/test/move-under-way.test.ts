/**
 * "Move unfinished work to after today" for work under way that its links put later (E180; docs/plan-and-tasks.md section 3.5), through
 * the routes on the seed: what the preview shows is what the forecast reads and what the move applies, and one undo takes it all back.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase } from '../../../packages/db/test/harness';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';

const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let layla: ReturnType<typeof clientFor>;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  layla = clientFor(built.app, await signIn(built.app, DEMO.users.layla.email));
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await pools?.app.end();
  await pools?.auth.end();
});

const plan = () => layla.plan.get.query({ projectId: P });
const task = async (key: string) => (await plan()).tasks.find((t) => t.id === planId(key))!;
const held = async (key: string) => {
  const { start, finish, duration, constraint } = await task(key);
  return { start, finish, duration, constraint };
};
const forecast = async () => (await layla.status.read.query({ projectId: P })).forecast!;
/** Applies the move the preview shows, checks the plan against it and against the forecast, and undoes it. */
async function moved(check: (preview: Awaited<ReturnType<typeof layla.plan.moveUnfinishedPreview.query>>) => Promise<void>) {
  const before = await plan();
  const preview = await layla.plan.moveUnfinishedPreview.query({ projectId: P });
  const { earliest } = await forecast();
  expect(preview.keyDate!.after).toBe(earliest);
  const applied = await layla.plan.moveUnfinished.mutate({ projectId: P, expected: preview.updates.map((u) => ({ taskId: u.taskId, version: u.version })) });
  const after = await plan();
  const now = new Map(after.tasks.map((t) => [t.id, t]));
  expect(preview.moved.map((m) => [m.name, now.get(m.taskId)!.start, now.get(m.taskId)!.finish])).toEqual(preview.moved.map((m) => [m.name, m.startAfter, m.finishAfter]));
  expect(after.keyDate!.planned).toBe(earliest);
  // Moved once, there is nothing left to move, and the forecast stays where it was.
  expect((await layla.plan.moveUnfinishedPreview.query({ projectId: P })).updates).toEqual([]);
  expect((await forecast()).earliest).toBe(earliest);
  await check(preview);
  await layla.plan.restoreMovedWork.mutate({ projectId: P, tasks: applied.restore });
  const fields = (p: typeof before) => p.tasks.map((t) => [t.name, t.start, t.finish, t.duration, t.constraint]);
  expect(fields(await plan())).toEqual(fields(before));
}

describe('work under way that what it waits for puts later', () => {
  it('goes on after it with the days that were left, in the preview, the workload’s days, the forecast and the plan', async () => {
    // The prototype, half of its 15 days done, now waits for the design document too: planned from 15 February, it is late with it.
    await layla.plan.addLink.mutate({ predecessorId: planId('sdd'), successorId: planId('ux'), type: 'FS', lag: 0, lagUnit: 'd' });
    expect((await task('ux')).left).toEqual({ start: '2027-03-18', finish: '2027-03-29' });
    await moved(async (preview) => {
      expect(preview.moved.find((m) => m.taskId === planId('ux'))).toMatchObject({ startBefore: '2027-02-15', startAfter: '2027-03-18', finishAfter: '2027-03-29', how: 'resumes' });
      // Eight days, not those and the 17 that went by before 10 March again.
      expect(await held('ux')).toMatchObject({ duration: 8 });
    });
  });

  it('stays where it is once it is done, and one undo gives it back its own date rule', async () => {
    const ux = await task('ux');
    await layla.tasks.updateProgress.mutate({ taskId: ux.id, version: ux.version, status: 'done' });
    const was = await held('ux');
    await moved(async (preview) => {
      expect(preview.moved.map((m) => m.taskId)).not.toContain(planId('ux'));
      expect(await held('ux')).toEqual({ ...was, constraint: { type: 'MSO', date: was.start } });
      // The work after it is free to start, and the document is no more critical for having been overtaken.
      expect(preview.moved.find((m) => m.taskId === planId('review'))).toMatchObject({ startAfter: '2027-03-18' });
    });
    expect(await held('ux')).toEqual(was);
  });
});
