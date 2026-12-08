/**
 * The internal cost budget's lines and costs (docs/spaces-and-registers.md section 6.10; migration
 * 0021): what each line may spend, the Schedule task whose progress counts as its work done, and the
 * costs typed against it. The managers' alone: everyone else is refused, the sponsor included, whose
 * totals come in step 3c. A line is a phase, a role or a supplier, and a cost names no person.
 * Amounts are whole minor units of the project's currency, carried as decimal strings so none is
 * rounded. Work done, the finance import and its undo are built on these by a later part of step 3b.
 */
import { isIsoDate, type BudgetLineView, type CostSource, type CostView } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const words = (max: number) => z.string().trim().min(1).max(max).nullable();
const planned = z.string().regex(/^\d{1,15}$/);
/** A cost, or a credit when negative; never zero. */
const amount = z.string().regex(/^-?[1-9]\d{0,14}$/);
const lineInput = z.object({ name: z.string().trim().min(1).max(200), category: words(100), role: words(200), plannedMinor: planned, taskId: z.uuid().nullable() });
const costInput = z.object({ lineId: z.uuid(), amountMinor: amount, incurredOn: isoDate, description: z.string().trim().min(1).max(500), reference: words(100) });

async function projectOf(tx: Tx, table: 'budget_line' | 'cost_entry', id: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from ${sql.identifier(table)} where id = ${id}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row.project_id;
}

export const budgetRouter = router({
  /** The lines with what each has spent so far, and every cost, newest first. The managers only. */
  lines: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const lines = (
        await tx.execute<{ id: string; name: string; category: string | null; role: string | null; planned_minor: string; spent_minor: string; task_id: string | null; task_name: string | null; version: number }>(
          sql`select b.id, b.name, b.category, b.role, b.planned_minor::text, coalesce((select sum(c.amount_minor) from cost_entry c where c.line_id = b.id), 0)::text as spent_minor,
                     b.task_id, t.name as task_name, b.version
              from budget_line b left join plan_task t on t.id = b.task_id
              where b.project_id = ${input.projectId} order by b.created_at, b.name`,
        )
      ).rows;
      const costs = (
        await tx.execute<{ id: string; line_id: string; amount_minor: string; incurred_on: string; description: string; reference: string | null; source: CostSource; import_id: string | null; typed_by: string | null; version: number }>(
          sql`select c.id, c.line_id, c.amount_minor::text, c.incurred_on::text, c.description, c.reference, c.source, c.import_id,
                     case when c.source = 'typed' then u.name end as typed_by, c.version
              from cost_entry c left join app_user u on u.id = c.created_by
              where c.project_id = ${input.projectId} order by c.incurred_on desc, c.created_at desc, c.id`,
        )
      ).rows;
      return {
        lines: lines.map(
          (l): BudgetLineView => ({
            id: l.id,
            name: l.name,
            category: l.category,
            role: l.role,
            plannedMinor: l.planned_minor,
            spentMinor: l.spent_minor,
            taskId: l.task_id,
            taskName: l.task_name,
            version: l.version,
          }),
        ),
        costs: costs.map(
          (c): CostView => ({
            id: c.id,
            lineId: c.line_id,
            amountMinor: c.amount_minor,
            incurredOn: c.incurred_on,
            description: c.description,
            reference: c.reference,
            source: c.source,
            importId: c.import_id,
            typedBy: c.typed_by,
            version: c.version,
          }),
        ),
      };
    }),
  ),

  /** A manager adds a line. No two lines read alike, ignoring case and spacing, and no task is counted by two lines. */
  addLine: orgProcedure.input(projectInput.extend({ line: lineInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const l = input.line;
      return (
        await tx.execute<{ id: string; version: number }>(
          sql`insert into budget_line (id, org_id, project_id, name, category, role, planned_minor, task_id, origin, created_by)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${l.name}, ${l.category}, ${l.role}, ${l.plannedMinor}::bigint, ${l.taskId}, 'typed', app.user_id())
              returning id, version`,
        )
      ).rows[0]!;
    }),
  ),

  updateLine: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int(), line: lineInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await projectOf(tx, 'budget_line', input.id));
      const l = input.line;
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update budget_line set name = ${l.name}, category = ${l.category}, role = ${l.role}, planned_minor = ${l.plannedMinor}::bigint, task_id = ${l.taskId}
              where id = ${input.id} and version = ${input.version} returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'budget_line', input.id) };
    }),
  ),

  /** Removes a line that has no costs; a line with costs is refused. */
  removeLine: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await projectOf(tx, 'budget_line', input.id));
      const rows = (await tx.execute<{ version: number }>(sql`delete from budget_line where id = ${input.id} and version = ${input.version} returning version`)).rows;
      await expectUpdated(tx, rows, 'budget_line', input.id);
      return { ok: true as const };
    }),
  ),

  /** A manager types a cost on a line of the same project. */
  addCost: orgProcedure.input(projectInput.extend({ cost: costInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const c = input.cost;
      return (
        await tx.execute<{ id: string; version: number }>(
          sql`insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, reference, source, created_by)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${c.lineId}, ${c.amountMinor}::bigint, ${c.incurredOn}, ${c.description}, ${c.reference}, 'typed', app.user_id())
              returning id, version`,
        )
      ).rows[0]!;
    }),
  ),

  updateCost: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int(), cost: costInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await projectOf(tx, 'cost_entry', input.id));
      const c = input.cost;
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update cost_entry set line_id = ${c.lineId}, amount_minor = ${c.amountMinor}::bigint, incurred_on = ${c.incurredOn}, description = ${c.description}, reference = ${c.reference}
              where id = ${input.id} and version = ${input.version} and source = 'typed' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'cost_entry', input.id) };
    }),
  ),

  /** Removes a typed cost. An imported cost goes only with its import, undone as one change. */
  removeCost: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await projectOf(tx, 'cost_entry', input.id));
      const rows = (
        await tx.execute<{ version: number }>(sql`delete from cost_entry where id = ${input.id} and version = ${input.version} and source = 'typed' returning version`)
      ).rows;
      await expectUpdated(tx, rows, 'cost_entry', input.id);
      return { ok: true as const };
    }),
  ),
});
