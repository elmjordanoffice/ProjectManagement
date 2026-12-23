/**
 * A question in words waiting for Deputy (migration 0028, docs/architecture.md section 3.9.1): only
 * the manager who asked reads it or removes it, and only a manager of the project asks one. Nobody
 * else reads another person's question: not the other manager, a team member, the sponsor, a client
 * or vendor representative, an observer, the organisation's owner, or another organisation.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let owner: pg.Client;
const QUESTION = '01a2309f-0000-7000-8000-0000000000e1';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await owner.query('insert into report_question (id, org_id, project_id, asked_by, request) values ($1, $2, $3, $4, $5)', [
    QUESTION, DEMO.org, DEMO.project, U.layla.id, 'Open risks by attention',
  ]);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const ask = (q: Query, by: string) =>
  q('insert into report_question (id, org_id, project_id, asked_by, request) values (app.uuidv7(), $1, $2, $3, $4) returning id', [DEMO.org, DEMO.project, by, 'Show delays by vendor this year']);

describe('report_question', () => {
  it('is read and removed only by the manager who asked', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await q('select request from report_question')).toEqual([{ request: 'Open risks by attention' }]);
      expect(await q('delete from report_question where id = $1 returning id', [QUESTION])).toEqual([{ id: QUESTION }]);
    });
    for (const who of [U.hana, U.yousef, U.omar, U.salma, U.rami, U.faris, U.maha, U.noura, { id: OBSERVER.id }]) {
      await app.as(who.id, DEMO.org, async (q) => {
        expect([who.id, await q('select id from report_question')]).toEqual([who.id, []]);
        expect([who.id, await q('delete from report_question returning id')]).toEqual([who.id, []]);
      });
    }
    // Another organisation's manager reads their own question and none of the demo's.
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q('select id from report_question')).toEqual([{ id: OTHER.reportQuestion }]));
  });

  it('is asked only by a manager of the project, as themselves', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await ask(q, U.hana.id)).toHaveLength(1));
    await app.as(U.hana.id, DEMO.org, async (q) => expect(ask(q, U.layla.id)).rejects.toThrow(/row-level security/));
    for (const who of [U.yousef, U.omar, U.salma, U.faris, { id: OBSERVER.id }]) {
      await app.as(who.id, DEMO.org, async (q) => expect(ask(q, who.id)).rejects.toThrow(/row-level security/));
    }
  });

  it('holds one question of at most 1,000 characters, which no one changes', async () => {
    const insert = (text: string) => (q: Query) => q('insert into report_question (id, org_id, project_id, asked_by, request) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, DEMO.project, U.layla.id, text]);
    await app.as(U.layla.id, DEMO.org, async (q) => expect(insert('  ')(q)).rejects.toThrow(/check/));
    await app.as(U.layla.id, DEMO.org, async (q) => expect(insert('x'.repeat(1001))(q)).rejects.toThrow(/check/));
    await app.as(U.layla.id, DEMO.org, async (q) => expect(q('update report_question set request = $1', ['Changed'])).rejects.toThrow(/permission denied/));
  });
});
