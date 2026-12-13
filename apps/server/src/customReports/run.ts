/**
 * Running a custom report (docs/reports-and-sponsor.md section 12.11, steps 3 and 4): a description
 * validated against the catalogue, then run from fixed query parts under the reader's own row-level
 * security. Reports → Custom runs it for whoever opens it; a report that holds a saved custom report as
 * a block runs it for whoever composes the report, under their access (section 12.3).
 */
import { TRPCError } from '@trpc/server';
import { sql, type Tx } from '@almodeer/db';
import { currencyDigits, fixedValues, ReportQueryDraftSchema, runReport, validateQuery, type Refusal, type ReportQuery, type ReportResult, type Weekday } from '@almodeer/domain';
import { todayOf } from '../living/load';
import { registerRole } from '../registers/load';
import { loadFacts, type Reader, type ReaderContext } from './facts';
import { worksInSprints } from '../sprintRecords/load';

/** The result of running a description: refused, in code's terms, or the figures with the names of the records they group by. */
export type RunOutcome =
  | { ok: false; refusals: Refusal[]; outdated: boolean }
  | { ok: true; query: ReportQuery; result: ReportResult; names: Record<string, string>; partial: boolean; currency: string; digits: number };

/** Who may run custom reports: our side of the project. Anyone else is refused. */
export async function readerOf(tx: Tx, projectId: string): Promise<Reader> {
  const role = await registerRole(tx, projectId);
  if (!role) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  return role;
}

export async function readerContext(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<ReaderContext & { currency: string }> {
  const role = await readerOf(tx, projectId);
  const today = await todayOf(tx, projectId, pinned);
  const project = (await tx.execute<{ working_weekdays: number[]; currency: string }>(sql`select working_weekdays, currency from project where id = ${projectId}`)).rows[0]!;
  const weekStartsOn = ([...project.working_weekdays].sort((a, b) => a - b)[0] ?? 0) as Weekday;
  return { projectId, userId, role, today, weekStartsOn, currency: project.currency.trim() };
}

/**
 * Validates a description against the catalogue, and the values its fixed filters hold, then runs it
 * as the reader. A saved description the catalogue can no longer read is `outdated`.
 */
export async function runDraft(tx: Tx, ctx: ReaderContext & { currency: string }, raw: unknown): Promise<RunOutcome> {
  const parsed = ReportQueryDraftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, refusals: [], outdated: true };
  const draft = parsed.data;
  const baselineSaved = (await tx.execute<{ saved: boolean }>(sql`select exists (select 1 from plan_baseline where project_id = ${ctx.projectId}) as saved`)).rows[0]!.saved;
  const valid = validateQuery(draft, { baselineSaved, sprints: await worksInSprints(tx, ctx.projectId) });
  if (!valid.ok) return { ok: false, refusals: valid.refusals, outdated: false };
  const unknown: Refusal[] = valid.query.filters.flatMap((f) => {
    const fixed = fixedValues(f.name, valid.query.measures);
    return fixed ? f.values.filter((v) => !fixed.includes(v)).map((name) => ({ kind: 'unknown' as const, name })) : [];
  });
  if (unknown.length > 0) return { ok: false, refusals: unknown, outdated: false };
  const { facts, names } = await loadFacts(tx, ctx, valid.query);
  const result = runReport(valid.query, facts, { today: ctx.today, weekStartsOn: ctx.weekStartsOn, names });
  return {
    ok: true,
    query: valid.query,
    result,
    names: Object.fromEntries(names),
    partial: ctx.role !== 'manager',
    currency: ctx.currency,
    digits: currencyDigits(ctx.currency),
  };
}

/** A saved custom report of the project run for the reader, with its name; null when there is none or it no longer runs. */
export async function runSaved(tx: Tx, projectId: string, userId: string, pinned: string | undefined, savedId: string): Promise<{ name: string; run: Extract<RunOutcome, { ok: true }> } | null> {
  const saved = (await tx.execute<{ name: string; query: unknown }>(sql`select name, query from saved_report where id = ${savedId} and project_id = ${projectId}`)).rows[0];
  if (!saved) return null;
  const run = await runDraft(tx, await readerContext(tx, projectId, userId, pinned), saved.query);
  return run.ok ? { name: saved.name, run } : null;
}
