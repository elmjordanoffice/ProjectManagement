/**
 * The log of what Deputy did, page by page (docs/living-plans.md 12.1): the panel lists fifty jobs
 * at a time, newest first, and "Show older" asks for the next fifty from where the last page ended.
 * No job is listed twice or left out, and the last page says there is nothing older.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';

type Who = 'layla' | 'yousef';

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<Who, string>;
const P = DEMO.project;
const api = (who: Who) => clientFor(built.app, cookies[who]);

/** The jobs written for the test, oldest first. */
const written: { id: string; by: Who }[] = [];

/** Every page of the log, as the panel's "Show older" button fetches them one after another. */
async function allPages(who: Who) {
  const pages = [await api(who).deputy.actions.query({ projectId: P })];
  for (let cursor = pages[0]!.nextCursor; cursor !== null; cursor = pages.at(-1)!.nextCursor) {
    pages.push(await api(who).deputy.actions.query({ projectId: P, cursor }));
    if (pages.length > 10) throw new Error('the log never ends');
  }
  return pages;
}

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools);
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  for (const who of ['layla', 'yousef'] as const) cookies[who] = await signIn(built.app, DEMO.users[who].email);

  // 111 jobs, one at a time as jobs run, with the database's own time-ordered ids: 61 asked by the
  // project manager and 50 by a team member, mixed. The pause keeps each job in its own millisecond.
  await owner.query('delete from assistant_action where project_id = $1', [P]);
  for (let i = 0; i < 111; i++) {
    const by: Who = i % 9 < 5 && written.filter((w) => w.by === 'yousef').length < 50 ? 'yousef' : 'layla';
    await owner.query('select pg_sleep(0.002)');
    const { rows } = await owner.query<{ id: string }>(
      `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, error)
       values (app.uuidv7(), $1, $2, 'read_documents', 'extraction_run', gen_random_uuid(), $3, 'failed', 'refused') returning id`,
      [DEMO.org, P, DEMO.users[by].id],
    );
    written.push({ id: rows[0]!.id, by });
  }
}, 60_000);

afterAll(async () => {
  await built?.events.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('the log of what Deputy did, page by page', () => {
  it('lists fifty jobs at a time, newest first, with no job twice or left out, and ends on a page that says nothing is older', async () => {
    expect(written.filter((w) => w.by === 'yousef')).toHaveLength(50);
    const pages = await allPages('layla');
    expect(pages.map((p) => p.actions.length)).toEqual([50, 50, 11]);
    // Each page but the last says where the next one starts: its own last job.
    expect(pages.map((p) => p.nextCursor)).toEqual([pages[0]!.actions[49]!.id, pages[1]!.actions[49]!.id, null]);

    // The pages, read in order as the panel shows them, are every job once, newest first.
    const shown = pages.flatMap((p) => p.actions);
    expect(shown.map((a) => a.id)).toEqual(written.map((w) => w.id).reverse());
    const times = shown.map((a) => a.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(new Set(times).size).toBe(times.length);
  });

  it('pages a team member’s own jobs alone, and a list of exactly fifty fits on one page with nothing older', async () => {
    const pages = await allPages('yousef');
    expect(pages).toHaveLength(1);
    expect(pages[0]!.nextCursor).toBeNull();
    expect(pages[0]!.actions.map((a) => a.id)).toEqual(
      written
        .filter((w) => w.by === 'yousef')
        .map((w) => w.id)
        .reverse(),
    );
    expect(pages[0]!.actions.every((a) => a.requestedBy === 'Yousef Karim')).toBe(true);
  });

  it('names the plan or the document each job wrote, to the managers who may open it, and nothing for the rest', async () => {
    const ids = (await owner.query('select app.uuidv7() as run, app.uuidv7() as letter, app.uuidv7() as plan')).rows[0] as { run: string; letter: string; plan: string };
    const jobs = ['fffffff0-0000-4000-8000-0000000028a1', 'fffffff0-0000-4000-8000-0000000028a2', 'fffffff0-0000-4000-8000-0000000028a3'];
    const job = (id: string, task: string, type: string, subject: string, by: Who) =>
      owner.query(
        `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, error) values ($1, $2, $3, $4, $5, $6, $7, 'failed', 'refused')`,
        [id, DEMO.org, P, task, type, subject, DEMO.users[by].id],
      );
    try {
      await owner.query("insert into plan_document (id, org_id, project_id, kind, created_by) values ($1, $2, $3, 'charter', $4)", [ids.plan, DEMO.org, P, DEMO.users.layla.id]);
      await owner.query("insert into plan_run (id, org_id, project_id, kind, document_id, language, requested_by) values ($1, $2, $3, 'draft', $4, 'en', $5)", [ids.run, DEMO.org, P, ids.plan, DEMO.users.layla.id]);
      await owner.query(
        "insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, content, content_hash, created_by) values ($1, $2, $3, 'word_request', 'Asking for word of the test data', 'en', $4, '{}', repeat('a', 64), $5)",
        [ids.letter, DEMO.org, P, DEMO.partyClient, DEMO.users.layla.id],
      );
      await job(jobs[0]!, 'draft_plan', 'plan_run', ids.run, 'layla');
      await job(jobs[1]!, 'draft_report', 'outgoing', ids.letter, 'layla');
      await job(jobs[2]!, 'draft_plan', 'plan_run', ids.run, 'yousef');
      const about = async (who: Who) => new Map((await allPages(who)).flatMap((p) => p.actions).map((a) => [a.id, a.about]));
      const laylas = await about('layla');
      expect(jobs.map((id) => laylas.get(id))).toEqual([{ plan: 'charter', documentId: ids.plan }, { document: 'word_request', title: 'Asking for word of the test data' }, { plan: 'charter', documentId: ids.plan }]);
      expect(laylas.get(written[0]!.id)).toBeNull();
      // Yousef reads his own jobs, and not which draft one was about.
      const yousefs = await about('yousef');
      expect(jobs.map((id) => yousefs.get(id))).toEqual([undefined, undefined, null]);
    } finally {
      await owner.query('delete from assistant_action where id = any($1)', [jobs]);
      await owner.query('delete from outgoing where id = $1', [ids.letter]);
      await owner.query('delete from plan_run where id = $1', [ids.run]);
      await owner.query('delete from plan_document where id = $1', [ids.plan]);
    }
  });

  it('starts the next page after the job named, never with it', async () => {
    const newest = written.at(-1)!.id;
    const after = await api('layla').deputy.actions.query({ projectId: P, cursor: newest });
    expect(after.actions[0]!.id).toBe(written.at(-2)!.id);
    expect(after.actions.map((a) => a.id)).not.toContain(newest);
    // From the oldest job there is nothing older.
    expect(await api('layla').deputy.actions.query({ projectId: P, cursor: written[0]!.id })).toEqual({ actions: [], nextCursor: null });
  });
});
