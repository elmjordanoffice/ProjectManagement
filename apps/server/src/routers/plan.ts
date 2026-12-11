/**
 * The Project plan: the schedule with its tasks, links, constraints, assignments and baseline.
 * The manager and co-manager change it; the team and the sponsor see it. Row-level security
 * enforces both (migration 0004); these procedures check first so the refusal reads clearly.
 */
import { sql, type Tx } from '@almodeer/db';
import { constraintForMove, wouldCreateCycle } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { afterChange } from '../status/afterChange';
import { busyDuring } from '../plan/workload';
import { planMoveUnfinished } from '../plan/catchUp';
import { calendarOf, computePlan, POSITION_GAP, readPlan, todayIn, type PlanSnapshot, type ScheduleMode } from '../plan/snapshot';

const projectInput = z.object({ projectId: z.uuid() });
const date = z.iso.date();
const CONSTRAINTS = ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'] as const;
const LINK_TYPES = ['FS', 'SS', 'FF', 'SF'] as const;

const constraintInput = z
  .object({ type: z.enum(CONSTRAINTS), date: date.nullable() })
  .refine((c) => (c.type === 'ASAP' || c.type === 'ALAP') === (c.date === null), { message: 'constraintDate' });

const lag = z.number().int().min(-3650).max(3650);
const lagUnit = z.enum(['d', '%']);
/** A percentage lag is at most ten times the predecessor's length, as the database allows. */
const lagFits = (l: { lag: number; lagUnit: 'd' | '%' }) => l.lagUnit === 'd' || Math.abs(l.lag) <= 1000;
const assignee = z.object({ personId: z.uuid(), allocation: z.number().int().min(1).max(100) });

type TaskFacts = {
  id: string;
  project_id: string;
  parent_id: string | null;
  position: number;
  duration: number;
  mode: ScheduleMode;
  version: number;
  has_children: boolean;
};

async function taskFacts(tx: Tx, taskId: string): Promise<TaskFacts> {
  const row = (
    await tx.execute<TaskFacts>(sql`select id, project_id, parent_id, position, duration, mode, version,
                                           exists (select 1 from plan_task c where c.parent_id = t.id) as has_children
                                    from plan_task t where id = ${taskId}`)
  ).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** The plan as the person sees it now, computed. */
export async function loadSnapshot(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<PlanSnapshot> {
  const data = await readPlan(tx, projectId, userId);
  if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  return computePlan(data, todayIn(data.project.time_zone, pinnedToday)).snapshot;
}

/**
 * Saves the plan's dates as they are now, so later slips are measured against them. A caller that has
 * just checked the plan passes the reading it checked, so the baseline holds the dates it saw.
 */
export async function saveBaseline(tx: Tx, orgId: string, projectId: string, userId: string, pinnedToday: string | undefined, checked?: PlanSnapshot): Promise<Date> {
  const snapshot = checked ?? (await loadSnapshot(tx, projectId, userId, pinnedToday));
  const tasks = Object.fromEntries(snapshot.tasks.map((t) => [t.id, { start: t.start, finish: t.finish, duration: t.duration }]));
  const row = (
    await tx.execute<{ saved_at: Date }>(sql`insert into plan_baseline (id, org_id, project_id, saved_by, tasks)
                                             values (app.uuidv7(), ${orgId}, ${projectId}, ${userId}, ${JSON.stringify(tasks)}::jsonb)
                                             returning saved_at`)
  ).rows[0]!;
  return new Date(row.saved_at);
}

/**
 * A position right after the task `afterId` among a parent's children (or at the end), before the
 * next one. Positions leave gaps; when a gap runs out, the siblings are spaced out again. Their
 * versions do not change, since nothing the person decided about them changed.
 */
async function slotAfter(tx: Tx, projectId: string, parentId: string | null, afterId: string | null): Promise<number> {
  const siblings = sql`project_id = ${projectId} and parent_id is not distinct from ${parentId}::uuid`;
  if (afterId === null) {
    const last = (await tx.execute<{ max: number | null }>(sql`select max(position) as max from plan_task where ${siblings}`)).rows[0]?.max;
    return last === null || last === undefined ? 0 : last + POSITION_GAP;
  }
  for (let attempt = 0; ; attempt++) {
    const after = (await tx.execute<{ position: number }>(sql`select position from plan_task where id = ${afterId}`)).rows[0]!.position;
    const next = (await tx.execute<{ min: number | null }>(sql`select min(position) as min from plan_task where ${siblings} and position > ${after}`)).rows[0]?.min;
    if (next === null || next === undefined) return after + POSITION_GAP;
    if (next - after >= 2 || attempt > 0) return after + Math.floor((next - after) / 2);
    await tx.execute(sql`update plan_task set position = s.n * ${POSITION_GAP}
                         from (select id, (row_number() over (order by position, created_at))::int as n from plan_task where ${siblings}) s
                         where plan_task.id = s.id`);
  }
}

/** Links between a task (or anything under it) and one of its own summary tasks make no sense; they go. */
async function dropLinksToAncestors(tx: Tx, projectId: string): Promise<number> {
  const removed = await tx.execute(sql`
    with recursive up(task_id, ancestor_id) as (
      select id, parent_id from plan_task where project_id = ${projectId} and parent_id is not null
      union all
      select up.task_id, t.parent_id from up join plan_task t on t.id = up.ancestor_id where t.parent_id is not null
    )
    delete from task_link l using up
    where l.project_id = ${projectId}
      and ((l.predecessor_id = up.task_id and l.successor_id = up.ancestor_id) or (l.successor_id = up.task_id and l.predecessor_id = up.ancestor_id))
    returning l.id`);
  return removed.rows.length;
}

const taskPatch = z.object({
  taskId: z.uuid(),
  version: z.number().int(),
  name: z.string().trim().min(1).max(300).optional(),
  duration: z.number().int().min(0).max(3650).optional(),
  /** For an automatic task, a "start no earlier than" constraint (as dragging does in MS Project); for a manual task, its start. */
  start: date.optional(),
  mode: z.enum(['auto', 'manual']).optional(),
  constraint: constraintInput.optional(),
  deadline: date.nullable().optional(),
  /** Where the contract sets the deadline, such as "Clause 4.4"; empty or null for none said. */
  deadlineSource: z.string().trim().max(80).nullable().optional(),
  /**
   * A second date the contract gives for the same deadline, open with the client; null settles it,
   * keeping the deadline (to keep the other date, send it as the deadline with this null).
   */
  altDeadline: z.object({ date, source: z.string().trim().max(80).nullable() }).nullable().optional(),
  notes: z.string().trim().max(10000).nullable().optional(),
  /** The party outside the team the task is owed to, or null for none. */
  owedToPartyId: z.uuid().nullable().optional(),
});

/** A task as it was before "Move unfinished work to after today", at the version the move left it. */
const movedTask = z
  .object({
    taskId: z.uuid(),
    version: z.number().int(),
    constraintType: z.enum(CONSTRAINTS),
    constraintDate: date.nullable(),
    manualStart: date.nullable(),
    duration: z.number().int().min(0).max(3650),
  })
  .refine((t) => (t.constraintType === 'ASAP' || t.constraintType === 'ALAP') === (t.constraintDate === null), { message: 'constraintDate' });
type MovedTask = z.infer<typeof movedTask>;

/** The tasks a change to several at once acts on, each once, at the version the person saw. */
const manyTasks = z
  .array(z.object({ taskId: z.uuid(), version: z.number().int() }))
  .min(1)
  .max(2000)
  .refine((list) => new Set(list.map((t) => t.taskId)).size === list.length, { message: 'duplicate' });

/** Why a task cannot take the predecessors asked for; the app names the row from `predecessorId`. */
export type PredecessorError = 'self' | 'summary' | 'loop';

/** One link into a task, by the id of the task it waits for. */
const incomingLink = z.object({ predecessorId: z.uuid(), type: z.enum(LINK_TYPES), lag, lagUnit }).refine(lagFits, { message: 'lag' });
type IncomingLink = z.infer<typeof incomingLink>;

/** Whether two lists hold the same links, in any order. */
function sameLinks(a: readonly IncomingLink[], b: readonly IncomingLink[]): boolean {
  const key = (l: IncomingLink) => `${l.predecessorId}|${l.type}|${l.lag}|${l.lagUnit}`;
  const left = a.map(key).sort();
  const right = b.map(key).sort();
  return left.length === right.length && left.every((k, i) => k === right[i]);
}

/** Whether two lists hold the same people with the same allocations, in any order. */
function sameAssignees(a: readonly { personId: string; allocation: number }[], b: readonly { personId: string; allocation: number }[]): boolean {
  const key = (x: { personId: string; allocation: number }) => `${x.personId}|${x.allocation}`;
  const left = a.map(key).sort();
  const right = b.map(key).sort();
  return left.length === right.length && left.every((k, i) => k === right[i]);
}

/**
 * Locks the task's row until the transaction ends, so two people replacing its links or its people
 * at the same moment take turns, and the second sees what the first saved.
 */
async function lockTask(tx: Tx, taskId: string): Promise<void> {
  await tx.execute(sql`select id from plan_task where id = ${taskId} for update`);
}

const assigneeList = z
  .array(assignee)
  .max(20)
  .refine((list) => new Set(list.map((a) => a.personId)).size === list.length, { message: 'duplicate' });

/**
 * Replaces who works on a task, only while it still has the people the person saw on it
 * (`expected`); otherwise someone else changed it and nothing is saved.
 */
async function setAssignees(
  tx: Tx,
  orgId: string,
  task: TaskFacts,
  assignees: readonly { personId: string; allocation: number }[],
  expected: readonly { personId: string; allocation: number }[],
): Promise<void> {
  if (task.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
  await lockTask(tx, task.id);
  const current = (
    await tx.execute<{ person_id: string; allocation: number }>(sql`select person_id, allocation from task_assignment where task_id = ${task.id}`)
  ).rows.map((r) => ({ personId: r.person_id, allocation: r.allocation }));
  if (!sameAssignees(current, expected)) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  const keep = assignees.map((a) => a.personId);
  await tx.execute(
    keep.length > 0
      ? sql`delete from task_assignment where task_id = ${task.id} and person_id <> all(${sql.param(keep)}::uuid[])`
      : sql`delete from task_assignment where task_id = ${task.id}`,
  );
  for (const a of assignees) {
    await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id, allocation)
                         values (app.uuidv7(), ${orgId}, ${task.project_id}, ${task.id}, ${a.personId}, ${a.allocation})
                         on conflict (task_id, person_id) do update set allocation = excluded.allocation
                         where task_assignment.allocation <> excluded.allocation`);
  }
}

export const planRouter = router({
  /** The whole plan, scheduled, with what the person may do with it. */
  get: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run((tx) => loadSnapshot(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY)),
  ),

  /**
   * The date the Overview leads with: the milestone that carries the contract's finish date, and the
   * date the plan gives it. Only for people who see the plan; anyone else gets null and sees the
   * contract's date alone, never the internal forecast.
   */
  keyDate: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await readPlan(tx, input.projectId, ctx.userId);
      if (!data) return null;
      return computePlan(data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY)).snapshot.keyDate;
    }),
  ),

  /**
   * The key date as "Move unfinished work to after today" would set it, worked out in memory without
   * changing the plan (UX-40): the note under the Schedule's timeline and Plan's (docs/spaces-and-
   * registers.md section 6.9). For anyone who reads the plan, as the timeline is; null for anyone
   * else, or when the plan has no key date.
   */
  movedKeyDate: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await readPlan(tx, input.projectId, ctx.userId);
      if (!data) return null;
      const key = planMoveUnfinished(data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY)).keyDate;
      return key ? { name: key.name, planned: key.before, moved: key.after } : null;
    }),
  ),

  /**
   * What "Move unfinished work to after today" would change, without changing anything: the tasks
   * moved, the new forecast and the deadlines then missed. Only the project manager may move work.
   */
  moveUnfinishedPreview: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const data = await readPlan(tx, input.projectId, ctx.userId);
      if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      return planMoveUnfinished(data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY));
    }),
  ),

  /**
   * Moves unfinished work to after today, as the preview showed it, in one change. `expected` is the
   * preview's tasks and versions: when the plan has changed since, nothing is moved and the person
   * sees the new preview. Returns what each task held before, so the app can undo the whole move.
   */
  moveUnfinished: orgProcedure
    .input(z.object({ projectId: z.uuid(), expected: z.array(z.object({ taskId: z.uuid(), version: z.number().int() })).min(1).max(2000) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const data = await readPlan(tx, input.projectId, ctx.userId);
        if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const preview = planMoveUnfinished(data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY));
        const seen = new Map(input.expected.map((e) => [e.taskId, e.version]));
        const same = seen.size === preview.updates.length && preview.updates.every((u) => seen.get(u.taskId) === u.version);
        if (!same) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        const restore: MovedTask[] = [];
        const applied: Omit<MovedTask, 'version'>[] = [];
        for (const u of preview.updates) {
          const rows = (
            await tx.execute<{ version: number }>(sql`update plan_task set constraint_type = ${u.after.constraintType}, constraint_date = ${u.after.constraintDate},
                                                      manual_start = ${u.after.manualStart}, duration = ${u.after.duration},
                                                      version = version + 1, updated_at = now()
                                                      where id = ${u.taskId} and project_id = ${input.projectId} and version = ${u.version} returning version`)
          ).rows;
          restore.push({ taskId: u.taskId, version: await expectUpdated(tx, rows, 'plan_task', u.taskId), ...u.before });
          applied.push({ taskId: u.taskId, ...u.after });
        }
        // What each task holds now as well, so a redo after the undo makes the same move again.
        return { moved: preview.moved.length, restore, applied };
      }),
    ),

  /**
   * Puts back the dates a change moved, for its undo ("Move unfinished work to after today", or
   * shifting several tasks), or makes the move again for its redo: each task as given, if nobody
   * has changed it since.
   */
  restoreMovedWork: orgProcedure
    .input(z.object({ projectId: z.uuid(), tasks: z.array(movedTask).min(1).max(2000) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const versions: { taskId: string; version: number }[] = [];
        for (const t of input.tasks) {
          const task = await taskFacts(tx, t.taskId);
          if (task.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
          if (task.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
          const rows = (
            await tx.execute<{ version: number }>(sql`update plan_task set constraint_type = ${t.constraintType}, constraint_date = ${t.constraintDate},
                                                      manual_start = ${t.manualStart}, duration = ${t.duration},
                                                      version = version + 1, updated_at = now()
                                                      where id = ${t.taskId} and version = ${t.version} returning version`)
          ).rows;
          versions.push({ taskId: t.taskId, version: await expectUpdated(tx, rows, 'plan_task', t.taskId) });
        }
        return { versions };
      }),
    ),

  addTask: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        name: z.string().trim().min(1).max(300),
        /** Adds the task right after this one, at the same level. */
        afterTaskId: z.uuid().nullable().optional(),
        /** Otherwise, at the end of this summary task, or of the plan. */
        parentId: z.uuid().nullable().optional(),
        milestone: z.boolean().optional(),
        duration: z.number().int().min(0).max(3650).optional(),
        /**
         * The quick add on a phone (UX-09) places the task in time and names who does it in the same
         * change, so one undo takes it all back: it starts no earlier than `start`, has `deadline` as
         * its agreed date, and these people work on it.
         */
        start: date.optional(),
        deadline: date.optional(),
        assignees: assigneeList.optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        let parentId = input.parentId ?? null;
        if (input.afterTaskId) {
          const anchor = await taskFacts(tx, input.afterTaskId);
          if (anchor.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
          parentId = anchor.parent_id;
        } else if (parentId) {
          const parent = await taskFacts(tx, parentId);
          if (parent.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        }
        const position = await slotAfter(tx, input.projectId, parentId, input.afterTaskId ?? null);
        const duration = input.milestone ? 0 : (input.duration ?? 1);
        let constraint: { type: string; date: string | null } = { type: 'ASAP', date: null };
        if (input.start) {
          const project = (
            await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(
              sql`select working_weekdays, holidays::text[] as holidays from project where id = ${input.projectId}`,
            )
          ).rows[0]!;
          constraint = constraintForMove(duration === 0, input.start, calendarOf(project));
        }
        const row = (
          await tx.execute<{ id: string; version: number }>(sql`insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, constraint_type, constraint_date, deadline, created_by)
                                               values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${parentId}, ${position}, ${input.name}, ${duration},
                                                       ${constraint.type}, ${constraint.date}, ${input.deadline ?? null}, ${ctx.userId})
                                               returning id, version`)
        ).rows[0]!;
        // The person must be on this project: the database refuses anyone else.
        for (const a of input.assignees ?? []) {
          await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id, allocation)
                               values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${row.id}, ${a.personId}, ${a.allocation})`);
        }
        const removedLinks = await dropLinksToAncestors(tx, input.projectId);
        return { id: row.id, version: row.version, removedLinks };
      }),
    ),

  /** Changes what the manager decides about a task. Progress goes through tasks.updateProgress. */
  updateTask: orgProcedure.input(taskPatch).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = await taskFacts(tx, input.taskId);
      await requireManager(tx, task.project_id);
      const scheduling = input.duration !== undefined || input.start !== undefined || input.mode !== undefined || input.constraint !== undefined;
      if (task.has_children && scheduling) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
      if (input.owedToPartyId) {
        if (task.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
        const party = (
          await tx.execute<{ kind: string }>(sql`select kind from party where id = ${input.owedToPartyId} and project_id = ${task.project_id}`)
        ).rows[0];
        if (!party || party.kind === 'internal') throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      }

      const set = [sql`version = version + 1`, sql`updated_at = now()`];
      if (input.name !== undefined) set.push(sql`name = ${input.name}`);
      if (input.notes !== undefined) set.push(sql`notes = ${input.notes || null}`);
      if (input.deadline !== undefined) set.push(sql`deadline = ${input.deadline}`);
      // Without a deadline, its source and a second date mean nothing, so they go with it.
      if (input.deadline === null) set.push(sql`deadline_source = null, alt_deadline = null, alt_deadline_source = null`);
      else {
        if (input.deadlineSource !== undefined) set.push(sql`deadline_source = ${input.deadlineSource || null}`);
        if (input.altDeadline !== undefined)
          set.push(sql`alt_deadline = ${input.altDeadline?.date ?? null}, alt_deadline_source = ${input.altDeadline?.source || null}`);
      }
      if (input.owedToPartyId !== undefined) set.push(sql`owed_to_party_id = ${input.owedToPartyId}`);
      if (input.duration !== undefined) set.push(sql`duration = ${input.duration}`);
      const mode = input.mode ?? task.mode;
      if (input.mode === 'auto') set.push(sql`mode = 'auto', manual_start = null`);
      if (input.mode === 'manual') {
        // A task made manual keeps the dates it has now unless a new start is given.
        let start = input.start;
        if (!start) {
          const snapshot = await loadSnapshot(tx, task.project_id, ctx.userId, ctx.config.ALMODEER_TODAY);
          start = snapshot.tasks.find((t) => t.id === task.id)?.start;
        }
        set.push(sql`mode = 'manual', manual_start = ${start ?? null}`);
      } else if (input.start !== undefined && mode === 'manual') {
        set.push(sql`manual_start = ${input.start}`);
      }
      if (input.constraint) {
        set.push(sql`constraint_type = ${input.constraint.type}, constraint_date = ${input.constraint.date}`);
      } else if (input.start !== undefined && mode === 'auto') {
        const project = (
          await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(
            sql`select working_weekdays, holidays::text[] as holidays from project where id = ${task.project_id}`,
          )
        ).rows[0]!;
        const milestone = (input.duration ?? task.duration) === 0;
        const moved = constraintForMove(milestone, input.start, calendarOf(project));
        set.push(sql`constraint_type = ${moved.type}, constraint_date = ${moved.date}`);
      }
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update plan_task set ${sql.join(set, sql`, `)} where id = ${input.taskId} and version = ${input.version} returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'plan_task', input.taskId) };
    }),
  ),

  /** Makes the task the last task under the one above it, which becomes a summary task. */
  indent: orgProcedure.input(z.object({ taskId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = await taskFacts(tx, input.taskId);
      await requireManager(tx, task.project_id);
      const above = (
        await tx.execute<{ id: string }>(sql`select id from plan_task where project_id = ${task.project_id} and parent_id is not distinct from ${task.parent_id}::uuid
                                             and position < ${task.position} order by position desc limit 1`)
      ).rows[0];
      if (!above) throw new TRPCError({ code: 'BAD_REQUEST', message: 'cannotIndent' });
      const position = await slotAfter(tx, task.project_id, above.id, null);
      const rows = (
        await tx.execute<{ version: number }>(sql`update plan_task set parent_id = ${above.id}, position = ${position}, version = version + 1, updated_at = now()
                                                  where id = ${task.id} and version = ${input.version} returning version`)
      ).rows;
      const version = await expectUpdated(tx, rows, 'plan_task', task.id);
      return { version, removedLinks: await dropLinksToAncestors(tx, task.project_id) };
    }),
  ),

  /**
   * Moves the task up a level, right after its summary task. As in MS Project, the tasks below it
   * at its old level become its tasks, so the rows keep their order on screen.
   */
  outdent: orgProcedure.input(z.object({ taskId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = await taskFacts(tx, input.taskId);
      await requireManager(tx, task.project_id);
      if (!task.parent_id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'cannotOutdent' });
      const parent = await taskFacts(tx, task.parent_id);
      const position = await slotAfter(tx, task.project_id, parent.parent_id, parent.id);
      const rows = (
        await tx.execute<{ version: number }>(sql`update plan_task set parent_id = ${parent.parent_id}, position = ${position}, version = version + 1, updated_at = now()
                                                  where id = ${task.id} and version = ${input.version} returning version`)
      ).rows;
      const version = await expectUpdated(tx, rows, 'plan_task', task.id);
      const below = (
        await tx.execute<{ id: string }>(sql`select id from plan_task where parent_id = ${parent.id} and position > ${task.position} order by position`)
      ).rows;
      let next = await slotAfter(tx, task.project_id, task.id, null);
      for (const b of below) {
        await tx.execute(sql`update plan_task set parent_id = ${task.id}, position = ${next}, updated_at = now() where id = ${b.id}`);
        next += POSITION_GAP;
      }
      return { version, removedLinks: await dropLinksToAncestors(tx, task.project_id) };
    }),
  ),

  /** Swaps the task with the one above or below it at the same level; its tasks move with it. */
  move: orgProcedure
    .input(z.object({ taskId: z.uuid(), version: z.number().int(), direction: z.enum(['up', 'down']) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const task = await taskFacts(tx, input.taskId);
        await requireManager(tx, task.project_id);
        const neighbour = (
          await tx.execute<{ id: string; position: number }>(
            input.direction === 'up'
              ? sql`select id, position from plan_task where project_id = ${task.project_id} and parent_id is not distinct from ${task.parent_id}::uuid
                    and position < ${task.position} order by position desc limit 1`
              : sql`select id, position from plan_task where project_id = ${task.project_id} and parent_id is not distinct from ${task.parent_id}::uuid
                    and position > ${task.position} order by position limit 1`,
          )
        ).rows[0];
        if (!neighbour) throw new TRPCError({ code: 'BAD_REQUEST', message: input.direction === 'up' ? 'cannotMoveUp' : 'cannotMoveDown' });
        const rows = (
          await tx.execute<{ version: number }>(sql`update plan_task set position = ${neighbour.position}, version = version + 1, updated_at = now()
                                                    where id = ${task.id} and version = ${input.version} returning version`)
        ).rows;
        const version = await expectUpdated(tx, rows, 'plan_task', task.id);
        await tx.execute(sql`update plan_task set position = ${task.position}, updated_at = now() where id = ${neighbour.id}`);
        return { version };
      }),
    ),

  /**
   * Deletes tasks, each with the tasks under it and everything on them, in one change, only while
   * each is at the version the person saw. What went is kept for a day for this person, so one undo
   * puts it all back (restoreTasks). Returns how many tasks went, counting those under the chosen ones.
   */
  deleteTasks: orgProcedure.input(z.object({ projectId: z.uuid(), tasks: manyTasks })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const ids = input.tasks.map((t) => t.taskId);
      const deleted = (
        await tx.execute<{ n: number }>(sql`with recursive under(id) as (
            select id from plan_task where project_id = ${input.projectId} and id = any(${sql.param(ids)}::uuid[])
            union select c.id from plan_task c join under u on c.parent_id = u.id)
          select count(*)::int as n from under`)
      ).rows[0]!.n;
      // A payment request keeps the delivery it was made for (the database refuses too).
      const requested = await tx.execute(sql`with recursive under(id) as (
          select id from plan_task where project_id = ${input.projectId} and id = any(${sql.param(ids)}::uuid[])
          union select c.id from plan_task c join under u on c.parent_id = u.id)
        select 1 from outgoing o join acceptance a on a.id = o.acceptance_id join under u on u.id = a.task_id limit 1`);
      if (requested.rows.length > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'paymentRequested' });
      const given = JSON.stringify(input.tasks.map((t) => ({ id: t.taskId, version: t.version })));
      const trashId = (await tx.execute<{ id: string }>(sql`select app.delete_tasks(${input.projectId}, ${given}::jsonb) as id`)).rows[0]!.id;
      return { trashId, deleted };
    }),
  ),

  /** Puts back what deleteTasks removed, for the person who deleted it: the undo of a deletion. */
  restoreTasks: orgProcedure.input(z.object({ trashId: z.uuid() })).mutation(async ({ ctx, input }) => {
    const restored = await ctx.run(async (tx) => {
      const rows = (await tx.execute<{ task_id: string; version: number }>(sql`select task_id, version from app.restore_tasks(${input.trashId})`)).rows;
      const project = rows[0] ? ((await tx.execute<{ project_id: string }>(sql`select project_id from plan_task where id = ${rows[0].task_id}`)).rows[0]?.project_id ?? null) : null;
      return { tasks: rows.map((r) => ({ taskId: r.task_id, version: r.version })), project };
    });
    // The tasks are back on the Schedule, which the status rests on. Only app.restore_tasks reads the
    // trash, so the project is found from the tasks restored, and the rule runs as after any change.
    if (restored.project) await afterChange(ctx.db, { userId: ctx.userId, orgId: ctx.orgId }, [restored.project], ctx.config.ALMODEER_TODAY);
    return { tasks: restored.tasks };
  }),

  /**
   * Moves several tasks to new starts in one change, the way moving one does: an automatic task
   * gets "start no earlier than" its new start, a manual task starts then. Each must be at the
   * version the person saw. Returns what each task held before, so the app can undo the whole
   * change with restoreMovedWork.
   */
  setStarts: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        tasks: z
          .array(z.object({ taskId: z.uuid(), version: z.number().int(), start: date }))
          .min(1)
          .max(2000)
          .refine((list) => new Set(list.map((t) => t.taskId)).size === list.length, { message: 'duplicate' }),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const project = (
          await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(
            sql`select working_weekdays, holidays::text[] as holidays from project where id = ${input.projectId}`,
          )
        ).rows[0]!;
        const calendar = calendarOf(project);
        const restore: MovedTask[] = [];
        for (const t of input.tasks) {
          const task = await taskFacts(tx, t.taskId);
          if (task.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
          if (task.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
          const was = (
            await tx.execute<{ constraint_type: MovedTask['constraintType']; constraint_date: string | null; manual_start: string | null }>(
              sql`select constraint_type, constraint_date::text, manual_start::text from plan_task where id = ${task.id}`,
            )
          ).rows[0]!;
          const moved = task.mode === 'manual' ? null : constraintForMove(task.duration === 0, t.start, calendar);
          const rows = (
            await tx.execute<{ version: number }>(
              moved
                ? sql`update plan_task set constraint_type = ${moved.type}, constraint_date = ${moved.date}, version = version + 1, updated_at = now()
                      where id = ${task.id} and version = ${t.version} returning version`
                : sql`update plan_task set manual_start = ${t.start}, version = version + 1, updated_at = now()
                      where id = ${task.id} and version = ${t.version} returning version`,
            )
          ).rows;
          restore.push({
            taskId: task.id,
            version: await expectUpdated(tx, rows, 'plan_task', task.id),
            constraintType: was.constraint_type,
            constraintDate: was.constraint_date,
            manualStart: was.manual_start,
            duration: task.duration,
          });
        }
        return { restore };
      }),
    ),

  /**
   * Sets the status or percent done of several tasks in one change. The database decides, task by
   * task, who may (app.update_task_progress); each must be at the version the person saw.
   */
  setProgressMany: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        tasks: z
          .array(
            z
              .object({
                taskId: z.uuid(),
                version: z.number().int(),
                status: z.enum(['not_started', 'in_progress', 'done']).optional(),
                percent: z.number().int().min(0).max(100).optional(),
              })
              .refine((i) => i.status !== undefined || i.percent !== undefined, { message: 'nothingToChange' }),
          )
          .min(1)
          .max(2000)
          .refine((list) => new Set(list.map((t) => t.taskId)).size === list.length, { message: 'duplicate' }),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const versions: { taskId: string; version: number }[] = [];
        for (const t of input.tasks) {
          const task = await taskFacts(tx, t.taskId);
          if (task.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
          const row = (
            await tx.execute<{ version: number }>(
              sql`select app.update_task_progress(${t.taskId}, ${t.version}, ${t.status ?? null}::task_status, ${t.percent ?? null}::smallint) as version`,
            )
          ).rows[0]!;
          versions.push({ taskId: t.taskId, version: row.version });
        }
        return { versions };
      }),
    ),

  /**
   * Adds several links in one change, such as linking a selection of tasks in sequence. Each link
   * is refused as a single one would be: between summary tasks, twice, or making a loop.
   */
  addLinks: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        links: z
          .array(
            z
              .object({ predecessorId: z.uuid(), successorId: z.uuid(), type: z.enum(LINK_TYPES).default('FS'), lag: lag.default(0), lagUnit: lagUnit.default('d') })
              .refine(lagFits, { message: 'lag' }),
          )
          .min(1)
          .max(500),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const graph = await linkGraph(tx, input.projectId);
        const summaries = new Set(graph.tasks.filter((t) => t.parentId).map((t) => t.parentId!));
        const inPlan = new Set(graph.tasks.map((t) => t.id));
        const created: { id: string; version: number }[] = [];
        for (const link of input.links) {
          if (!inPlan.has(link.predecessorId) || !inPlan.has(link.successorId)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
          if (summaries.has(link.predecessorId) || summaries.has(link.successorId)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryLink' });
          if (wouldCreateCycle(graph.links, link.predecessorId, link.successorId, graph.tasks)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'wouldLoop' });
          const row = (
            await tx.execute<{ id: string; version: number }>(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
                                                 values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${link.predecessorId}, ${link.successorId}, ${link.type}, ${link.lag}, ${link.lagUnit})
                                                 returning id, version`)
          ).rows[0]!;
          graph.links.push({ predecessorId: link.predecessorId, successorId: link.successorId });
          created.push(row);
        }
        return { links: created };
      }),
    ),

  /** Removes several links in one change, each only while at the version the person saw: the undo of addLinks. */
  removeLinks: orgProcedure
    .input(z.object({ projectId: z.uuid(), links: z.array(z.object({ linkId: z.uuid(), version: z.number().int() })).min(1).max(500) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        for (const link of input.links) {
          const removed = await tx.execute(
            sql`delete from task_link where id = ${link.linkId} and project_id = ${input.projectId} and version = ${link.version} returning id`,
          );
          if (!removed.rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        }
        return { ok: true as const };
      }),
    ),

  addLink: orgProcedure
    .input(
      z
        .object({ predecessorId: z.uuid(), successorId: z.uuid(), type: z.enum(LINK_TYPES).default('FS'), lag: lag.default(0), lagUnit: lagUnit.default('d') })
        .refine(lagFits, { message: 'lag' }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const [before, after] = [await taskFacts(tx, input.predecessorId), await taskFacts(tx, input.successorId)];
        if (before.project_id !== after.project_id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        await requireManager(tx, before.project_id);
        if (before.has_children || after.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryLink' });
        const graph = await linkGraph(tx, before.project_id);
        if (wouldCreateCycle(graph.links, before.id, after.id, graph.tasks)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'wouldLoop' });
        const row = (
          await tx.execute<{ id: string; version: number }>(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
                                               values (app.uuidv7(), ${ctx.orgId}, ${before.project_id}, ${before.id}, ${after.id}, ${input.type}, ${input.lag}, ${input.lagUnit})
                                               returning id, version`)
        ).rows[0]!;
        return { id: row.id, version: row.version };
      }),
    ),

  updateLink: orgProcedure
    .input(z.object({ linkId: z.uuid(), version: z.number().int(), type: z.enum(LINK_TYPES), lag, lagUnit }).refine(lagFits, { message: 'lag' }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const link = (await tx.execute<{ project_id: string }>(sql`select project_id from task_link where id = ${input.linkId}`)).rows[0];
        if (!link) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, link.project_id);
        const rows = (
          await tx.execute<{ version: number }>(sql`update task_link set type = ${input.type}, lag = ${input.lag}, lag_unit = ${input.lagUnit},
                                                    version = version + 1, updated_at = now()
                                                    where id = ${input.linkId} and version = ${input.version} returning version`)
        ).rows;
        return { version: await expectUpdated(tx, rows, 'task_link', input.linkId) };
      }),
    ),

  /** Removes a link, only while it is still at the version the person saw. */
  removeLink: orgProcedure.input(z.object({ linkId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const link = (await tx.execute<{ project_id: string }>(sql`select project_id from task_link where id = ${input.linkId}`)).rows[0];
      if (!link) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, link.project_id);
      const removed = await tx.execute(sql`delete from task_link where id = ${input.linkId} and version = ${input.version} returning id`);
      if (!removed.rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { ok: true as const };
    }),
  ),

  /**
   * Replaces the links into a task. The app reads the MS Project notation the person typed ("3,
   * 5SS+2d, 7FF-1d") against the rows as they were when the edit began, refuses when one of those
   * rows holds another task by then, and sends task ids, so a row that renumbered in the meantime
   * cannot link the wrong task. `expected` is the links the person saw: when they differ
   * now, someone else changed them and nothing is saved. Answers with the first problem instead of
   * failing, so the cell can say what to fix.
   */
  setPredecessors: orgProcedure
    .input(
      z.object({
        taskId: z.uuid(),
        links: z
          .array(incomingLink)
          .max(200)
          .refine((list) => new Set(list.map((l) => l.predecessorId)).size === list.length, { message: 'duplicate' }),
        expected: z.array(incomingLink).max(200),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx): Promise<{ ok: true } | { ok: false; error: PredecessorError; predecessorId: string | null }> => {
        const task = await taskFacts(tx, input.taskId);
        await requireManager(tx, task.project_id);
        await lockTask(tx, task.id);
        const snapshot = await loadSnapshot(tx, task.project_id, ctx.userId, ctx.config.ALMODEER_TODAY);
        const incoming = snapshot.links.filter((l) => l.successorId === task.id);
        if (!sameLinks(incoming, input.expected)) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        if (task.has_children && input.links.length > 0) return { ok: false, error: 'summary', predecessorId: null };
        const byId = new Map(snapshot.tasks.map((t) => [t.id, t]));
        const others = snapshot.links.filter((l) => l.successorId !== task.id).map((l) => ({ predecessorId: l.predecessorId, successorId: l.successorId }));
        const parents = snapshot.tasks.map((t) => ({ id: t.id, parentId: t.parentId }));
        for (const link of input.links) {
          const before = byId.get(link.predecessorId);
          // Deleted, or never in this plan: the row the person typed is no longer the task they saw.
          if (!before) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
          if (link.predecessorId === task.id) return { ok: false, error: 'self', predecessorId: link.predecessorId };
          if (before.summary) return { ok: false, error: 'summary', predecessorId: link.predecessorId };
          if (wouldCreateCycle(others, link.predecessorId, task.id, parents)) return { ok: false, error: 'loop', predecessorId: link.predecessorId };
          others.push({ predecessorId: link.predecessorId, successorId: task.id });
        }
        const current = new Map(incoming.map((l) => [l.predecessorId, l]));
        const wanted = new Set(input.links.map((l) => l.predecessorId));
        for (const [predecessorId, link] of current) {
          if (!wanted.has(predecessorId)) await tx.execute(sql`delete from task_link where id = ${link.id}`);
        }
        for (const link of input.links) {
          const existing = current.get(link.predecessorId);
          if (!existing) {
            await tx.execute(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
                                 values (app.uuidv7(), ${ctx.orgId}, ${task.project_id}, ${link.predecessorId}, ${task.id}, ${link.type}, ${link.lag}, ${link.lagUnit})`);
          } else if (existing.type !== link.type || existing.lag !== link.lag || existing.lagUnit !== link.lagUnit) {
            await tx.execute(sql`update task_link set type = ${link.type}, lag = ${link.lag}, lag_unit = ${link.lagUnit}, version = version + 1, updated_at = now()
                                 where id = ${existing.id}`);
          }
        }
        return { ok: true };
      }),
    ),

  /**
   * Sets who works on a task, each with an allocation (100% is full time). `expected` is who the
   * person saw on it: when that differs now, someone else changed it and nothing is saved.
   */
  assign: orgProcedure
    .input(z.object({ taskId: z.uuid(), assignees: assigneeList, expected: z.array(assignee).max(20) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const task = await taskFacts(tx, input.taskId);
        await requireManager(tx, task.project_id);
        await setAssignees(tx, ctx.orgId, task, input.assignees, input.expected);
        return { ok: true as const };
      }),
    ),

  /**
   * Sets who works on several tasks in one change, such as adding a person to a selection of tasks.
   * Each task's `expected` is who the person saw on it; when any differs now, nothing is saved.
   */
  assignMany: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        tasks: z
          .array(z.object({ taskId: z.uuid(), assignees: assigneeList, expected: z.array(assignee).max(20) }))
          .min(1)
          .max(2000)
          .refine((list) => new Set(list.map((t) => t.taskId)).size === list.length, { message: 'duplicate' }),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        for (const t of input.tasks) {
          const task = await taskFacts(tx, t.taskId);
          if (task.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
          await setAssignees(tx, ctx.orgId, task, t.assignees, t.expected);
        }
        return { ok: true as const };
      }),
    ),

  /** How busy each person already is over a task's dates, for the assignee picker. Manager and co-manager only. */
  busy: orgProcedure.input(z.object({ taskId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = await taskFacts(tx, input.taskId);
      await requireManager(tx, task.project_id);
      const data = await readPlan(tx, task.project_id, ctx.userId);
      if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const { snapshot, calendar } = computePlan(data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY));
      const view = snapshot.tasks.find((t) => t.id === task.id)!;
      return busyDuring(snapshot, calendar, { start: view.start, finish: view.finish, exceptTaskId: task.id });
    }),
  ),

  /** Saves every task's dates now, to compare against later. */
  saveBaseline: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return { savedAt: await saveBaseline(tx, ctx.orgId, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY) };
    }),
  ),

  /** The project's working weekdays and holidays. */
  setCalendar: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        version: z.number().int(),
        workingWeekdays: z
          .array(z.number().int().min(0).max(6))
          .min(1)
          .max(7)
          .refine((d) => new Set(d).size === d.length, { message: 'duplicate' }),
        holidays: z.array(date).max(400),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const holidays = [...new Set(input.holidays)].sort();
        const rows = (
          await tx.execute<{ version: number }>(sql`update project set working_weekdays = ${sql.param(input.workingWeekdays)}::smallint[],
                                                    holidays = ${sql.param(holidays)}::date[], version = version + 1, updated_at = now()
                                                    where id = ${input.projectId} and version = ${input.version} returning version`)
        ).rows;
        return { version: await expectUpdated(tx, rows, 'project', input.projectId) };
      }),
    ),
});

async function linkGraph(tx: Tx, projectId: string) {
  const links = (
    await tx.execute<{ predecessor_id: string; successor_id: string }>(sql`select predecessor_id, successor_id from task_link where project_id = ${projectId}`)
  ).rows.map((l) => ({ predecessorId: l.predecessor_id, successorId: l.successor_id }));
  const tasks = (await tx.execute<{ id: string; parent_id: string | null }>(sql`select id, parent_id from plan_task where project_id = ${projectId}`)).rows.map(
    (t) => ({ id: t.id, parentId: t.parent_id }),
  );
  return { links, tasks };
}
