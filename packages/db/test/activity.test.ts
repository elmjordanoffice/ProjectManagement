/**
 * A task's activity and deleting tasks in one change (migration 0017): who reads and writes the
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
      const laylas = await comment(q, planId('sdd'), U.layla.id, 'Layla’s');
      await actAs(q, U.yousef.id);
      const f = await upload(q, planId('sdd'), U.yousef.id);
      await expect(q('update task_attachment set comment_id = $1 where id = $2', [laylas, f])).rejects.toThrow(/row-level security/);
      await expect(upload(q, planId('sdd'), U.yousef.id, laylas)).rejects.toThrow(/row-level security/);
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

  it('a deleted task is named for a day to those who read the plan, with its way back for the person who deleted it alone', async () => {
    const about = (q: Query, id = planId('ux')) => q('select project_id, name, deleted_by, trash_id from app.deleted_task($1)', [id]);
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect(await about(q)).toEqual([]);
      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [DEMO.project, JSON.stringify([{ id: planId('ux'), version: await versionOf(q, planId('ux')) }])])) as [{ trash: string }];
      const told = { project_id: DEMO.project, name: 'UX design and clickable prototype', deleted_by: U.hana.id };
      expect(await about(q)).toEqual([{ ...told, trash_id: trash }]);
      for (const reader of [U.layla.id, U.yousef.id, U.omar.id]) {
        await actAs(q, reader);
        expect([reader, await about(q)]).toEqual([reader, [{ ...told, trash_id: null }]]);
      }
      // Whoever does not read the plan is told what they would be told of a task that never was.
      for (const other of [U.salma.id, U.rami.id, U.faris.id]) {
        await actAs(q, other);
        expect([other, await about(q)]).toEqual([other, []]);
      }
      await q("select set_config('app.org_id', $1, true)", [OTHER.org]);
      await actAs(q, OTHER.pm.id);
      expect(await about(q)).toEqual([]);
      await q("select set_config('app.org_id', $1, true)", [DEMO.org]);
      await actAs(q, U.hana.id);
      await q('select * from app.restore_tasks($1)', [trash]);
      expect(await about(q)).toEqual([]);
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

  it('a milestone keeps its delivery and the rules that count from it through a deletion and its undo', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [{ id: delivery }] = (await q(
        "insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, '2027-03-01', app.user_id()) returning id",
        [DEMO.org, DEMO.project, planId('m2'), DEMO.partyClient],
      )) as [{ id: string }];
      const [{ id: rule }] = (await q(
        `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, anchor, anchor_task_id, offset_n, offset_unit, offset_direction, confirmed_by, confirmed_on)
         values (app.uuidv7(), $1, $2, 'once', 'Rule', 'client', 'manager', 'task_start', $3, 5, 'working_days', 'before', app.user_id(), '2027-03-01') returning id`,
        [DEMO.org, DEMO.project, planId('m2')],
      )) as [{ id: string }];
      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [DEMO.project, JSON.stringify([{ id: planId('m2'), version: await versionOf(q, planId('m2')) }])])) as [
        { trash: string },
      ];
      expect(await count(q, 'select count(*) as n from acceptance where id = $1', [delivery])).toBe(0);
      expect((await q('select anchor_task_id from due_rule where id = $1', [rule]))[0]).toEqual({ anchor_task_id: null });
      await q('select * from app.restore_tasks($1)', [trash]);
      expect(await count(q, 'select count(*) as n from acceptance where id = $1', [delivery])).toBe(1);
      expect((await q('select anchor_task_id from due_rule where id = $1', [rule]))[0]).toEqual({ anchor_task_id: planId('m2') });
    });
  });

  it('a milestone whose delivery released a payment request is not deleted', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      const version = Number((await q('select version from plan_task where id = $1', [OTHER.taskA]))[0]!.version);
      await expect(q('select app.delete_tasks($1, $2)', [OTHER.project, JSON.stringify([{ id: OTHER.taskA, version }])])).rejects.toThrow(/payment_requested/);
    });
  });

  it('every table that refers to a task, or to something saved with one, is saved and put back', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const saved = new Set([
        'plan_task', 'task_link', 'task_assignment', 'task_comment', 'task_comment_mention', 'task_attachment', 'progress_draft', 'commitment_checkin', 'acceptance',
        // Step 3b: the matrix's letters and the quality checks on a task go with it, as do the links to it and the changes proposed to those rows.
        'raci_assignment', 'quality_check', 'record_link', 'register_proposal',
        // Step 3f: a backlog item's history, the product owner's answers on it and the shares of it.
        'item_state', 'item_acceptance', 'backlog_share',
        // Phase 4a: a task's progress history.
        'task_progress_event',
      ]);
      // A rule stays when the task it counts from goes, so only which task it counted from is saved and put back. So do a budget line, a
      // decision and an issue: which task, check-in or delivery they pointed at is saved and put back. From step 3f so do a release, a
      // sprint, a feedback line and a retrospective note, for the milestone, phase or item they pointed at. A project has its go-live again
      // (migration 0221), and a closure pack the task that was made of what it was accepted with (migration 0225).
      const repointed = new Set(['due_rule', 'budget_line', 'decision', 'register_entry', 'release', 'sprint', 'review_feedback', 'retro_note', 'project', 'closure_pack']);
      // Phase 4b: a private review keeps its milestone's name in its frozen facts, so the milestone going takes nothing from it.
      const frozen = new Set(['private_review']);
      // A payment request keeps the delivery it was made for: the deletion is refused instead.
      const refusing = new Set(['outgoing']);
      const refs = await q(
        "select distinct conrelid::regclass::text as t, confrelid::regclass::text as ref from pg_constraint where contype = 'f' and confrelid::regclass::text = any($1) order by 1",
        [[...saved]],
      );
      const missing = refs.filter((r) => !saved.has(r.t as string) && !repointed.has(r.t as string) && !refusing.has(r.t as string) && !frozen.has(r.t as string)).map((r) => `${r.t} -> ${r.ref}`);
      expect(missing).toEqual([]);
      // From step 3f, app.delete_tasks and app.restore_tasks keep the agile records and call the step 3b functions for the rest.
      const [fns] = await q(
        `select (select string_agg(prosrc, ' ') from pg_proc where proname in ('delete_tasks', 'delete_plan_rows')) as del,
                (select string_agg(prosrc, ' ') from pg_proc where proname in ('restore_tasks', 'restore_plan_rows')) as res`,
      );
      for (const table of [...saved, ...repointed]) expect([table, (fns!.del as string).includes(`'${table}', (select`)]).toEqual([table, true]);
      for (const table of saved) expect([table, (fns!.res as string).includes(`insert into public.${table}`)]).toEqual([table, true]);
      for (const table of repointed) expect([table, (fns!.res as string).includes(`update public.${table}`)]).toEqual([table, true]);
      for (const table of refusing) expect([table, (fns!.del as string).includes(`from public.${table}`)]).toEqual([table, true]);
    });
  });
});
