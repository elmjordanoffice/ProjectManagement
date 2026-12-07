/**
 * A task's activity and deleting tasks in one change (migration 0016): who reads and writes the
 * people a comment names, who sees the files on comments, and what deleting tasks keeps so the
 * person who deleted them can put them back.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const count = async (q: Query, sql: string, params?: unknown[]) => Number((await q(sql, params))[0]!.n);
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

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

const comment = async (q: Query, task: string, author: string, body: string) =>
  (
    await q('insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, $5) returning id', [
      DEMO.org,
      DEMO.project,
      task,
      author,
      body,
    ])
  )[0]!.id as string;

const upload = async (q: Query, task: string, by: string, commentId: string | null = null) =>
  (
    await q(
      "insert into task_attachment (id, org_id, project_id, task_id, comment_id, file_key, sha256, file_name, file_size, uploaded_by) values (app.uuidv7(), $1, $2, $3, $4, 'k', repeat('b', 64), 'notes.pdf', 120, $5) returning id",
      [DEMO.org, DEMO.project, task, commentId, by],
    )
  )[0]!.id as string;

const versionOf = async (q: Query, task: string) => Number((await q('select version from plan_task where id = $1', [task]))[0]!.version);

describe('mentions', () => {
  it('the author names people on the project; whoever sees the plan sees it, the client and the vendor do not', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const c = await comment(q, planId('sdd'), U.omar.id, '@Yousef Karim can you share the draft?');
      await q('insert into task_comment_mention (org_id, project_id, comment_id, person_id) values ($1, $2, $3, $4)', [DEMO.org, DEMO.project, c, DEMO.people.yousef]);
      for (const user of [U.layla, U.hana, U.yousef]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from task_comment_mention where comment_id = $1', [c])]).toEqual([user.name, 1]);
      }
      // Someone else cannot add names to the comment, nor take them off.
      await actAs(q, U.yousef.id);
      await expect(
        q('insert into task_comment_mention (org_id, project_id, comment_id, person_id) values ($1, $2, $3, $4)', [DEMO.org, DEMO.project, c, DEMO.people.hana]),
      ).rejects.toThrow(/row-level security/);
      expect(await q('delete from task_comment_mention where comment_id = $1 returning person_id', [c])).toHaveLength(0);
      for (const user of [U.salma, U.rami]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from task_comment_mention')]).toEqual([user.name, 0]);
      }
    });
  });

  it('a comment names only people on the same project', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const c = await comment(q, planId('sdd'), U.layla.id, 'For the other project');
      await expect(
        q('insert into task_comment_mention (org_id, project_id, comment_id, person_id) values ($1, $2, $3, $4)', [DEMO.org, DEMO.project, c, OTHER.person]),
      ).rejects.toThrow(/foreign key/);
    });
  });
});

describe('files on comments', () => {
  it('a file waits, seen by its uploader alone, until their own comment carries it; then whoever sees the plan sees it', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await upload(q, planId('sdd'), U.yousef.id);
      await actAs(q, U.layla.id);
      expect(await count(q, 'select count(*) as n from task_attachment where id = $1', [f])).toBe(0);
      const mine = await comment(q, planId('sdd'), U.layla.id, 'Mine');
      expect(await q('update task_attachment set comment_id = $1 where id = $2 returning id', [mine, f])).toHaveLength(0);
      expect(await q('delete from task_attachment where id = $1 returning id', [f])).toHaveLength(0);

      await actAs(q, U.yousef.id);
      const c = await comment(q, planId('sdd'), U.yousef.id, 'The draft so far');
      expect(await q('update task_attachment set comment_id = $1 where id = $2 returning id', [c, f])).toHaveLength(1);
      for (const user of [U.layla, U.hana, U.omar]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from task_attachment where id = $1', [f])]).toEqual([user.name, 1]);
      }
      // Once sent, a file goes with its comment, not on its own.
      await actAs(q, U.yousef.id);
      expect(await q('delete from task_attachment where id = $1 returning id', [f])).toHaveLength(0);
      expect(await q('delete from task_comment where id = $1 returning id', [c])).toHaveLength(1);
      expect(await count(q, 'select count(*) as n from task_attachment where id = $1', [f])).toBe(0);
    });
  });

  it("nobody puts a file on someone else's comment, sends one already attached, or uploads as someone else", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const hers = await comment(q, planId('sdd'), U.layla.id, 'Hers');
      await actAs(q, U.yousef.id);
      const f = await upload(q, planId('sdd'), U.yousef.id);
      await expect(q('update task_attachment set comment_id = $1 where id = $2', [hers, f])).rejects.toThrow(/row-level security/);
      await expect(upload(q, planId('sdd'), U.yousef.id, hers)).rejects.toThrow(/row-level security/);
      await expect(upload(q, planId('sdd'), U.layla.id)).rejects.toThrow(/row-level security/);
      // A file stays on the task it was uploaded to.
      const own = await comment(q, planId('ux'), U.yousef.id, 'On another task');
      await expect(q('update task_attachment set comment_id = $1 where id = $2', [own, f])).rejects.toThrow(/foreign key/);
    });
  });

  it('the client and the vendor neither see files on comments nor upload any', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const c = await comment(q, planId('sdd'), U.yousef.id, 'Internal notes');
      const f = await upload(q, planId('sdd'), U.yousef.id);
      await q('update task_attachment set comment_id = $1 where id = $2', [c, f]);
      for (const user of [U.salma, U.rami]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from task_attachment')]).toEqual([user.name, 0]);
        await expect(upload(q, planId('review'), user.id)).rejects.toThrow(/row-level security/);
      }
    });
  });
});

describe('deleting tasks in one change', () => {
  const tally = async (q: Query) => ({
    tasks: await count(q, 'select count(*) as n from plan_task'),
    links: await count(q, 'select count(*) as n from task_link'),
    assignments: await count(q, 'select count(*) as n from task_assignment'),
    comments: await count(q, 'select count(*) as n from task_comment'),
    mentions: await count(q, 'select count(*) as n from task_comment_mention'),
    files: await count(q, 'select count(*) as n from task_attachment'),
    checkins: await count(q, 'select count(*) as n from commitment_checkin'),
  });

  it('the manager deletes a phase with everything under it, and putting it back restores the same rows', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const c = await comment(q, planId('sdd'), U.layla.id, '@Yousef Karim thanks');
      await q('insert into task_comment_mention (org_id, project_id, comment_id, person_id) values ($1, $2, $3, $4)', [DEMO.org, DEMO.project, c, DEMO.people.yousef]);
      await upload(q, planId('sdd'), U.layla.id, null).then((f) => q('update task_attachment set comment_id = $1 where id = $2', [c, f]));
      const before = await tally(q);
      const sddVersion = await versionOf(q, planId('sdd'));

      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [DEMO.project, JSON.stringify([{ id: planId('design'), version: await versionOf(q, planId('design')) }])])) as [
        { trash: string },
      ];
      const after = await tally(q);
      expect(after.tasks).toBe(before.tasks - 6);
      expect(after.comments).toBeLessThan(before.comments);
      expect(after.mentions).toBe(before.mentions - 1);
      expect(after.files).toBe(before.files - 1);
      expect(after.checkins).toBeLessThan(before.checkins);
      expect(await count(q, 'select count(*) as n from plan_task where id = $1', [planId('sdd')])).toBe(0);

      const back = await q('select * from app.restore_tasks($1)', [trash]);
      expect(back.map((r) => r.task_id)).toEqual([planId('design')]);
      expect(await tally(q)).toEqual(before);
      expect(await versionOf(q, planId('sdd'))).toBe(sddVersion);
      expect(await count(q, 'select count(*) as n from task_comment_mention where comment_id = $1', [c])).toBe(1);
      // The trash is spent: restoring twice finds nothing.
      await expect(q('select * from app.restore_tasks($1)', [trash])).rejects.toThrow(/nothing to restore/);
    });
  });

  it('nothing is deleted when any task has changed since it was seen', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const stale = [
        { id: planId('ux'), version: await versionOf(q, planId('ux')) },
        { id: planId('review'), version: (await versionOf(q, planId('review'))) - 1 },
      ];
      await expect(q('select app.delete_tasks($1, $2)', [DEMO.project, JSON.stringify(stale)])).rejects.toThrow(/version_conflict/);
      expect(await count(q, 'select count(*) as n from plan_task where id = $1', [planId('ux')])).toBe(1);
      await expect(q('select app.delete_tasks($1, $2)', [DEMO.project, JSON.stringify([{ id: OTHER.taskA, version: 1 }])])).rejects.toThrow(/task not found/);
    });
  });

  it('only the manager and co-manager delete, and only the person who deleted puts back', async () => {
    for (const user of [U.yousef, U.omar, U.salma]) {
      await app.as(user.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expect(q('select app.delete_tasks($1, $2)', [DEMO.project, JSON.stringify([{ id: planId('ux'), version: 1 }])])).rejects.toThrow(
          /only the project manager/,
        );
      });
    }
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [DEMO.project, JSON.stringify([{ id: planId('ux'), version: await versionOf(q, planId('ux')) }])])) as [
        { trash: string },
      ];
      await actAs(q, U.layla.id);
      await expect(q('select * from app.restore_tasks($1)', [trash])).rejects.toThrow(/nothing to restore/);
      await actAs(q, U.hana.id);
      expect(await q('select * from app.restore_tasks($1)', [trash])).toHaveLength(1);
    });
  });

  it('a task does not come back under a summary deleted since', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [DEMO.project, JSON.stringify([{ id: planId('sdd'), version: await versionOf(q, planId('sdd')) }])])) as [
        { trash: string },
      ];
      await q('select app.delete_tasks($1, $2)', [DEMO.project, JSON.stringify([{ id: planId('design'), version: await versionOf(q, planId('design')) }])]);
      await expect(q('select * from app.restore_tasks($1)', [trash])).rejects.toThrow(/version_conflict/);
    });
  });

  it('no one reads or writes the trash directly', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q('select count(*) from plan_trash')).rejects.toThrow(/permission denied/);
      await expect(
        q("insert into plan_trash (id, org_id, project_id, deleted_by, task_ids, saved) values (app.uuidv7(), $1, $2, $3, array[$4]::uuid[], '{}')", [
          DEMO.org,
          DEMO.project,
          U.layla.id,
          planId('ux'),
        ]),
      ).rejects.toThrow(/permission denied/);
    });
  });

  it('every table that refers to a task, or to something saved with one, is saved and put back', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const saved = new Set(['plan_task', 'task_link', 'task_assignment', 'task_comment', 'task_comment_mention', 'task_attachment', 'progress_draft', 'commitment_checkin']);
      const refs = await q(
        "select distinct conrelid::regclass::text as t, confrelid::regclass::text as ref from pg_constraint where contype = 'f' and confrelid::regclass::text = any($1) order by 1",
        [[...saved]],
      );
      const missing = refs.filter((r) => !saved.has(r.t as string)).map((r) => `${r.t} -> ${r.ref}`);
      expect(missing).toEqual([]);
      const [fns] = await q(
        "select (select prosrc from pg_proc where proname = 'delete_tasks') as del, (select prosrc from pg_proc where proname = 'restore_tasks') as res",
      );
      for (const table of saved) {
        expect([table, (fns!.del as string).includes(`'${table}', (select`)]).toEqual([table, true]);
        expect([table, (fns!.res as string).includes(`insert into public.${table}`)]).toEqual([table, true]);
      }
    });
  });
});
