/**
 * Tasks: progress, comments, history and workload. Anyone who sees the plan comments; the people
 * on a task and the managers update its progress; workload is the managers' view, and a team
 * member sees their own.
 */
import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { computePlan, readPlan, todayIn, workloadScope } from '../plan/snapshot';
import { workload } from '../plan/workload';

const taskInput = z.object({ taskId: z.uuid() });

/** What a change in a task's history was, by field name only: the audit log never holds names or notes. */
export type HistoryChange =
  | 'created' | 'deleted' | 'name' | 'duration' | 'dates' | 'constraint' | 'deadline' | 'progress' | 'outline' | 'order' | 'notes' | 'owedTo'
  | 'linkAdded' | 'linkChanged' | 'linkRemoved' | 'assigned' | 'allocationChanged' | 'unassigned' | 'commented' | 'commentDeleted';

function historyChanges(action: string, details: Record<string, unknown>): HistoryChange[] {
  switch (action) {
    case 'plan_task.insert':
      return ['created'];
    case 'plan_task.delete':
      return ['deleted'];
    case 'plan_task.update':
      return ((details.changed as string[] | undefined) ?? [])
        .map((c) => (c === 'owed_to' ? 'owedTo' : c))
        .filter((c): c is HistoryChange => ['name', 'duration', 'dates', 'constraint', 'deadline', 'progress', 'outline', 'order', 'notes', 'owedTo'].includes(c));
    case 'task_link.insert':
      return ['linkAdded'];
    case 'task_link.update':
      return ['linkChanged'];
    case 'task_link.delete':
      return ['linkRemoved'];
    case 'task_assignment.insert':
      return ['assigned'];
    case 'task_assignment.update':
      return ['allocationChanged'];
    case 'task_assignment.delete':
      return ['unassigned'];
    case 'task_comment.insert':
      return ['commented'];
    case 'task_comment.delete':
      return ['commentDeleted'];
    default:
      return [];
  }
}

export const tasksRouter = router({
  /**
   * Marks a task not started, in progress or done, or sets its percent complete. Done is 100%;
   * not started is 0%. The database decides who may (app.update_task_progress).
   */
  updateProgress: orgProcedure
    .input(
      z
        .object({
          taskId: z.uuid(),
          version: z.number().int(),
          status: z.enum(['not_started', 'in_progress', 'done']).optional(),
          percent: z.number().int().min(0).max(100).optional(),
        })
        .refine((i) => i.status !== undefined || i.percent !== undefined, { message: 'nothingToChange' }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = (
          await tx.execute<{ version: number }>(
            sql`select app.update_task_progress(${input.taskId}, ${input.version}, ${input.status ?? null}::task_status, ${input.percent ?? null}::smallint) as version`,
          )
        ).rows[0]!;
        return { version: row.version };
      }),
    ),

  comments: orgProcedure.input(taskInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{ id: string; author_id: string; author_name: string | null; body: string; created_at: Date; edited_at: Date | null }>(
        sql`select c.id, c.author_id, u.name as author_name, c.body, c.created_at, c.edited_at
            from task_comment c left join app_user u on u.id = c.author_id
            where c.task_id = ${input.taskId} order by c.created_at, c.id`,
      );
      return rows.rows.map((r) => ({
        id: r.id,
        authorName: r.author_name,
        mine: r.author_id === ctx.userId,
        body: r.body,
        createdAt: new Date(r.created_at),
        editedAt: r.edited_at ? new Date(r.edited_at) : null,
      }));
    }),
  ),

  addComment: orgProcedure.input(z.object({ taskId: z.uuid(), body: z.string().trim().min(1).max(5000) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = (await tx.execute<{ project_id: string }>(sql`select project_id from plan_task where id = ${input.taskId}`)).rows[0];
      if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const row = (
        await tx.execute<{ id: string }>(sql`insert into task_comment (id, org_id, project_id, task_id, author_id, body)
                                             values (app.uuidv7(), ${ctx.orgId}, ${task.project_id}, ${input.taskId}, ${ctx.userId}, ${input.body})
                                             returning id`)
      ).rows[0]!;
      return { id: row.id };
    }),
  ),

  /** Only the author edits or deletes a comment; row-level security refuses anyone else. */
  editComment: orgProcedure.input(z.object({ commentId: z.uuid(), body: z.string().trim().min(1).max(5000) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (await tx.execute(sql`update task_comment set body = ${input.body}, edited_at = now() where id = ${input.commentId} returning id`)).rows;
      if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),

  deleteComment: orgProcedure.input(z.object({ commentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (await tx.execute(sql`delete from task_comment where id = ${input.commentId} returning id`)).rows;
      if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),

  /** Who changed what on a task, and when, newest first. */
  history: orgProcedure.input(taskInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{ at: Date; actor_name: string | null; action: string; details: Record<string, unknown> }>(
        sql`select at, actor_name, action, details from app.task_history(${input.taskId})`,
      );
      return rows.rows
        .map((r) => ({ at: new Date(r.at), actorName: r.actor_name, changes: historyChanges(r.action, r.details ?? {}) }))
        .filter((r) => r.changes.length > 0);
    }),
  ),

  /**
   * Each person's working days per week against the days they can work. The manager and
   * co-manager see everyone; a team member on the team list sees only their own load
   * (workloadScope, which the plan also reports so the app offers the view only to them).
   */
  workload: orgProcedure
    .input(z.object({ projectId: z.uuid(), from: z.iso.date().optional(), weeks: z.number().int().min(1).max(26).default(8) }))
    .query(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const data = await readPlan(tx, input.projectId, ctx.userId);
        if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const me = data.people.find((p) => p.user_id === ctx.userId);
        const scope = workloadScope(data.project, me);
        if (!scope) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const today = todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY);
        const { snapshot, calendar } = computePlan(data, today);
        const from = input.from ?? (snapshot.projectStart > today ? snapshot.projectStart : today);
        return {
          scope,
          ...workload(snapshot, calendar, { from, weeks: input.weeks, personIds: scope === 'everyone' ? undefined : [me!.id] }),
        };
      }),
    ),
});
