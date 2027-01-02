/**
 * The contract's own day behind a due date of the Schedule. A clause that says "ready by 15 May", a Saturday, is kept in the
 * Schedule as Thursday 13 May, the last working day before it, and lateness is counted from there: so whoever reads the date
 * is told both (docs/living-plans.md 4.4). The day is read from the clause that the due date names, and never guessed.
 */
import { sql, type Tx } from '@almodeer/db';
import { addCalendarDays, clauseRow, dayOffBehind, isClauseOf, namesClause, type DayOff, type WorkCalendar } from '@almodeer/domain';
import { datesRead } from '../reading/openDates';

/** A due date of the Schedule, and the clause it was entered with: "Annex B, B.5". */
export interface DatedBy {
  id: string;
  deadline: string | null;
  deadlineSource: string | null;
}

/** The clauses that these name ("Annex B, B.5"), of those in the contract and its annexes that this reader may read; `as`, that a sponsor may. */
export async function clausesNamed(tx: Tx, projectId: string, sources: readonly string[], as?: 'sponsor'): Promise<{ clause: string; text: string; document_id: string }[]> {
  return (
    await tx.execute<{ clause: string; text: string; document_id: string }>(
      sql`select p.clause_ref as clause, p.text, p.document_id from passage p join source_document d on d.id = p.document_id
          where d.project_id = ${projectId} and d.kind in ('contract', 'annex')${as ? sql` and ${as}::project_role = any (d.shared_with_roles)` : sql``} and p.clause_ref = any(${sql.param(sources.map((s) => s.trim().split(/\s+/).at(-1)!))}::text[])`,
    )
  ).rows;
}

/** Those of these ("Clause 4.4", "Annex B, M2") that this reader can read in the contract or an annex. */
export async function clausesRead(tx: Tx, projectId: string, sources: readonly string[]): Promise<Set<string>> {
  const rows = sources.flatMap((s) => clauseRow(s) ?? []);
  const clauses = await clausesNamed(tx, projectId, sources);
  if (rows.length)
    clauses.push(
      ...(
        await tx.execute<{ clause: string; text: string; document_id: string }>(
          sql`select p.clause_ref as clause, p.text, p.document_id from passage p join source_document d on d.id = p.document_id
              where d.project_id = ${projectId} and d.kind in ('contract', 'annex') and p.clause_ref is not null
                and exists (select 1 from unnest(${sql.param(rows)}::text[]) as r(label) where strpos(p.text, r.label) > 0)`,
        )
      ).rows,
    );
  return new Set(sources.filter((source) => clauses.some((c) => isClauseOf(source, c))));
}

/** Whether a date can have a day off to be said with it: only a day off itself does, or a day with one after it. */
export const nearDayOff = (due: string, cal: WorkCalendar): boolean => !cal.isWorkday(due) || !cal.isWorkday(addCalendarDays(due, 1));

/** The day off behind each due date that stands for one, or is one, by its task, from the clauses this reader may read; `as`, from those a sponsor may. */
export async function daysOff(tx: Tx, projectId: string, tasks: readonly DatedBy[], cal: WorkCalendar, as?: 'sponsor'): Promise<Map<string, DayOff>> {
  // Only a clause that is named can be read.
  const asked = tasks.flatMap((t) => (t.deadline && t.deadlineSource && nearDayOff(t.deadline, cal) ? [{ id: t.id, due: t.deadline, source: t.deadlineSource }] : []));
  if (!asked.length) return new Map();
  const clauses = await clausesNamed(tx, projectId, asked.map((a) => a.source), as);
  const read = await datesRead(tx, projectId, clauses);
  return new Map(
    asked.flatMap(({ id, due, source }): [string, DayOff][] => {
      const off = dayOffBehind(due, clauses.flatMap((c, i) => (namesClause(source, c.clause) ? read[i]!.flatMap((d) => d.on ?? []) : [])), cal);
      return off ? [[id, off]] : [];
    }),
  );
}
