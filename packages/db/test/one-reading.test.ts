/**
 * One reading (packages/db/src/client.ts, `withReading`; docs/architecture.md section 3.18.1): what a page
 * made of many reads asks is asked together and once, as one person in one organisation, sees the records as
 * they stood when it opened, changes nothing, and is over when it ends. The last holds for every transaction
 * the app opens: a question left behind by a part that was still running never reaches the connection, which
 * is someone else's by then.
 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, sql, withContext, withReading, type Db, type Tx } from '../src';
import { roleUrl } from '../scripts/env';
import { DEMO, OTHER, prepareTestDatabase, TEST_DB, U } from './harness';

const LAYLA = { userId: U.layla.id, orgId: DEMO.org };
const THEIRS = { userId: OTHER.pm.id, orgId: OTHER.org };

let pool: pg.Pool;
let db: Db;
beforeAll(async () => {
  await prepareTestDatabase();
  pool = createPool(roleUrl('app', TEST_DB), 1);
  db = createDb(pool);
}, 60_000);
afterAll(async () => pool?.end());

const moment = (tx: Tx) => tx.execute<{ at: string }>(sql`select clock_timestamp()::text as at`).then((r) => r.rows[0]!.at);
const nameOf = (tx: Tx, id: string) => tx.execute<{ name: string }>(sql`select name from project where id = ${id}`).then((r) => r.rows[0]?.name ?? null);
const reader = (tx: Tx) => tx.execute<{ who: string }>(sql`select app.user_id()::text as who`).then((r) => r.rows[0]!.who);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

describe('one reading', () => {
  it('asks a question once, however many ask it, and each different one for itself', async () => {
    const [together, apart, names] = await withReading(db, LAYLA, async (tx) => [
      await Promise.all([moment(tx), moment(tx)]),
      await moment(tx),
      await Promise.all([nameOf(tx, DEMO.project), nameOf(tx, OTHER.project)]),
    ]);
    expect(new Set([...together, apart]).size).toBe(1);
    expect(names).toEqual([expect.any(String), null]);
    // The next reading, and any other transaction, asks afresh.
    const next = await withReading(db, LAYLA, moment);
    expect(next).not.toBe(apart);
    const [first, second] = await withContext(db, LAYLA, async (tx) => [await moment(tx), await moment(tx)]);
    expect(first).not.toBe(second);
  });

  it('is one person’s in one organisation: two at once on one connection never hear each other’s answers', async () => {
    const [layla, theirs] = await Promise.all([
      withReading(db, LAYLA, async (tx) => ({ who: await reader(tx), ours: await nameOf(tx, DEMO.project), others: await nameOf(tx, OTHER.project) })),
      withReading(db, THEIRS, async (tx) => ({ who: await reader(tx), ours: await nameOf(tx, DEMO.project), others: await nameOf(tx, OTHER.project) })),
    ]);
    expect(layla).toEqual({ who: LAYLA.userId, ours: expect.any(String), others: null });
    expect(theirs).toEqual({ who: THEIRS.userId, ours: null, others: 'Other project' });
  });

  it('changes nothing', async () => {
    await expect(withReading(db, LAYLA, (tx) => tx.execute(sql`update project set name = 'Changed' where id = ${DEMO.project}`))).rejects.toMatchObject({ cause: { code: '25006' } });
    expect(await withReading(db, LAYLA, (tx) => nameOf(tx, DEMO.project))).not.toBe('Changed');
  });

  it('keeps no answer from before a setting: the same plain question is answered for the day set last', async () => {
    const day = (tx: Tx) => tx.execute<{ on: string }>(sql`select current_setting('app.today', true) as on`).then((r) => r.rows[0]!.on);
    const set = (tx: Tx, on: string) => tx.execute(sql`select set_config('app.today', ${on}, true)`);
    const days = await withReading(db, LAYLA, async (tx) => {
      await set(tx, '2027-03-10');
      const first = await day(tx);
      await set(tx, '2027-03-11');
      const second = await day(tx);
      await tx.execute(sql.raw(`set local app.today = '2027-03-12'`));
      const third = await day(tx);
      await set(tx, '2027-03-10');
      return [first, second, third, await day(tx)];
    });
    expect(days).toEqual(['2027-03-10', '2027-03-11', '2027-03-12', '2027-03-10']);
  });

  it('gives nobody what was answered for the person set before them, even what was asked in the same breath', async () => {
    const as = (tx: Tx, who: { userId: string; orgId: string }) => tx.execute(sql`select set_config('app.user_id', ${who.userId}, true), set_config('app.org_id', ${who.orgId}, true)`);
    const both = async (tx: Tx) => ({ who: await reader(tx), ours: await nameOf(tx, DEMO.project), others: await nameOf(tx, OTHER.project) });
    const layla = { who: LAYLA.userId, ours: expect.any(String), others: null };
    const theirs = { who: THEIRS.userId, ours: null, others: 'Other project' };
    const [first, second, third, again] = await withReading(db, LAYLA, async (tx) => {
      const before = await both(tx);
      await as(tx, THEIRS);
      const after = await both(tx);
      // Asked together, one before the setting and one after it: each is answered for whoever was set when it was asked.
      const asked = reader(tx);
      const setting = as(tx, LAYLA);
      const askedAfter = reader(tx);
      await setting;
      return [before, after, [await asked, await askedAfter], await both(tx)] as const;
    });
    expect([first, second, again]).toEqual([layla, theirs, layla]);
    expect(third).toEqual([THEIRS.userId, LAYLA.userId]);
  });
});

describe.each([
  ['a reading', withReading],
  ['any transaction', withContext],
])('%s', (_, open) => {
  it('is over once it ends: what asks later is refused, and the connection goes on as the next person’s', async () => {
    let kept: Tx | undefined;
    await open(db, LAYLA, async (tx) => {
      kept = tx;
      await reader(tx);
    });
    await expect(kept!.execute(sql`select 1`)).rejects.toThrow('This transaction is over.');
    // The same connection, now another organisation's.
    const seen = await open(db, THEIRS, async (tx) => {
      await expect(kept!.execute(sql`select name from project`)).rejects.toThrow('This transaction is over.');
      return reader(tx);
    });
    expect(seen).toBe(THEIRS.userId);
  });

  it('when one of several parts fails, fails as that part did, and the parts still running reach nobody else’s connection', async () => {
    const later: Promise<unknown>[] = [];
    const failing = open(db, LAYLA, (tx) => {
      const slow = wait(150).then(() => tx.execute(sql`select name from project`));
      later.push(slow.catch((e: Error) => e.message));
      return Promise.all([slow, tx.execute(sql`select 1 / ${0}::int`)]);
    });
    await expect(failing).rejects.toMatchObject({ cause: { code: '22012' } });
    // The one connection is free at once, and serves someone else while the slow part wakes up.
    const seen = await open(db, THEIRS, async (tx) => {
      await wait(250);
      return [await reader(tx), (await tx.execute<{ name: string }>(sql`select name from project`)).rows.map((r) => r.name)];
    });
    expect(seen).toEqual([THEIRS.userId, ['Other project']]);
    expect(await Promise.all(later)).toEqual(['This transaction is over.']);
  });

  it('refuses everything when who is asking cannot be set, and says why', async () => {
    await expect(open(db, { userId: 'nobody', orgId: DEMO.org }, reader)).rejects.toMatchObject({ cause: { code: '22P02' } });
    expect(await open(db, LAYLA, reader)).toBe(LAYLA.userId);
  });
});
