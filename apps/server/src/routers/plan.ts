/**
 * The Project plan: the schedule with its tasks, links, constraints, assignments and baseline.
 * The manager and co-manager change it; the team and the sponsor see it. Row-level security
 * enforces both (migration 0004); these procedures check first so the refusal reads clearly.
 */
import { isoDay as date } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { constraintForMove, wouldCreateCycle } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager, requireProjectManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { carryChange } from '../decisions/changes';
import { todayOf } from '../living/load';
import { afterChange } from '../status/afterChange';
import { addTask, addTaskLink, dropLinksToAncestors, linkGraph, putBackLinks, requireOwedParty, slotAfter, taskFacts, type TaskFacts } from '../plan/addTask';
import { busyDuring } from '../plan/workload';
import { planMoveUnfinished } from '../plan/catchUp';
import { keepMoves, relinking, type Changing, type DateFields } from '../plan/movedWith';
import { sharesBeforeDone } from '../status/doneDays';
import { calendarOf, computePlan, POSITION_GAP, readPlan, todayIn, type PlanSnapshot } from '../plan/snapshot';

const projectInput = z.object({ projectId: z.uuid() });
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

const changing = (ctx: { orgId: string; userId: string; config: { ALMODEER_TODAY?: string | undefined } }): Changing => ({ orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY });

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
  /** What allows go-live another day by hand: it was copied wrongly. What both sides agreed goes through projects.agreeFinish. */
  correction: z.boolean().optional(),
  /**
   * A second date the contract gives for the same deadline, open with the client; null settles it,
   * keeping the deadline (to keep the other date, send it as the deadline with this null).
   */
  altDeadline: z.object({ date, source: z.string().trim().max(80).nullable() }).nullable().optional(),
  notes: z.string().trim().max(10000).nullable().optional(),
  /** The party outside the team the task is owed to, or null for none. */
  owedToPartyId: z.uuid().nullable().optional(),
});

/**
 * Go-live's date in the contract is the project's own, which both sides agreed to, so another day there needs what allows it: an
 * agreed change, or that the day was copied wrongly, which the project manager says. To choose between the two that the contract
 * gives, or to open that choice again, is no change to it.
 */
async function requireGoLiveAllowed(tx: Tx, projectId: string, { taskId, deadline, altDeadline, correction }: Pick<z.infer<typeof taskPatch>, 'taskId' | 'altDeadline' | 'correction'> & { deadline: string }): Promise<void> {
  const changes = (
    await tx.execute(
      sql`select 1 from plan_task where id = ${taskId} and id = app.benefit_start_milestone(${projectId}) and deadline <> ${deadline}::date
            and alt_deadline is distinct from ${deadline}::date and deadline is distinct from ${altDeadline?.date ?? null}::date`,
    )
  ).rows.length;
  if (!changes) return;
  await requireProjectManager(tx, projectId);
  if (!correction) throw new TRPCError({ code: 'BAD_REQUEST', message: 'goLiveAsks' });
}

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

/** A row that changes its level, and what was taken from it before, which comes back with it (putBackLinks). */
const outlined = z.object({
  taskId: z.uuid(),
  version: z.number().int(),
  links: z
    .array(z.object({ predecessorId: z.uuid(), successorId: z.uuid(), type: z.enum(LINK_TYPES), lag, lagUnit }).refine(lagFits, { message: 'lag' }))
    .max(2000)
    .default([]),
});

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
    ctx.run(async (tx) => {
      const plan = await loadSnapshot(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const before = await sharesBeforeDone(tx, input.projectId);
      return { ...plan, tasks: plan.tasks.map((t) => (before.has(t.id) ? { ...t, shareBefore: before.get(t.id)! } : t)) };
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
        await keepMoves(tx, data, await readPlan(tx, input.projectId, ctx.userId), applied.map((t) => t.taskId), ctx.config.ALMODEER_TODAY);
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
        const before = await readPlan(tx, input.projectId, ctx.userId);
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
        if (before) await keepMoves(tx, before, await readPlan(tx, input.projectId, ctx.userId), input.tasks.map((t) => t.taskId), ctx.config.ALMODEER_TODAY);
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
        /** The signed change whose work it is, which is then done. */
        changeId: z.uuid().optional(),
      }),
    )
    .mutation(({ ctx, input: { changeId, ...input } }) =>
      ctx.run(async (tx) => {
        const added = await addTask(tx, ctx, input);
        if (changeId) await carryChange(tx, input.projectId, changeId, 'work', { as: 'done', on: await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY) });
        return added;
      }),
    ),

  /**
   * Changes what the manager decides about a task. Progress goes through tasks.updateProgress. `moved` is how many other
   * tasks took new days with it, which a change to anything but its days never does.
   */
  updateTask: orgProcedure.input(taskPatch).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = await taskFacts(tx, input.taskId);
      await requireManager(tx, task.project_id);
      const placed = input.duration !== undefined || input.start !== undefined || input.mode !== undefined;
      const scheduling = placed || input.constraint !== undefined;
      // A rule from before it was a phase counts no more, so it can be taken off, and put back.
      if (task.has_children && placed) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
      if (input.owedToPartyId) {
        if (task.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
        await requireOwedParty(tx, task.project_id, input.owedToPartyId);
      }
      if (input.deadline) await requireGoLiveAllowed(tx, task.project_id, { ...input, deadline: input.deadline });

      const before = scheduling ? await readPlan(tx, task.project_id, ctx.userId) : null;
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
        const start = input.start ?? (before && computePlan(before, todayIn(before.project.time_zone, ctx.config.ALMODEER_TODAY)).snapshot.tasks.find((t) => t.id === task.id)?.start);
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
        await tx.execute<{ version: number } & DateFields>(
          sql`update plan_task set ${sql.join(set, sql`, `)} where id = ${input.taskId} and version = ${input.version}
              returning version, mode, manual_start::text, constraint_type, constraint_date::text, duration`,
        )
      ).rows;
      const version = await expectUpdated(tx, rows, 'plan_task', input.taskId);
      if (before) await keepMoves(tx, before, { ...before, tasks: before.tasks.map((row) => (row.id === task.id ? { ...row, ...rows[0]! } : row)) }, [task.id], ctx.config.ALMODEER_TODAY);
      return { version };
    }),
  ),

  /**
   * Makes the task the last task under the one above it, which becomes a summary task. What undoes an outdent sends `links`, those it took
   * away, and `below`, the rows that went along under the task, which stand after it again.
   */
  indent: orgProcedure.input(outlined.extend({ below: z.array(z.uuid()).max(2000).default([]) })).mutation(({ ctx, input }) =>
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
      for (const [i, id] of input.below.entries()) {
        await tx.execute(sql`update plan_task set parent_id = ${above.id}, position = ${position + (i + 1) * POSITION_GAP}, updated_at = now() where id = ${id} and parent_id = ${task.id}`);
      }
      const removed = await dropLinksToAncestors(tx, task.project_id);
      await putBackLinks(tx, ctx.orgId, task.project_id, input.links);
      return { version, removed, below: [] as string[] };
    }),
  ),

  /**
   * Moves the task up a level, right after its summary task. As in MS Project, the tasks below it
   * at its old level become its tasks, so the rows keep their order on screen: they are `below`. What undoes an indent sends the
   * `links` it took away.
   */
  outdent: orgProcedure.input(outlined).mutation(({ ctx, input }) =>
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
      const removed = await dropLinksToAncestors(tx, task.project_id);
      await putBackLinks(tx, ctx.orgId, task.project_id, input.links);
      return { version, removed, below: below.map((b) => b.id) };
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

  /**
   * What a link to a deleted task may say: its name, who deleted it and when, for whoever works in the
   * plan, and `trashId` for the person who deleted it, who can put it back (restoreTasks). Null after a
   * day, and to anyone else, for whom there never was such a task. The sponsor reads the plan and isn't
   * told of what was taken out of it.
   */
  deletedTask: orgProcedure.input(z.object({ taskId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ project_id: string; name: string; by_name: string | null; deleted_at: string; trash_id: string | null }>(
          sql`select d.project_id, d.name, pe.name as by_name, to_json(d.deleted_at) #>> '{}' as deleted_at, d.trash_id
              from app.deleted_task(${input.taskId}) d left join person pe on pe.project_id = d.project_id and pe.user_id = d.deleted_by
              where app.project_role(d.project_id)::text <> 'sponsor' limit 1`,
        )
      ).rows[0];
      return row ? { projectId: row.project_id, name: row.name, deletedBy: row.by_name, deletedAt: new Date(row.deleted_at).toISOString(), trashId: row.trash_id } : null;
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
        const before = await readPlan(tx, input.projectId, ctx.userId);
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
        if (before) await keepMoves(tx, before, await readPlan(tx, input.projectId, ctx.userId), input.tasks.map((t) => t.taskId), ctx.config.ALMODEER_TODAY);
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
        return relinking(tx, changing(ctx), input.projectId, async () => {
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
        });
      }),
    ),

  /** Removes several links in one change, each only while at the version the person saw: the undo of addLinks. */
  removeLinks: orgProcedure
    .input(z.object({ projectId: z.uuid(), links: z.array(z.object({ linkId: z.uuid(), version: z.number().int() })).min(1).max(500) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        return relinking(tx, changing(ctx), input.projectId, async () => {
          for (const link of input.links) {
            const removed = await tx.execute(
              sql`delete from task_link where id = ${link.linkId} and project_id = ${input.projectId} and version = ${link.version} returning id`,
            );
            if (!removed.rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
          }
          return { ok: true as const };
        });
      }),
    ),

  addLink: orgProcedure
    .input(
      z
        .object({ predecessorId: z.uuid(), successorId: z.uuid(), type: z.enum(LINK_TYPES).default('FS'), lag: lag.default(0), lagUnit: lagUnit.default('d') })
        .refine(lagFits, { message: 'lag' }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run((tx) => addTaskLink(tx, changing(ctx), input)),
    ),

  updateLink: orgProcedure
    .input(z.object({ linkId: z.uuid(), version: z.number().int(), type: z.enum(LINK_TYPES), lag, lagUnit }).refine(lagFits, { message: 'lag' }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const link = (await tx.execute<{ project_id: string }>(sql`select project_id from task_link where id = ${input.linkId}`)).rows[0];
        if (!link) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, link.project_id);
        return relinking(tx, changing(ctx), link.project_id, async () => {
          const rows = (
            await tx.execute<{ version: number }>(sql`update task_link set type = ${input.type}, lag = ${input.lag}, lag_unit = ${input.lagUnit},
                                                      version = version + 1, updated_at = now()
                                                      where id = ${input.linkId} and version = ${input.version} returning version`)
          ).rows;
          return { version: await expectUpdated(tx, rows, 'task_link', input.linkId) };
        });
      }),
    ),

  /** Removes a link, only while it is still at the version the person saw. */
  removeLink: orgProcedure.input(z.object({ linkId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const link = (await tx.execute<{ project_id: string }>(sql`select project_id from task_link where id = ${input.linkId}`)).rows[0];
      if (!link) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, link.project_id);
      return relinking(tx, changing(ctx), link.project_id, async () => {
        const removed = await tx.execute(sql`delete from task_link where id = ${input.linkId} and version = ${input.version} returning id`);
        if (!removed.rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        return { ok: true as const };
      });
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
        return relinking(tx, changing(ctx), task.project_id, async () => {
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
          return { ok: true as const };
        });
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
      return busyDuring(snapshot, calendar, { ...(view.left ?? { start: view.start, finish: view.finish }), exceptTaskId: task.id });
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
