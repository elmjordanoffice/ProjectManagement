/**
 * The internal cost budget's lines and costs (docs/spaces-and-registers.md section 6.10; migration
 * 0021): what each line may spend, the Schedule task whose progress counts as its work done, and the
 * costs typed against it. The managers' alone: everyone else is refused, the sponsor included, whose
 * totals come in step 3c. A line is a phase, a role or a supplier, and a cost names no person.
 * Amounts are whole minor units of the project's currency, carried as decimal strings so none is
 * rounded. The page adds what code computes from them: each line's work done by the Schedule's
 * progress, the totals, and the finance imports, each undone as one change.
 */
import {
  COST_COLUMNS,
  isIsoDate,
  mappingComplete,
  planCostImport,
  readCostRows,
  type BudgetLineView,
  type CostMapping,
  type CostSource,
  type CostView,
  type RowChoice,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { readApart, runReading } from '../apart';
import { financeBytes, financeFileInput, type FinanceFile } from '../budget/import';
import { loadBudget } from '../budget/load';
import { todayOf } from '../living/load';
import { projectDaySql } from '../plan/clock';
import { REGISTER_FORMATS, signRegisterLink } from '../money/links';
import { readBudgetSummary } from './status';

const projectInput = z.object({ projectId: z.uuid() });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const words = (max: number) => z.string().trim().min(1).max(max).nullable();
const planned = z.string().regex(/^\d{1,15}$/);
/** A cost, or a credit when negative; never zero. */
const amount = z.string().regex(/^-?[1-9]\d{0,14}$/);
const lineInput = z.object({ name: z.string().trim().min(1).max(200), category: words(100), role: words(200), plannedMinor: planned, taskId: z.uuid().nullable() });
const costInput = z.object({ lineId: z.uuid(), amountMinor: amount, incurredOn: isoDate, description: z.string().trim().min(1).max(500), reference: words(100) });

const mappingInput = z.object(Object.fromEntries(COST_COLUMNS.map((c) => [c, z.number().int().min(0).max(199).optional()])) as Record<(typeof COST_COLUMNS)[number], z.ZodOptional<z.ZodNumber>>);
const choiceInput = z.union([z.literal('leave'), z.object({ lineId: z.uuid() })]);
const importInput = projectInput.extend({ file: financeFileInput, mapping: mappingInput });

/** The finance file's rows read through the mapping and matched to the project's lines. */
async function readImport(tx: Tx, ctx: { files: Parameters<typeof financeBytes>[0]; orgId: string; today: string }, projectId: string, file: FinanceFile, mapping: CostMapping) {
  const sheet = await readApart('finance', await financeBytes(ctx.files, ctx.orgId, file));
  if (!sheet.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: sheet.error });
  if (!mappingComplete(mapping, sheet.headings.length)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'mapping' });
  const budget = await loadBudget(tx, projectId, ctx.today);
  const rows = readCostRows(sheet.rows, mapping, budget.digits, budget.lines, ctx.today);
  return { sheet, budget, rows };
}

/** What was spent was spent by today: a cost of a day that hasn't come would count as spent. */
async function costDayHasCome(tx: Tx, projectId: string, on: string, today: string | undefined): Promise<void> {
  if (on > (await todayOf(tx, projectId, today))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'dateInFuture' });
}

async function projectOf(tx: Tx, table: 'budget_line' | 'cost_entry', id: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from ${sql.identifier(table)} where id = ${id}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row.project_id;
}

export const budgetRouter = router({
  /**
   * Plan → Budget: the lines with their spent and their work done by the Schedule's progress, the
   * costs, the finance imports, the totals and the tasks a line may count. The managers only.
   */
  page: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return loadBudget(tx, input.projectId, await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY));
    }),
  ),

  /**
   * The forecast to completion (docs/reports-and-sponsor.md section 7): the budget's totals from
   * `app.budget_summary`, with what the rest would cost as budgeted and at the rate so far. Plan →
   * Budget is the managers' page, so only they are answered here; the sponsor reads the same totals
   * on their home.
   */
  forecast: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return readBudgetSummary(tx, input.projectId);
    }),
  ),

  /**
   * The finance file's rows as the import would read them through this mapping: each with its date,
   * line, description and amount, the line its name matches, and why a row cannot be kept as it is.
   * Says when the same file was imported before. Nothing is written.
   */
  importPreview: orgProcedure.input(importInput).query(({ ctx, input }) =>
    runReading(ctx, async (tx) => {
      await requireManager(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const { sheet, rows } = await readImport(tx, { files: ctx.files, orgId: ctx.orgId, today }, input.projectId, input.file, input.mapping);
      const before = (
        await tx.execute<{ imported_on: string; name: string }>(
          sql`select ${projectDaySql('i.imported_at', today)} as imported_on, u.name
              from cost_import i join app_user u on u.id = i.imported_by join project p on p.id = i.project_id
              where i.project_id = ${input.projectId} and i.sha256 = ${input.file.sha256} order by i.imported_at desc limit 1`,
        )
      ).rows[0];
      return {
        headings: sheet.headings,
        rows: rows.map((r) => ({ ...r, amountMinor: r.amountMinor === null ? null : r.amountMinor.toString() })),
        alreadyImported: before ? { on: before.imported_on, by: before.name } : null,
      };
    }),
  ),

  /**
   * Applies the import as one change: one finance import and a cost for each row kept. Every row
   * that matches no line must have been given a line or left out; a row the import cannot read is
   * left out. Keeps the count of rows read and rows kept.
   */
  importApply: orgProcedure.input(importInput.extend({ choices: z.record(z.string().regex(/^\d{1,5}$/), choiceInput) })).mutation(({ ctx, input }) =>
    runReading(ctx, async (tx) => {
      await requireManager(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const { budget, rows } = await readImport(tx, { files: ctx.files, orgId: ctx.orgId, today }, input.projectId, input.file, input.mapping);
      const choices = Object.fromEntries(Object.entries(input.choices).map(([k, v]) => [Number(k), v as RowChoice]));
      const plan = planCostImport(rows, choices, new Set(budget.lines.map((l) => l.id)));
      if (plan.undecided.length > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'undecided' });
      const created = (
        await tx.execute<{ id: string }>(
          sql`insert into cost_import (id, org_id, project_id, file_key, sha256, file_name, mapping, rows_read, rows_kept, imported_by)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.file.key}, ${input.file.sha256}, ${input.file.name}, ${JSON.stringify(input.mapping)}::jsonb,
                      ${plan.rowsRead}, ${plan.keep.length}, app.user_id())
              returning id`,
        )
      ).rows[0]!;
      for (const [i, row] of plan.keep.entries()) {
        // Each a millisecond after the one before, so the costs list in the file's order.
        await tx.execute(
          sql`insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, reference, source, import_id, created_by, created_at)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${row.lineId}, ${row.amountMinor.toString()}::bigint, ${row.on}, ${row.description}, ${row.reference},
                      'import', ${created.id}, app.user_id(), now() + ${i} * interval '1 millisecond')`,
        );
      }
      return { id: created.id, rowsRead: plan.rowsRead, rowsKept: plan.keep.length };
    }),
  ),

  /** Undoes a finance import as one change: the import goes, and every cost it brought with it. */
  undoImport: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<{ project_id: string; file_key: string }>(sql`select project_id, file_key from cost_import where id = ${input.id}`)).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, row.project_id);
      await tx.execute(sql`delete from cost_import where id = ${input.id}`);
      await tx.execute(sql`select app.let_file_go(${row.file_key})`);
      return { ok: true as const };
    }),
  ),

  /** A five-minute link to the budget in Excel, Word or PDF, in English or Arabic. The managers only (section 14). */
  exportLink: orgProcedure.input(projectInput.extend({ format: z.enum(REGISTER_FORMATS), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return { url: signRegisterLink(ctx.config.FILE_SIGNING_SECRET, { projectId: input.projectId, register: 'budget', format: input.format, language: input.language, userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),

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
      await costDayHasCome(tx, input.projectId, c.incurredOn, ctx.config.ALMODEER_TODAY);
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
      const projectId = await projectOf(tx, 'cost_entry', input.id);
      await requireManager(tx, projectId);
      const c = input.cost;
      await costDayHasCome(tx, projectId, c.incurredOn, ctx.config.ALMODEER_TODAY);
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
