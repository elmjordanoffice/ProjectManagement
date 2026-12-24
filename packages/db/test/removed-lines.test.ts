/**
 * Removing a comment, a retrospective's note or a line of a review's feedback, and putting it back (migration 0185,
 * docs/architecture.md section 4.2): what was removed is gone for everybody at once, its remover alone can put it back for a day,
 * as it was, and it goes after that with the files nothing else holds.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { WG, insertAgileFixture } from './agile-fixture';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { addObserver } from './registers-fixture';

let app: Conn;
let owner: pg.Client;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertAgileFixture(owner);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const SDD = planId('sdd');
const KEY = `${DEMO.org}/${'c'.repeat(64)}`;
const WORDS = 'A zebra crossed the server room, says @Yousef Karim';
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const remove = (q: Query, kind: string, id: string) => q('select app.remove_line($1, $2)', [kind, id]);
const putBack = (q: Query, id: string) => q('select app.put_line_back($1)', [id]);

const archive = (q: Query) => q("update project set archived_at = now(), archived_on = '2027-03-10', archived_by = $2 where id = $1", [DEMO.project, U.layla.id]);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const rows = await q(text, params);
      await q('release savepoint attempt');
      return rows;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };

/** As the database's owner, for a caller of the app, in one transaction that is rolled back: what no reader may see can be looked at. */
async function asOwner<T>(userId: string, run: (q: Query) => Promise<T>): Promise<T> {
  await owner.query('begin');
  try {
    const q = guarded(async (text, params) => (await owner.query(text, params as unknown[])).rows as Record<string, unknown>[]);
    await q("select set_config('app.org_id', $1, true)", [DEMO.org]);
    await actAs(q, userId);
    return await run(q);
  } finally {
    await owner.query('rollback');
  }
}

/** A comment of Omar's of some days ago that names Yousef and has a file, and another after it. */
async function commented(q: Query): Promise<string> {
  await actAs(q, U.omar.id);
  const ids: string[] = [];
  for (const [body, days] of [[WORDS, 3], ['After it', 2]] as const) {
    ids.push(
      (
        await q("insert into task_comment (id, org_id, project_id, task_id, author_id, body, created_at) values (app.uuidv7(), $1, $2, $3, $4, $5, now() - make_interval(days => $6)) returning id", [
          DEMO.org,
          DEMO.project,
          SDD,
          U.omar.id,
          body,
          days,
        ])
      )[0]!.id as string,
    );
  }
  const [id] = ids as [string];
  await q('insert into task_comment_mention (org_id, project_id, comment_id, person_id) values ($1, $2, $3, $4)', [DEMO.org, DEMO.project, id, DEMO.people.yousef]);
  const file = (
    await q(
      "insert into task_attachment (id, org_id, project_id, task_id, file_key, sha256, file_name, file_size, uploaded_by) values (app.uuidv7(), $1, $2, $3, $4, repeat('c', 64), 'zebra.pdf', 120, $5) returning id",
      [DEMO.org, DEMO.project, SDD, KEY, U.omar.id],
    )
  )[0]!.id;
  await q('update task_attachment set comment_id = $1 where id = $2', [id, file]);
  return id;
}

/** Everything of the task's comments a reader can see, in its order. */
const ofTask = async (q: Query) => ({
  comments: await q('select to_jsonb(c) as c from task_comment c where c.task_id = $1 order by c.created_at, c.id', [SDD]),
  mentions: await q('select to_jsonb(m) as m from task_comment_mention m join task_comment c on c.id = m.comment_id where c.task_id = $1 order by m.person_id', [SDD]),
  files: await q('select to_jsonb(f) as f from task_attachment f where f.task_id = $1 order by f.id', [SDD]),
  history: (await q('select action, actor_id, at from app.task_history($1)', [SDD])).filter((h) => h.action !== 'task_comment.insert'),
});

describe('a comment', () => {
  it('is gone for everybody at once, and comes back as it was: its files, the people it names, its day, author and place', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await commented(q);
      const before = await ofTask(q);
      const jobs = await q('select id from job order by id');
      expect(JSON.stringify(before)).toContain('zebra');
      expect(await q("select 1 from app.search_memory($1, 'zebra')", [DEMO.project])).toHaveLength(1);
      await remove(q, 'comment', id);
      for (const who of [U.omar, U.layla, U.yousef]) {
        await actAs(q, who.id);
        expect([who.name, JSON.stringify(await ofTask(q)).includes('zebra')]).toEqual([who.name, false]);
        expect([who.name, await q("select 1 from app.search_memory($1, 'zebra')", [DEMO.project])]).toEqual([who.name, []]);
      }
      await actAs(q, U.omar.id);
      expect((await q('select action from app.task_history($1)', [SDD])).some((h) => h.action === 'task_comment.delete')).toBe(true);
      await putBack(q, id);
      expect(await ofTask(q)).toEqual(before);
      // Nobody is told of it, and nothing reads it, a second time.
      expect(await q('select id from job order by id')).toEqual(jobs);
      await expect(putBack(q, id)).rejects.toThrow(/nothing to put back/);
      // Removed again, it can be put back again.
      await remove(q, 'comment', id);
      await putBack(q, id);
      expect(await ofTask(q)).toEqual(before);
    });
  });

  it('is removed by its author alone, and put back by its remover alone, in their own organisation', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await commented(q);
      for (const who of [U.layla, U.yousef, U.salma]) {
        await actAs(q, who.id);
        await expect(remove(q, 'comment', id)).rejects.toThrow(/comment not found/);
      }
      await actAs(q, U.omar.id);
      await remove(q, 'comment', id);
      for (const who of [U.layla, U.yousef, U.salma]) {
        await actAs(q, who.id);
        await expect(putBack(q, id)).rejects.toThrow(/nothing to put back/);
      }
      await actAs(q, U.omar.id);
      await q("select set_config('app.org_id', $1, true)", [OTHER.org]);
      await expect(putBack(q, id)).rejects.toThrow(/nothing to put back/);
      await q("select set_config('app.org_id', $1, true)", [DEMO.org]);
      await putBack(q, id);
    });
  });

  it('does not come back where its task is gone, the project is archived or the person has no access any more; it does without a name that left', async () => {
    const refused = async (meanwhile: (q: Query) => Promise<unknown>, why: RegExp) =>
      asOwner(U.omar.id, async (q) => {
        const id = await commented(q);
        await remove(q, 'comment', id);
        await meanwhile(q);
        await expect(putBack(q, id)).rejects.toThrow(why);
        expect(await q('select 1 from task_comment where id = $1', [id])).toEqual([]);
      });
    await refused((q) => q('delete from plan_task where id = $1', [SDD]), /nothing to put back/);
    await refused((q) => q('update project_member set access_ended_at = now() where project_id = $1 and user_id = $2', [DEMO.project, U.omar.id]), /nothing to put back/);
    await refused(archive, /archived/i);
    await asOwner(U.omar.id, async (q) => {
      const id = await commented(q);
      await remove(q, 'comment', id);
      await q('delete from task_assignment where person_id = $1', [DEMO.people.yousef]);
      await q("update removed_line set saved = jsonb_set(saved, '{mentions,0,person_id}', to_jsonb(app.uuidv7())) where id = $1", [id]);
      await putBack(q, id);
      expect(await q('select 1 from task_comment_mention where comment_id = $1', [id])).toEqual([]);
      expect(await q('select 1 from task_attachment where comment_id = $1', [id])).toHaveLength(1);
    });
  });
});

describe('a retrospective’s note', () => {
  const list = (q: Query) => q('select id, list, body, created_at, version from retro_note where retrospective_id = $1 order by created_at, id', [WG.retrospective]);
  const mine = async (q: Query) => (await q('select app.my_retro_notes($1) as id', [WG.retrospective])).map((r) => r.id);

  it('comes back to its place with no name for anybody, and neither its removal nor its return says whose it is', async () => {
    await asOwner(U.lina.id, async (q) => {
      const { heldBack } = WG.notes;
      // Written over once, it comes back as it was then: a page that has it from before can't write over it.
      await q('update retro_note set body = $2 where id = $1', [heldBack, 'The branch hours came late.']);
      const before = await list(q);
      expect(before.find((n) => n.id === heldBack)).toMatchObject({ version: 2 });
      const said = await q('select id from audit_event order by id');
      await actAs(q, U.yousef.id);
      await expect(remove(q, 'note', heldBack)).rejects.toThrow(/note not found/);
      await actAs(q, U.lina.id);
      await remove(q, 'note', heldBack);
      expect((await list(q)).map((n) => n.id)).not.toContain(heldBack);
      await actAs(q, U.layla.id);
      await expect(putBack(q, heldBack)).rejects.toThrow(/nothing to put back/);
      await actAs(q, U.lina.id);
      await putBack(q, heldBack);
      expect(await list(q)).toEqual(before);
      expect(await mine(q)).toEqual([heldBack]);
      expect(await q('select id from audit_event order by id')).toEqual(said);
      await actAs(q, U.layla.id);
      expect(await mine(q)).toEqual([]);
    });
  });

  it('does not come back once its retrospective is gone or may no longer change', async () => {
    for (const [meanwhile, why] of [
      ['delete from retrospective where id = $1', /nothing to put back/],
      ['delete from agile_setup where project_id = (select project_id from retrospective where id = $1)', /recordsReadOnly/],
    ] as const)
      await asOwner(U.lina.id, async (q) => {
        await remove(q, 'note', WG.notes.heldBack);
        await q(meanwhile, [WG.retrospective]);
        await expect(putBack(q, WG.notes.heldBack)).rejects.toThrow(why);
      });
  });
});

describe('a line of a review’s feedback', () => {
  const add = async (q: Query, line: string, from: string | null) =>
    (await q('insert into review_feedback (id, org_id, project_id, review_id, line, from_person_id, created_by) values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id()) returning id', [DEMO.org, WG.project, WG.review, line, from]))[0]!.id as string;
  const list = (q: Query) => q('select to_jsonb(f) as f from review_feedback f where review_id = $1 order by created_at, id', [WG.review]);

  it('is removed by whoever runs the sprints while it became nothing, and comes back as it was', async () => {
    await asOwner(U.layla.id, async (q) => {
      const id = await add(q, 'The code should be larger', WG.people.reem);
      const before = await list(q);
      await actAs(q, U.lina.id);
      await expect(remove(q, 'feedback', id)).rejects.toThrow(/feedback not found/);
      await actAs(q, U.layla.id);
      await remove(q, 'feedback', id);
      expect((await list(q)).length).toBe(before.length - 1);
      await putBack(q, id);
      expect(await list(q)).toEqual(before);
      await q("update review_feedback set became = 'item' where id = $1", [id]);
      await expect(remove(q, 'feedback', id)).rejects.toThrow(/feedback not found/);
    });
  });

  it('does not come back once its review is gone, and comes back from no one named where the person left', async () => {
    await asOwner(U.layla.id, async (q) => {
      const id = await add(q, 'The code should be larger', WG.people.reem);
      await remove(q, 'feedback', id);
      await q("update removed_line set saved = jsonb_set(saved, '{line,from_person_id}', to_jsonb(app.uuidv7())) where id = $1", [id]);
      await putBack(q, id);
      expect((await q('select line, from_person_id from review_feedback where id = $1', [id]))[0]).toEqual({ line: 'The code should be larger', from_person_id: null });
      await remove(q, 'feedback', id);
      await q('delete from sprint_review where id = $1', [WG.review]);
      await expect(putBack(q, id)).rejects.toThrow(/nothing to put back/);
    });
  });
});

describe('what is kept of it', () => {
  const kept = (q: Query, id: string) => q('select id from removed_line where id = $1', [id]);
  const swept = async (q: Query) => {
    await q("select set_config('app.user_id', '', true)");
    return (await q("select file_key from app.sweep_conversation(now() + interval '1 minute')")).map((r) => r.file_key);
  };
  const aged = (q: Query, id: string) => q("update removed_line set removed_at = now() - interval '25 hours' where id = $1", [id]);

  it('is read and written by nobody, its remover included, and no function but the one that puts it back reads it', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await commented(q);
      await remove(q, 'comment', id);
      for (const text of ['select 1 from removed_line', 'delete from removed_line', "update removed_line set removed_at = now()", "insert into removed_line (id) values (app.uuidv7())"]) await expect(q(text)).rejects.toThrow(/permission denied/);
    });
    const { rows } = await owner.query<{ name: string }>("select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and p.prosrc like '%removed\\_line%' order by 1");
    expect(rows.map((r) => r.name)).toEqual(['put_line_back', 'remove_line', 'sweep_conversation']);
    const views = await owner.query("select 1 from pg_views where definition like '%removed\\_line%'");
    expect(views.rows).toEqual([]);
  });

  it('goes after a day, whatever became of the project, with the file nothing else holds; until then the file stays', async () => {
    await asOwner(U.omar.id, async (q) => {
      const id = await commented(q);
      await remove(q, 'comment', id);
      expect(await q('select k from app.file_keys_in_use($1) k', [[KEY]])).not.toEqual([]);
      expect(await swept(q)).not.toContain(KEY);
      expect(await kept(q, id)).toHaveLength(1);
      await aged(q, id);
      await actAs(q, U.omar.id);
      await expect(putBack(q, id)).rejects.toThrow(/nothing to put back/);
      await archive(q);
      expect(await swept(q)).toContain(KEY);
      expect(await kept(q, id)).toEqual([]);
    });
  });

  it('leaves in storage a file that another comment has, and that of a comment that was put back', async () => {
    await asOwner(U.omar.id, async (q) => {
      const id = await commented(q);
      await commented(q);
      await remove(q, 'comment', id);
      await aged(q, id);
      expect(await swept(q)).not.toContain(KEY);
      expect(await kept(q, id)).toEqual([]);
    });
    await asOwner(U.omar.id, async (q) => {
      const id = await commented(q);
      await remove(q, 'comment', id);
      await putBack(q, id);
      expect(await swept(q)).not.toContain(KEY);
    });
  });

  it('goes with its remover and with its project, and its file after it', async () => {
    for (const [gone, which] of [['delete from membership where org_id = $1 and user_id = $2', U.omar.id], ['delete from project where org_id = $1 and id = $2', DEMO.project]] as const)
      await asOwner(U.omar.id, async (q) => {
        const id = await commented(q);
        await remove(q, 'comment', id);
        await q(gone, [DEMO.org, which]);
        expect(await kept(q, id)).toEqual([]);
        expect(await q('select 1 from conversation_file_removed where file_key = $1', [KEY])).toHaveLength(1);
      });
  });
});
