/**
 * What a person puts off with "Not this week" (migrations 0121 and 0130): kept with them, read by them alone, on a
 * project they can see, and never mixed with what they have seen of a space.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, prepareTestDatabase, U, type Query } from './harness';

let app: Conn;
const P = DEMO.project;
const pin = (q: Query) => q("select set_config('app.today', '2027-03-10', true)");
const putOff = (q: Query, project: string, parts: string | string[], until: string | null) => q('select app.put_off_matters($1, $2::text[], $3::date)', [project, [parts].flat(), until]);
const kept = async (q: Query, project = P) => (await q("select put_off from last_seen where project_id = $1 and space = 'matters'", [project]))[0]?.put_off ?? null;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 300_000);
afterAll(async () => app?.close());

describe('a matter put off', () => {
  it('keeps the day it comes back, for the person who put it off alone', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      await putOff(q, P, 'replan:2027-03-07', '2027-03-14');
      expect(await kept(q)).toEqual({ 'replan:2027-03-07': '2027-03-14' });
      for (const other of [U.hana, U.yousef, U.omar, U.salma, U.faris]) {
        await q("select set_config('app.user_id', $1, true)", [other.id]);
        expect([other.name, await q("select 1 from last_seen where space = 'matters'")]).toEqual([other.name, []]);
      }
    });
  });

  it('comes back when no day is given, and forgets the days that have passed', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      await putOff(q, P, 'a', '2027-03-11');
      await putOff(q, P, 'b', '2027-03-14');
      await q("select set_config('app.today', '2027-03-12', true)");
      await putOff(q, P, 'c', '2027-03-20');
      expect(await kept(q)).toEqual({ b: '2027-03-14', c: '2027-03-20' });
      await putOff(q, P, 'b', null);
      expect(await kept(q)).toEqual({ c: '2027-03-20' });
    });
  });

  it('keeps every part of a matter of many, and brings them all back together', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      const parts = Array.from({ length: 200 }, (_, i) => `chain:01a2309f-0000-7000-8000-${String(i).padStart(12, '0')}`);
      await putOff(q, P, 'a', '2027-03-14');
      await putOff(q, P, parts, '2027-03-14');
      expect(Object.keys((await kept(q)) ?? {})).toHaveLength(201);
      await putOff(q, P, parts, null);
      expect(await kept(q)).toEqual({ a: '2027-03-14' });
    });
  });

  it('leaves what the person has seen of Today as it was', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      const [before] = await q("select seen_at, opened from app.visit_seen($1, 'today')", [P]);
      await putOff(q, P, 'a', '2027-03-14');
      const [after] = await q("select seen_at, opened from last_seen where project_id = $1 and space = 'today'", [P]);
      expect(after).toEqual({ seen_at: before!.seen_at, opened: before!.opened });
    });
  });

  it('is refused on a project the person cannot see, from either organisation, and to no one signed in', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => putOff(q, OTHER.project, 'a', '2027-03-14'))).rejects.toThrow(/project not found/);
    await expect(app.as(OTHER.pm.id, OTHER.org, (q) => putOff(q, P, 'a', '2027-03-14'))).rejects.toThrow(/project not found/);
    await expect(app.as(OTHER.pm.id, DEMO.org, (q) => putOff(q, P, 'a', '2027-03-14'))).rejects.toThrow(/project not found/);
    await expect(app.as(null, null, (q) => putOff(q, P, 'a', '2027-03-14'))).rejects.toThrow(/project not found/);
  });

  it('is written through the function only, with parts it can keep', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => q("update last_seen set put_off = '{}'"))).rejects.toThrow(/permission denied/);
    for (const parts of [[], [''], ['a', 'x'.repeat(201)], Array.from({ length: 501 }, (_, i) => `p${i}`)]) {
      await expect(app.as(U.layla.id, DEMO.org, (q) => putOff(q, P, parts, '2027-03-14'))).rejects.toThrow(/invalid/);
    }
  });
});
