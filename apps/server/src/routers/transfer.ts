/**
 * Exporting and importing the Project plan, and exporting commitments (UX-41). Download links are
 * signed here after a permission check and checked again when used (transfer/routes.ts). Importing
 * is for managers: the preview and the import both start from the plan the file gave and the
 * project as it is now, and the import is one change the app can undo.
 */
import { isoDay as date } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { calendarOf, POSITION_GAP, readPlan, todayIn, type PlanData } from '../plan/snapshot';
import { signLink } from '../transfer/links';
import { PLAN_FORMATS, ZOOMS } from '../transfer/planExport';
import { checkImportPlan, importPlanSchema, importPositions, MAX_PASTE_CHARS, previewImport, readPastedPlan, resolveImport, type ImportPlan } from '../transfer/planImport';
import { commitmentsExportPath, planExportPath } from '../transfer/routes';

const languageInput = z.enum(['en', 'ar']);
/** Rows written in one statement, so a large import is a few round trips rather than thousands. */
const CHUNK = 250;

async function planFor(tx: Tx, projectId: string, userId: string): Promise<PlanData> {
  const data = await readPlan(tx, projectId, userId);
  if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  return data;
}

function checked(plan: ImportPlan): ImportPlan {
  if (!checkImportPlan(plan)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  return plan;
}

const chunks = <T>(items: readonly T[]): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
};

export const transferRouter = router({
  /** A five-minute link to the Project plan as PDF or Excel, for anyone who sees the plan. */
  planExportLink: orgProcedure
    .input(
      z
        .object({
          projectId: z.uuid(),
          format: z.enum(PLAN_FORMATS),
          language: languageInput,
          from: date.nullable(),
          to: date.nullable(),
          zoom: z.enum(ZOOMS),
          critical: z.boolean(),
          baseline: z.boolean(),
        })
        .refine((i) => !i.from || !i.to || i.from <= i.to, { message: 'range' }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const sees = (await tx.execute<{ ok: boolean }>(sql`select app.sees_plan(${input.projectId}) as ok`)).rows[0]?.ok;
        if (!sees) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const params = {
          f: input.format,
          l: input.language,
          from: input.from ?? '',
          to: input.to ?? '',
          z: input.zoom,
          c: input.critical ? '1' : '0',
          b: input.baseline ? '1' : '0',
        };
        return { url: signLink(ctx.config.FILE_SIGNING_SECRET, planExportPath(input.projectId), params, { userId: ctx.userId, orgId: ctx.orgId }) };
      }),
    ),

  /** A five-minute link to the commitments the person sees, as a spreadsheet: the team all of them, a guest their own side. */
  commitmentsExportLink: orgProcedure.input(z.object({ projectId: z.uuid(), language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ sees: boolean; role: string | null }>(sql`select app.sees_plan(${input.projectId}) as sees, app.project_role(${input.projectId})::text as role`)
      ).rows[0];
      if (!row || (!row.sees && row.role !== 'client_rep' && row.role !== 'vendor_rep')) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      return { url: signLink(ctx.config.FILE_SIGNING_SECRET, commitmentsExportPath(input.projectId), { l: input.language }, { userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),

  /** What importing the plan read from a file would do to this project, before anything is written. */
  previewImport: orgProcedure.input(z.object({ projectId: z.uuid(), plan: importPlanSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const data = await planFor(tx, input.projectId, ctx.userId);
      return previewImport(checked(input.plan), data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY));
    }),
  ),

  /**
   * Reads rows pasted from a spreadsheet into the Project plan (UX-60) and what adding them after the
   * task `afterTaskId` (or the plan's last task) would do, before anything is written. Nothing pasted
   * is kept: the app sends the plan back to applyImport when the manager adds the rows.
   */
  readPaste: orgProcedure
    .input(z.object({ projectId: z.uuid(), text: z.string().max(MAX_PASTE_CHARS), afterTaskId: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const data = await planFor(tx, input.projectId, ctx.userId);
        if (input.afterTaskId && !data.tasks.some((t) => t.id === input.afterTaskId)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const read = readPastedPlan(input.text, calendarOf(data.project), data.people.map((p) => p.name));
        if (!read.ok) return { ok: false as const, error: read.error };
        const preview = previewImport(read.plan, data, todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY), input.afterTaskId);
        return { ok: true as const, plan: read.plan, preview };
      }),
    ),

  /**
   * Adds the plan read from a file after the plan's last task, or rows pasted right after the task
   * `afterTaskId` at its level, with its links and the people found in the team, in one change.
   * Returns the new tasks and their versions, so the app can undo it.
   */
  applyImport: orgProcedure.input(z.object({ projectId: z.uuid(), plan: importPlanSchema, afterTaskId: z.uuid().nullable().optional() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const data = await planFor(tx, input.projectId, ctx.userId);
      const plan = checked(input.plan);
      const today = todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY);
      const projectStart = data.project.starts_on ?? today;
      const resolved = resolveImport(plan, data, projectStart, today);
      const anchor = input.afterTaskId ? data.tasks.find((t) => t.id === input.afterTaskId) : undefined;
      if (input.afterTaskId && !anchor) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const parentId = anchor?.parent_id ?? null;
      let after: number | null;
      if (anchor) {
        // Make room right after the task: the tasks below it at its level move down past the new
        // ones. Their versions stay, since nothing the person decided about them changed.
        const tops = resolved.rows.filter((r) => r.parent === null).length;
        await tx.execute(sql`update plan_task set position = position + ${(tops + 1) * POSITION_GAP}
                             where project_id = ${input.projectId} and parent_id is not distinct from ${parentId}::uuid and position > ${anchor.position}`);
        after = anchor.position;
      } else {
        after =
          (
            await tx.execute<{ max: number | null }>(sql`select max(position) as max from plan_task where project_id = ${input.projectId} and parent_id is null`)
          ).rows[0]?.max ?? null;
      }
      const positions = importPositions(resolved.rows, after);
      const ids = (
        await tx.execute<{ id: string }>(sql`select app.uuidv7() as id from generate_series(1, ${resolved.rows.length}::int) order by 1`)
      ).rows.map((r) => r.id);
      const indexed = resolved.rows.map((row, i) => ({ row, i }));
      // Summary tasks come before their tasks, so each parent exists by the time its rows go in.
      for (const part of chunks(indexed)) {
        await tx.execute(sql`insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, mode, manual_start, constraint_type, constraint_date,
                                                   deadline, percent_complete, status, notes, created_by)
                             values ${sql.join(
                               part.map(
                                 ({ row, i }) =>
                                   sql`(${ids[i]}, ${ctx.orgId}, ${input.projectId}, ${row.parent === null ? parentId : ids[row.parent]}, ${positions[i]}, ${row.name}, ${row.duration},
                                        ${row.mode}, ${row.manualStart}, ${row.constraintType}, ${row.constraintDate}, ${row.deadline}, ${row.percent}, ${row.status},
                                        ${row.notes}, ${ctx.userId})`,
                               ),
                               sql`, `,
                             )}`);
      }
      for (const part of chunks(resolved.links)) {
        await tx.execute(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
                             values ${sql.join(
                               part.map((l) => sql`(app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${ids[l.from]}, ${ids[l.to]}, ${l.type}, ${l.lag}, ${l.lagUnit})`),
                               sql`, `,
                             )}`);
      }
      const assignments = resolved.rows.flatMap((row, i) => row.assignees.map((a) => ({ taskId: ids[i]!, ...a })));
      for (const part of chunks(assignments)) {
        await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id, allocation)
                             values ${sql.join(
                               part.map((a) => sql`(app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${a.taskId}, ${a.personId}, ${a.allocation})`),
                               sql`, `,
                             )}`);
      }
      const versions = (
        await tx.execute<{ id: string; version: number }>(sql`select id, version from plan_task where id = any(${sql.param(ids)}::uuid[])`)
      ).rows;
      const byId = new Map(versions.map((v) => [v.id, v.version]));
      return { imported: ids.length, tasks: ids.map((id) => ({ taskId: id, version: byId.get(id) ?? 1 })) };
    }),
  ),

  /**
   * Takes an import back out, for its undo: only while nobody has changed, commented on or linked
   * to the imported tasks since, so undoing never loses someone else's work.
   */
  undoImport: orgProcedure
    .input(z.object({ projectId: z.uuid(), tasks: z.array(z.object({ taskId: z.uuid(), version: z.number().int() })).min(1).max(2000) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const ids = input.tasks.map((t) => t.taskId);
        const rows = (
          await tx.execute<{ id: string; version: number }>(
            sql`select id, version from plan_task where project_id = ${input.projectId} and id = any(${sql.param(ids)}::uuid[])`,
          )
        ).rows;
        const seen = new Map(rows.map((r) => [r.id, r.version]));
        const unchanged = input.tasks.every((t) => seen.get(t.taskId) === t.version);
        const touched = (
          await tx.execute<{ touched: boolean }>(sql`select
              exists (select 1 from plan_task where parent_id = any(${sql.param(ids)}::uuid[]) and not (id = any(${sql.param(ids)}::uuid[])))
              or exists (select 1 from task_link where (predecessor_id = any(${sql.param(ids)}::uuid[])) <> (successor_id = any(${sql.param(ids)}::uuid[])))
              or exists (select 1 from task_comment where task_id = any(${sql.param(ids)}::uuid[])) as touched`)
        ).rows[0]?.touched;
        if (!unchanged || touched) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        await tx.execute(sql`delete from plan_task where project_id = ${input.projectId} and id = any(${sql.param(ids)}::uuid[])`);
        return { removed: ids.length };
      }),
    ),
});
