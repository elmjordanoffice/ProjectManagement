/**
 * What Deputy did for "Suggest a habit" (migrations 0103 and 0106; docs/foresight.md sections 9.3 and
 * 10; decision E105): a suggest_habit row, and the events on it, are read and written by the person who
 * asked alone, the project manager. By direct SQL as the app role, every other role of the project and
 * the organisation (the co-manager, the owner, an admin, a portfolio lead, the sponsor, the team, the
 * client's and the vendor's representatives and an observer) reads no row and no event of it, records
 * none on it, and records no suggest_habit row of their own or in the project manager's name; and the
 * two organisations see nothing of each other's. The queue admits the job, one at a time for a review.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let owner: pg.Client;

const P = DEMO.project;
const ORG = DEMO.org;
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  try {
    await q('savepoint a');
    await q(text, params);
    await q('release savepoint a');
    return null;
  } catch (e) {
    await q('rollback to savepoint a');
    return (e as { code?: string }).code ?? 'error';
  }
}

const insertAction = (q: Query, org: string, project: string, by: string) =>
  q(
    `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, input_key, kept, dropped, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, proposal)
     values (app.uuidv7(), $1, $2, 'suggest_habit', 'project', $2, $3, 'succeeded', repeat('a', 64), 1, 0, 0, 0, 0, 0, '{"outcome": "kept", "facts": ["F2"]}') returning id`,
    [org, project, by],
  );
const insertEvent = (q: Query, org: string, project: string, action: string, by: string, event = 'approved') =>
  q(`insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, $4, $5) returning id`, [org, project, action, event, by]);

/** Everyone in the demo organisation but the project manager, each with their role, and the observer. */
const OTHERS = [U.hana, U.faris, U.maha, U.noura, U.omar, U.yousef, U.salma, U.rami, OBSERVER];

let action: string;
let otherAction: string;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  app = await Conn.open('app');
  action = await app.commitAs(U.layla.id, ORG, async (q) => {
    const [{ id }] = (await insertAction(q, ORG, P, U.layla.id)) as [{ id: string }];
    await insertEvent(q, ORG, P, id, U.layla.id);
    return id;
  });
  otherAction = await app.commitAs(OTHER.pm.id, OTHER.org, async (q) => {
    const [{ id }] = (await insertAction(q, OTHER.org, OTHER.project, OTHER.pm.id)) as [{ id: string }];
    await insertEvent(q, OTHER.org, OTHER.project, id, OTHER.pm.id);
    return id;
  });
}, 120_000);

afterAll(async () => {
  await owner?.query('delete from assistant_action where id = any($1)', [[action, otherAction].filter(Boolean)]);
  await owner?.end();
  await app?.close();
});

describe('What Deputy did for suggest_habit', () => {
  it('the project manager who asked reads their row and its event', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await count(q, 'select count(*) as n from assistant_action where id = $1', [action])).toBe(1);
      expect(await count(q, 'select count(*) as n from assistant_action_event where action_id = $1', [action])).toBe(1);
    });
  });

  it('no other role reads the row or its events, writes an event on it, or records a suggest_habit row, for themselves or in the project manager’s name', async () => {
    for (const who of OTHERS) {
      await app.as(who.id, ORG, async (q) => {
        expect([who.name, await count(q, 'select count(*) as n from assistant_action where id = $1', [action])]).toEqual([who.name, 0]);
        expect([who.name, await count(q, "select count(*) as n from assistant_action where task = 'suggest_habit'")]).toEqual([who.name, 0]);
        expect([who.name, await count(q, 'select count(*) as n from assistant_action_event where action_id = $1', [action])]).toEqual([who.name, 0]);
        expect([who.name, await attempt(q, 'insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, $4, $5)', [ORG, P, action, 'superseded', who.id])]).toEqual([
          who.name,
          '42501',
        ]);
        // What Deputy did is only ever added to: no one changes a row.
        expect([who.name, await attempt(q, 'update assistant_action set status = $2 where id = $1', [action, 'failed'])]).toEqual([who.name, '42501']);
        for (const by of [who.id, U.layla.id]) {
          const tried = await attempt(
            q,
            `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, kept, dropped, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)
             values (app.uuidv7(), $1, $2, 'suggest_habit', 'project', $2, $3, 'failed', 0, 0, 0, 0, 0, 0)`,
            [ORG, P, by],
          );
          expect([who.name, by === who.id ? 'themselves' : 'the project manager', tried]).toEqual([who.name, by === who.id ? 'themselves' : 'the project manager', '42501']);
        }
      });
    }
    // Nothing changed for the project manager.
    await app.as(U.layla.id, ORG, async (q) => expect(await q('select status from assistant_action where id = $1', [action])).toEqual([{ status: 'succeeded' }]));
  });

  it('the two organisations see nothing of each other’s, even pointing the context at the other', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await count(q, 'select count(*) as n from assistant_action where id = $1', [otherAction])).toBe(0);
      expect(await count(q, 'select count(*) as n from assistant_action_event where action_id = $1', [otherAction])).toBe(0);
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await count(q, 'select count(*) as n from assistant_action where id = $1', [otherAction])).toBe(1);
      expect(await count(q, 'select count(*) as n from assistant_action where id = $1', [action])).toBe(0);
      expect(await count(q, 'select count(*) as n from assistant_action_event where action_id = $1', [action])).toBe(0);
    });
    await app.as(OTHER.pm.id, ORG, async (q) => {
      expect(await count(q, "select count(*) as n from assistant_action where task = 'suggest_habit'")).toBe(0);
      expect(await attempt(q, 'insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, $4, $5)', [ORG, P, action, 'superseded', OTHER.pm.id])).toBe('42501');
    });
  });

  it('whose action an event is on is read only through a function the app role may call and the public may not', async () => {
    const [{ app: forApp, pub }] = (
      await owner.query(
        "select has_function_privilege('almodeer_app', 'app.others_habit(uuid)', 'execute') as app, has_function_privilege('public', 'app.others_habit(uuid)', 'execute') as pub",
      )
    ).rows as [{ app: boolean; pub: boolean }];
    expect([forApp, pub]).toEqual([true, false]);
  });
});

describe('the queue for suggest_habit', () => {
  it('admits the job, as its asker, one at a time for a review, read by its asker alone', async () => {
    const review = '01a230ff-0000-7000-8000-0000000000a1';
    await app.as(U.layla.id, ORG, async (q) => {
      await q("insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, 'suggest_habit', $2, $3)", [ORG, review, U.layla.id]);
      expect(await attempt(q, "insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, 'suggest_habit', $2, $3)", [ORG, review, U.layla.id])).toBe('23505');
      for (const who of OTHERS) {
        await q("select set_config('app.user_id', $1, true)", [who.id]);
        expect([who.name, await count(q, "select count(*) as n from job where kind = 'suggest_habit'")]).toEqual([who.name, 0]);
      }
    });
    const [{ t }] = (await owner.query("select table_name as t from job_subject_table where kind = 'suggest_habit'")).rows as [{ t: string }];
    expect(t).toBe('private_review');
  });
});
