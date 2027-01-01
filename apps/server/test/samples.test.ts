/**
 * A demo copy that began with fewer samples gets the others when it starts (scripts/samples.ts), as the
 * database's owner, who is no superuser: what people did in the project it has stays, the accounts it lacks
 * are made, the finished project's times read as the days of its story, and a second start adds nothing.
 */
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addSamples } from '../scripts/samples';
import { baseEnv } from './helpers';

const ownerUrl = roleUrl('owner', TEST_DB);
let owner: pg.Client;
const rows = async (text: string, values: unknown[] = []) => (await owner.query<Record<string, unknown>>(text, values)).rows;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: ownerUrl });
  await owner.connect();
  // As an earlier version left it: two of the demo's people had no account yet, and someone had renamed the project.
  for (const { id } of [DEMO.users.reem, DEMO.users.lina]) {
    await owner.query('delete from membership where user_id = $1', [id]);
    await owner.query('delete from app_user where id = $1', [id]);
    await owner.query('delete from auth."user" where id = $1', [id]);
  }
  await owner.query("update project set name = 'Our own name for it' where id = $1", [DEMO.project]);
}, 60_000);
afterAll(async () => owner?.end());

it('adds what is missing, and nothing the second time', async () => {
  expect(await addSamples(ownerUrl, baseEnv)).toEqual(['WGR', 'QLR', 'QPP']);
  expect(await rows('select code, name from project where org_id = $1 order by created_at', [DEMO.org])).toEqual([
    { code: 'QPP', name: 'Our own name for it' },
    { code: 'WGR', name: 'Wadi Ghaim refill app' },
    { code: 'QLR', name: 'Qamar lab results app' },
  ]);
  expect(await rows('select count(*)::int as people from membership where user_id = any($1::uuid[])', [[DEMO.users.reem.id, DEMO.users.lina.id]])).toEqual([{ people: 2 }]);
  // The finished project's report was approved in November 2026, on the day the demo is read on.
  expect((await rows("select (max(approved_at) < now() - interval '90 days') as past from outgoing_approval a join project p on p.id = a.project_id where p.code = 'QLR'"))[0]).toEqual({ past: true });
  // Every check the owner had set aside for that is back.
  expect(await rows("select count(*)::int as off from pg_trigger where not tgisinternal and tgenabled <> 'O'")).toEqual([{ off: 0 }]);

  const before = await rows('select count(*)::int as messages from message');
  expect(await addSamples(ownerUrl, baseEnv)).toEqual([]);
  expect(await rows('select count(*)::int as messages from message')).toEqual(before);
}, 180_000);

it('is refused in production', async () => {
  await expect(addSamples(ownerUrl, { ...baseEnv, NODE_ENV: 'production' })).rejects.toThrow(/only in a demo copy/);
});
