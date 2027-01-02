/**
 * The plan's access rules (migration 0004): who sees the plan, who changes it, who updates a
 * task's progress, who comments, and what the audit trail and live updates carry.
 */
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { roleUrl } from "../scripts/env";
import { TASKS, planId } from "../seed/plan";
import {
  Conn,
  DEMO,
  OTHER,
  TEST_DB,
  U,
  prepareTestDatabase,
  type Query,
} from "./harness";

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open("app");
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const count = async (q: Query, sql: string, params?: unknown[]) =>
  Number((await q(sql, params))[0]!.n);
const PLAN_TABLES = [
  "plan_task",
  "task_link",
  "task_assignment",
  "plan_baseline",
] as const;
const actAs = (q: Query, userId: string) =>
  q("select set_config('app.user_id', $1, true)", [userId]);

async function expectDenied(
  promise: Promise<unknown>,
  pattern: RegExp = /permission denied|row-level security|only the people/,
): Promise<void> {
  await expect(promise).rejects.toThrow(pattern);
}

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q("savepoint attempt");
    try {
      const rows = await q(text, params);
      await q("release savepoint attempt");
      return rows;
    } catch (e) {
      await q("rollback to savepoint attempt");
      throw e;
    }
  };

const progress = (
  q: Query,
  task: string,
  version: number,
  status: string | null,
  percent: number | null,
) =>
  q(
    "select app.update_task_progress($1, $2, $3::task_status, $4::smallint) as version",
    [task, version, status, percent],
  );

const versionOf = async (q: Query, task: string) =>
  Number(
    (await q("select version from plan_task where id = $1", [task]))[0]!
      .version,
  );

describe("the demo plan", () => {
  // The server lists a task's owners by when they were assigned, then by id. The demo is seeded in
  // one transaction, so the times must still differ, or the order falls to the random part of the
  // ids and the plan, the tasks and the visual regression pictures change with every seeding.
  it("lists each task's owners in the order the seed gives them, by assignment time alone", async () => {
    const shared = TASKS.filter((t) => (t.who?.length ?? 0) > 1);
    expect(shared.length).toBeGreaterThan(1);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      for (const t of shared) {
        const rows = await q(
          "select person_id, created_at from task_assignment where task_id = $1 order by created_at, id",
          [planId(t.key)],
        );
        expect([t.key, rows.map((r) => r.person_id)]).toEqual([
          t.key,
          t.who!.map((w) => DEMO.people[w]),
        ]);
        expect([
          t.key,
          new Set(rows.map((r) => (r.created_at as Date).getTime())).size,
        ]).toEqual([t.key, rows.length]);
      }
    });
  });
});

describe("who sees the plan", () => {
  it("the manager, co-manager, team and sponsor see all of it", async () => {
    for (const user of [U.layla, U.hana, U.yousef, U.omar]) {
      await app.as(user.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        expect([
          user.name,
          await count(q, "select count(*) as n from plan_task"),
        ]).toEqual([user.name, 34]);
        for (const table of PLAN_TABLES)
          expect([
            user.name,
            table,
            await count(q, `select count(*) as n from ${table}`),
          ]).not.toEqual([user.name, table, 0]);
      });
    }
  });

  it("the organisation owner, admin and portfolio lead without a project role, the client and the vendor see none of it", async () => {
    for (const user of [U.faris, U.maha, U.noura, U.salma, U.rami]) {
      await app.as(user.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        for (const table of [...PLAN_TABLES, "task_comment"])
          expect([
            user.name,
            table,
            await count(q, `select count(*) as n from ${table}`),
          ]).toEqual([user.name, table, 0]);
        expect(
          (await q("select app.sees_plan($1) as ok", [DEMO.project]))[0]!.ok,
        ).toBe(false);
        expect(
          await q("select * from app.task_history($1)", [planId("sdd")]),
        ).toHaveLength(0);
      });
    }
  });
});

describe("who changes the plan", () => {
  it("the manager adds, changes, links, assigns and deletes", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [task] = await q(
        "insert into plan_task (id, org_id, project_id, position, name, created_by) values (app.uuidv7(), $1, $2, 99999, 'Extra review', $3) returning id",
        [DEMO.org, DEMO.project, U.layla.id],
      );
      const id = task!.id as string;
      expect(
        await q(
          "update plan_task set name = 'Extra design review', version = version + 1 where id = $1 returning version",
          [id],
        ),
      ).toHaveLength(1);
      await q(
        "insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)",
        [DEMO.org, DEMO.project, planId("m2"), id],
      );
      await q(
        "insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)",
        [DEMO.org, DEMO.project, id, DEMO.people.hana],
      );
      await q(
        "insert into plan_baseline (id, org_id, project_id, saved_by, tasks) values (app.uuidv7(), $1, $2, $3, '{}')",
        [DEMO.org, DEMO.project, U.layla.id],
      );
      await q("update project set working_weekdays = $1 where id = $2", [
        "{1,2,3,4,5}",
        DEMO.project,
      ]);
      expect(
        await q("delete from plan_task where id = $1 returning id", [id]),
      ).toHaveLength(1);
    });
  });

  it("the team and the sponsor cannot change the plan, its links, assignments, baseline or calendar", async () => {
    for (const user of [U.yousef, U.omar]) {
      await app.as(user.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expectDenied(
          q(
            "insert into plan_task (id, org_id, project_id, position, name, created_by) values (app.uuidv7(), $1, $2, 99999, 'Mine', $3)",
            [DEMO.org, DEMO.project, user.id],
          ),
        );
        expect(
          await q(
            "update plan_task set name = 'Renamed' where id = $1 returning id",
            [planId("sdd")],
          ),
        ).toHaveLength(0);
        expect(
          await q(
            "update plan_task set percent_complete = 50, status = $2 where id = $1 returning id",
            [planId("sdd"), "in_progress"],
          ),
        ).toHaveLength(0);
        expect(
          await q("delete from plan_task where id = $1 returning id", [
            planId("sdd"),
          ]),
        ).toHaveLength(0);
        await expectDenied(
          q(
            "insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)",
            [DEMO.org, DEMO.project, planId("handbook"), planId("handover")],
          ),
        );
        expect(
          await q(
            "delete from task_link where successor_id = $1 returning id",
            [planId("sdd")],
          ),
        ).toHaveLength(0);
        await expectDenied(
          q(
            "insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)",
            [DEMO.org, DEMO.project, planId("booking"), DEMO.people.yousef],
          ),
        );
        await expectDenied(
          q(
            "insert into plan_baseline (id, org_id, project_id, saved_by, tasks) values (app.uuidv7(), $1, $2, $3, '{}')",
            [DEMO.org, DEMO.project, user.id],
          ),
        );
        expect(
          await q(
            "update project set working_weekdays = '{1,2,3,4,5}' where id = $1 returning id",
            [DEMO.project],
          ),
        ).toHaveLength(0);
      });
    }
  });

  it("nobody writes who created a task or moves it to another project", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expectDenied(
        q("update plan_task set created_by = $1 where id = $2", [
          U.hana.id,
          planId("sdd"),
        ]),
      );
      await expectDenied(
        q("update plan_task set project_id = $1 where id = $2", [
          OTHER.project,
          planId("sdd"),
        ]),
      );
    });
  });

  it("a task cannot be assigned to a person on another project, nor linked to a task of another project", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q(
          "insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)",
          [DEMO.org, DEMO.project, planId("sdd"), OTHER.person],
        ),
      ).rejects.toThrow(/foreign key/);
    });
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q(
          "insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)",
          [DEMO.org, DEMO.project, planId("sdd"), OTHER.taskA],
        ),
      ).rejects.toThrow(/foreign key/);
    });
  });
});

describe("who updates progress", () => {
  it("a person on the task updates it, and status and percent stay in step", async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const task = planId("sdd");
      const v1 = await versionOf(q, task);
      const [a] = await progress(q, task, v1, "in_progress", 30);
      expect(a!.version).toBe(v1 + 1);
      let row = (
        await q(
          "select status, percent_complete from plan_task where id = $1",
          [task],
        )
      )[0]!;
      expect(row).toEqual({ status: "in_progress", percent_complete: 30 });
      await progress(q, task, v1 + 1, "done", null);
      row = (
        await q(
          "select status, percent_complete from plan_task where id = $1",
          [task],
        )
      )[0]!;
      expect(row).toEqual({ status: "done", percent_complete: 100 });
      await progress(q, task, v1 + 2, null, 0);
      row = (
        await q(
          "select status, percent_complete from plan_task where id = $1",
          [task],
        )
      )[0]!;
      expect(row).toEqual({ status: "not_started", percent_complete: 0 });
    });
  });

  it("a team member not on the task, and the sponsor, cannot", async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expectDenied(
        progress(
          q,
          planId("booking"),
          await versionOf(q, planId("booking")),
          "in_progress",
          10,
        ),
      );
    });
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expectDenied(
        progress(
          q,
          planId("sdd"),
          await versionOf(q, planId("sdd")),
          "in_progress",
          10,
        ),
      );
    });
    await app.as(U.salma.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        progress(q, planId("sdd"), 1, "in_progress", 10),
      ).rejects.toThrow(/not found/);
    });
  });

  it("the manager updates any task; a stale version and a summary task are refused", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const task = planId("booking");
      const v = await versionOf(q, task);
      await progress(q, task, v, "in_progress", 20);
      await expect(progress(q, task, v, "in_progress", 25)).rejects.toThrow(
        /version_conflict/,
      );
      await expect(
        progress(
          q,
          planId("build"),
          await versionOf(q, planId("build")),
          "in_progress",
          10,
        ),
      ).rejects.toThrow(/summary/);
    });
  });

  it("two updates made against the same version at the same moment: the second is refused, not saved over the first", async () => {
    const other = await Conn.open("app");
    const task = planId("booking");
    try {
      const v = await app.as(U.layla.id, DEMO.org, (q) => versionOf(q, task));
      let second: Promise<unknown> | undefined;
      await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        await progress(q, task, v, "in_progress", 40);
        // The co-manager's update starts before the first commits, from the version both read.
        second = other.as(U.hana.id, DEMO.org, (q2) =>
          progress(q2, task, v, "in_progress", 50),
        );
        second.catch(() => undefined);
        // Give it time to reach the task while the first update still holds it.
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      await expect(second).rejects.toThrow(/version_conflict/);
    } finally {
      await other.close();
      // Put the task back as the seed has it, for the tests after this one.
      await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        await progress(q, task, await versionOf(q, task), null, 0);
      });
    }
  });

  it("another organisation cannot reach the demo tasks at all", async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (raw) => {
      const q = guarded(raw);
      await expect(progress(q, planId("sdd"), 1, "done", null)).rejects.toThrow(
        /not found/,
      );
    });
    await app.as(OTHER.pm.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(progress(q, planId("sdd"), 1, "done", null)).rejects.toThrow(
        /not found/,
      );
    });
  });
});

describe("comments", () => {
  it("anyone who sees the plan comments; only the author edits or deletes", async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [c] = await q(
        "insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'Looks good') returning id",
        [DEMO.org, DEMO.project, planId("m2"), U.omar.id],
      );
      await actAs(q, U.yousef.id);
      expect(
        await q(
          "update task_comment set body = 'Changed' where id = $1 returning id",
          [c!.id],
        ),
      ).toHaveLength(0);
      expect(
        await q("delete from task_comment where id = $1 returning id", [c!.id]),
      ).toHaveLength(0);
      await actAs(q, U.layla.id);
      expect(
        await q("delete from task_comment where id = $1 returning id", [c!.id]),
      ).toHaveLength(0);
      await actAs(q, U.omar.id);
      expect(
        await q(
          "update task_comment set body = 'Looks good to me', edited_at = now() where id = $1 returning id",
          [c!.id],
        ),
      ).toHaveLength(1);
      expect(
        await q("delete from task_comment where id = $1 returning id", [c!.id]),
      ).toHaveLength(1);
    });
  });

  it("nobody comments as someone else, and the client cannot comment", async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expectDenied(
        q(
          "insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'As Layla')",
          [DEMO.org, DEMO.project, planId("m2"), U.layla.id],
        ),
      );
    });
    await app.as(U.salma.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expectDenied(
        q(
          "insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'Hello')",
          [DEMO.org, DEMO.project, planId("m2"), U.salma.id],
        ),
      );
    });
  });
});

describe("audit and live updates", () => {
  it("a change is audited by field name, never with the task name or notes", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q(
        "update plan_task set name = 'A secret new name', notes = 'Private note', version = version + 1 where id = $1",
        [planId("sdd")],
      );
      const history = await q(
        "select action, details from app.task_history($1)",
        [planId("sdd")],
      );
      expect(history[0]).toMatchObject({ action: "plan_task.update" });
      expect((history[0]!.details as { changed: string[] }).changed).toEqual([
        "name",
        "notes",
      ]);
      expect(JSON.stringify(history)).not.toMatch(/secret|Private/);
      // A team member sees the same history.
      await actAs(q, U.yousef.id);
      expect(
        await q("select action from app.task_history($1)", [planId("sdd")]),
      ).not.toHaveLength(0);
    });
  });

  it("a task that only shifts because a neighbour moved leaves no history", async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("update plan_task set position = position + 1 where id = $1", [
        planId("ux"),
      ]);
      expect(
        await q(
          "select action from app.task_history($1) where action = 'plan_task.update'",
          [planId("ux")],
        ),
      ).toHaveLength(0);
      await q(
        "update plan_task set position = position + 1, version = version + 1 where id = $1",
        [planId("ux")],
      );
      const [entry] = await q(
        "select details from app.task_history($1) where action = 'plan_task.update'",
        [planId("ux")],
      );
      expect((entry!.details as { changed: string[] }).changed).toEqual([
        "order",
      ]);
    });
  });

  it("every committed change tells the servers which project changed, by whom and for whom, and nothing of what it holds", async () => {
    const listener = new pg.Client({
      connectionString: roleUrl("app", TEST_DB),
    });
    await listener.connect();
    try {
      await listener.query("listen almodeer_plan");
      const heard = new Promise<string>((resolve) =>
        listener.once("notification", (n) => resolve(n.payload ?? "")),
      );
      await app.commitAs(U.layla.id, DEMO.org, (q) =>
        q(
          "update plan_task set notes = 'Prototype in Figma', version = version + 1 where id = $1",
          [planId("ux")],
        ),
      );
      expect(JSON.parse(await heard)).toEqual({
        org: DEMO.org,
        project: DEMO.project,
        for: "all",
        by: U.layla.id,
      });
    } finally {
      await listener.end();
    }
  });
});
