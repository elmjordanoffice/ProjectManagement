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
import { busyDuring } from '../plan/workload';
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
  notes: z.string().trim().max(10000).nullable().optional(),
  /** The party outside the team the task is owed to, or null for none. */
  owedToPartyId: z.uuid().nullable().optional(),
});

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

export const planRouter = router({
  /** The whole plan, scheduled, with what the person may do with it. */
  get: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run((tx) => loadSnapshot(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY)),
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
        const row = (
          await tx.execute<{ id: string; version: number }>(sql`insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, created_by)
                                               values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${parentId}, ${position}, ${input.name}, ${duration}, ${ctx.userId})
                                               returning id, version`)
        ).rows[0]!;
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

  /** Deletes the task, the tasks under it, and their links, assignments and comments. */
  deleteTask: orgProcedure.input(z.object({ taskId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = await taskFacts(tx, input.taskId);
      await requireManager(tx, task.project_id);
      const rows = (await tx.execute<{ id: string }>(sql`delete from plan_task where id = ${task.id} and version = ${input.version} returning id`)).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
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
    .input(
      z.object({
        taskId: z.uuid(),
        assignees: z
          .array(assignee)
          .max(20)
          .refine((list) => new Set(list.map((a) => a.personId)).size === list.length, { message: 'duplicate' }),
        expected: z.array(assignee).max(20),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const task = await taskFacts(tx, input.taskId);
        await requireManager(tx, task.project_id);
        if (task.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
        await lockTask(tx, task.id);
        const current = (
          await tx.execute<{ person_id: string; allocation: number }>(sql`select person_id, allocation from task_assignment where task_id = ${task.id}`)
        ).rows.map((r) => ({ personId: r.person_id, allocation: r.allocation }));
        if (!sameAssignees(current, input.expected)) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        const keep = input.assignees.map((a) => a.personId);
        await tx.execute(
          keep.length > 0
            ? sql`delete from task_assignment where task_id = ${task.id} and person_id <> all(${sql.param(keep)}::uuid[])`
            : sql`delete from task_assignment where task_id = ${task.id}`,
        );
        for (const a of input.assignees) {
          await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id, allocation)
                               values (app.uuidv7(), ${ctx.orgId}, ${task.project_id}, ${task.id}, ${a.personId}, ${a.allocation})
                               on conflict (task_id, person_id) do update set allocation = excluded.allocation
                               where task_assignment.allocation <> excluded.allocation`);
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
