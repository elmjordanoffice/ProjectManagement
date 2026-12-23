/**
 * The budget as the managers read it (docs/spaces-and-registers.md section 6.10): the lines with
 * what each has spent and what its work done is worth by the budget, the costs, the finance imports,
 * and the budget's totals. Work done comes from the Schedule's own progress through
 * packages/domain/src/budget.ts; no figure is stored. Read under the caller's row-level security,
 * which gives the lines, costs and imports to the managers only.
 */
import { budgetFigures, budgetTasksWithSprints, currencyDigits, type BudgetLineView, type CostSource, type CostView, type EstimateMode } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { projectDaySql } from '../plan/clock';

export interface BudgetLinePage extends BudgetLineView {
  earnedMinor: string;
  /** Work done as a percent from 0 to 100. */
  percent: number;
  overMinor: string;
  /** Whether the line counts every task no other line counts. */
  countsRest: boolean;
}

export interface CostPage extends CostView {
  /** The finance file it came from, by name, for an imported cost. */
  importName: string | null;
}

export interface ImportView {
  id: string;
  fileName: string;
  rowsRead: number;
  rowsKept: number;
  importedBy: string;
  /** The day it was imported, in the project's time zone. */
  importedOn: string;
  totalMinor: string;
}

export interface BudgetPage {
  currency: string;
  digits: number;
  plannedMinor: string;
  spentMinor: string;
  earnedMinor: string;
  overLines: number;
  lines: BudgetLinePage[];
  costs: CostPage[];
  imports: ImportView[];
  /** The Schedule's tasks a line may count, in outline order: phases first in each branch. */
  tasks: { id: string; name: string; level: number; summary: boolean }[];
}

export async function loadBudget(tx: Tx, projectId: string, today: string): Promise<BudgetPage> {
  const project = (await tx.execute<{ currency: string }>(sql`select currency from project where id = ${projectId}`)).rows[0];
  const currency = project?.currency.trim() ?? 'SAR';
  const digits = currencyDigits(currency);
  const lines = (
    await tx.execute<{ id: string; name: string; category: string | null; role: string | null; planned_minor: string; spent_minor: string; task_id: string | null; task_name: string | null; version: number }>(
      sql`select b.id, b.name, b.category, b.role, b.planned_minor::text, coalesce((select sum(c.amount_minor) from cost_entry c where c.line_id = b.id), 0)::text as spent_minor,
                 b.task_id, t.name as task_name, b.version
          from budget_line b left join plan_task t on t.id = b.task_id
          where b.project_id = ${projectId} order by b.created_at, b.name`,
    )
  ).rows;
  const costs = (
    await tx.execute<{
      id: string;
      line_id: string;
      amount_minor: string;
      incurred_on: string;
      description: string;
      reference: string | null;
      source: CostSource;
      import_id: string | null;
      import_name: string | null;
      typed_by: string | null;
      version: number;
    }>(
      sql`select c.id, c.line_id, c.amount_minor::text, c.incurred_on::text, c.description, c.reference, c.source, c.import_id, i.file_name as import_name,
                 case when c.source = 'typed' then u.name end as typed_by, c.version
          from cost_entry c left join app_user u on u.id = c.created_by left join cost_import i on i.id = c.import_id
          where c.project_id = ${projectId} order by c.incurred_on desc, c.created_at desc, c.id`,
    )
  ).rows;
  const imports = (
    await tx.execute<{ id: string; file_name: string; rows_read: number; rows_kept: number; imported_by: string; imported_on: string; total: string }>(
      sql`select i.id, i.file_name, i.rows_read, i.rows_kept, u.name as imported_by,
                 ${projectDaySql('i.imported_at', today)} as imported_on,
                 coalesce((select sum(c.amount_minor) from cost_entry c where c.import_id = i.id), 0)::text as total
          from cost_import i join app_user u on u.id = i.imported_by join project p on p.id = i.project_id
          where i.project_id = ${projectId} order by i.imported_at desc, i.id`,
    )
  ).rows;
  const tasks = (
    await tx.execute<{ id: string; parent_id: string | null; name: string; duration: number; percent_complete: number; position: number; in_sprints: boolean; epic: boolean; estimate: string | null; done: boolean }>(
      sql`select id, parent_id, name, duration, percent_complete, position, in_sprints, kind = 'epic' as epic, estimate::text, status = 'done' as done
          from plan_task where project_id = ${projectId} order by position, created_at`,
    )
  ).rows;
  // A phase that runs in sprints earns at its points done of its scope (docs/delivery-and-agile.md section 17.9).
  const estimates = (await tx.execute<{ estimates: EstimateMode }>(sql`select estimates from agile_setup where project_id = ${projectId}`)).rows[0]?.estimates ?? 'points';

  const figures = budgetFigures(
    lines.map((l) => ({ id: l.id, plannedMinor: BigInt(l.planned_minor), taskId: l.task_id, spentMinor: BigInt(l.spent_minor) })),
    budgetTasksWithSprints(
      tasks.map((t) => ({ id: t.id, parentId: t.parent_id, duration: t.duration, percentComplete: t.percent_complete, inSprints: t.in_sprints, epic: t.epic, estimateTenths: t.estimate === null ? null : Math.round(Number(t.estimate) * 10), done: t.done })),
      estimates,
    ),
  );
  const byLine = new Map(figures.lines.map((f) => [f.lineId, f]));
  const known = new Set(tasks.map((t) => t.id));

  // The outline in order, so the line form lists phases with their tasks beneath.
  const children = new Map<string | null, typeof tasks>();
  for (const t of tasks) {
    const parent = t.parent_id && known.has(t.parent_id) ? t.parent_id : null;
    const list = children.get(parent) ?? [];
    list.push(t);
    children.set(parent, list);
  }
  const outline: BudgetPage['tasks'] = [];
  const walk = (parent: string | null, level: number) => {
    for (const t of children.get(parent) ?? []) {
      outline.push({ id: t.id, name: t.name, level, summary: children.has(t.id) });
      walk(t.id, level + 1);
    }
  };
  walk(null, 1);

  return {
    currency,
    digits,
    plannedMinor: figures.plannedMinor.toString(),
    spentMinor: figures.spentMinor.toString(),
    earnedMinor: figures.earnedMinor.toString(),
    overLines: figures.overLines.length,
    lines: lines.map((l): BudgetLinePage => {
      const f = byLine.get(l.id)!;
      return {
        id: l.id,
        name: l.name,
        category: l.category,
        role: l.role,
        plannedMinor: l.planned_minor,
        spentMinor: l.spent_minor,
        taskId: l.task_id,
        taskName: l.task_name,
        version: l.version,
        earnedMinor: f.earnedMinor.toString(),
        percent: f.percent,
        overMinor: f.overMinor.toString(),
        countsRest: !l.task_id || !known.has(l.task_id),
      };
    }),
    costs: costs.map(
      (c): CostPage => ({
        id: c.id,
        lineId: c.line_id,
        amountMinor: c.amount_minor,
        incurredOn: c.incurred_on,
        description: c.description,
        reference: c.reference,
        source: c.source,
        importId: c.import_id,
        importName: c.import_name,
        typedBy: c.typed_by,
        version: c.version,
      }),
    ),
    imports: imports.map((i) => ({
      id: i.id,
      fileName: i.file_name,
      rowsRead: i.rows_read,
      rowsKept: i.rows_kept,
      importedBy: i.imported_by,
      importedOn: i.imported_on,
      totalMinor: i.total,
    })),
    tasks: outline,
  };
}
