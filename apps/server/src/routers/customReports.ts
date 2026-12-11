/**
 * Custom reports in words (docs/reports-and-sponsor.md section 12.11; decision E19). The project
 * manager and co-manager ask in words, which Deputy's custom_report_query job turns into a query
 * description from the fixed catalogue, or choose the measures, groupings, filters and period in a
 * form, which works with Deputy off. Code validates every description against the catalogue and runs
 * it from fixed query parts under the reader's own row-level security, never as a free-form query.
 * The managers save, rename and remove saved reports; everyone on our side of the project (managers,
 * team members, sponsors) opens them, and each sees the result under their own access. Clients,
 * vendors, observers and the organisation's leaders without a project role are refused.
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { FIXTURE_MODEL } from '@almodeer/ai';
import { sql, type Tx } from '@almodeer/db';
import {
  CATALOGUE_VERSION,
  fixedValues,
  ReportQueryDraftSchema,
  runReport,
  validateQuery,
  type Refusal,
  type ReportQuery,
  type ReportQueryDraft,
  type ReportResult,
  type Weekday,
} from '@almodeer/domain';
import { currencyDigits } from '@almodeer/domain';
import { expectUpdated, requireManager } from '../access';
import { askQuestion, QUESTION_LIMIT } from '../customReports/jobs';
import { loadFacts, phasesOf, readParties, type PartyView, type Reader, type ReaderContext } from '../customReports/facts';
import { todayOf } from '../living/load';
import { readPlan } from '../plan/snapshot';
import { registerRole } from '../registers/load';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const nameInput = z.string().trim().min(1).max(200);

/** The result of running a description: refused, in code's terms, or the figures with the names of the records they group by. */
export type RunOutcome =
  | { ok: false; refusals: Refusal[]; outdated: boolean }
  | { ok: true; query: ReportQuery; result: ReportResult; names: Record<string, string>; partial: boolean; currency: string; digits: number };

/** Who may run custom reports: our side of the project. Anyone else is refused. */
async function readerOf(tx: Tx, projectId: string): Promise<Reader> {
  const role = await registerRole(tx, projectId);
  if (!role) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  return role;
}

async function readerContext(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<ReaderContext & { currency: string }> {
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
async function runDraft(tx: Tx, ctx: ReaderContext & { currency: string }, raw: unknown): Promise<RunOutcome> {
  const parsed = ReportQueryDraftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, refusals: [], outdated: true };
  const draft = parsed.data;
  const baselineSaved = (await tx.execute<{ saved: boolean }>(sql`select exists (select 1 from plan_baseline where project_id = ${ctx.projectId}) as saved`)).rows[0]!.saved;
  const valid = validateQuery(draft, { baselineSaved });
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

type SavedRow = { id: string; name: string; request: string | null; query: unknown; catalogue_version: number; owner: string; updated_on: string; version: number; action_id: string | null };

const savedColumns = sql`s.id, s.name, s.request, s.query, s.catalogue_version, u.name as owner, s.version, s.action_id,
  (s.updated_at at time zone p.time_zone)::date::text as updated_on`;

const savedView = (r: SavedRow) => ({
  id: r.id,
  name: r.name,
  request: r.request,
  query: ReportQueryDraftSchema.safeParse(r.query).data ?? null,
  catalogueVersion: r.catalogue_version,
  owner: r.owner,
  version: r.version,
});

/** The answer Deputy's job left, as the app reads it: still working, stopped, or the checked description or refusal. */
type Answer =
  | { state: 'working' }
  | { state: 'failed'; error: string }
  | { state: 'answered'; answer: 'query' | 'refused'; draft: ReportQueryDraft | null; refusals: Refusal[]; kept: number; dropped: number; handWritten: boolean; actionId: string };

export const customReportsRouter = router({
  /**
   * What the form offers the reader: the catalogue's choices for this project (our organisation as
   * one party, then the other parties; the Schedule's phases; the budget lines, for the managers),
   * whether Deputy may be asked, and the project's today.
   */
  catalogue: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const reader = await readerContext(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const manages = reader.role === 'manager';
      const { parties } = await readParties(tx, input.projectId);
      const plan = await readPlan(tx, input.projectId, ctx.userId);
      const tasks = plan?.tasks ?? [];
      const parents = new Set(tasks.map((t) => t.parent_id));
      const { phases } = phasesOf(tasks.map((t) => ({ id: t.id, parentId: t.parent_id, name: t.name, summary: parents.has(t.id) })));
      const budgetLines = manages ? (await tx.execute<{ id: string; name: string }>(sql`select id, name from budget_line where project_id = ${input.projectId} order by created_at, name`)).rows : [];
      return {
        canManage: manages,
        deputy: manages && ctx.ai().available,
        today: reader.today,
        parties: parties satisfies PartyView[],
        phases,
        budgetLines,
        questionLimit: QUESTION_LIMIT,
      };
    }),
  ),

  /** Runs a description under the reader's own access: the managers' unsaved one, or a saved one's again. */
  run: orgProcedure.input(projectInput.extend({ query: z.unknown() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => runDraft(tx, await readerContext(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY), input.query)),
  ),

  /** Asks Deputy to turn a question into a description. The managers ask; the answer is read with `answer`. */
  ask: orgProcedure.input(projectInput.extend({ request: z.string().trim().min(1).max(QUESTION_LIMIT) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      if (!ctx.ai().available) throw new TRPCError({ code: 'BAD_REQUEST', message: 'deputyOff' });
      return { askId: await askQuestion(tx, ctx.orgId, input.projectId, input.request) };
    }),
  ),

  /** What Deputy answered a question, for the manager who asked it. */
  answer: orgProcedure.input(projectInput.extend({ askId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx): Promise<Answer> => {
      await requireManager(tx, input.projectId);
      const job = (await tx.execute<{ status: string; last_error: string | null }>(sql`select status, last_error from job where id = ${input.askId} and kind = 'custom_report_query'`)).rows[0];
      if (!job) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const action = (
        await tx.execute<{ id: string; status: string; error: string | null; kept: number; dropped: number; model: string | null; proposal: { answer: 'query' | 'refused'; draft: unknown; refusals: Refusal[] } | null }>(
          sql`select id, status, error, kept, dropped, model, proposal from assistant_action where job_id = ${input.askId} and project_id = ${input.projectId}`,
        )
      ).rows[0];
      if (!action) return job.status === 'failed' ? { state: 'failed', error: job.last_error ?? 'failed' } : { state: 'working' };
      if (action.status !== 'succeeded' || !action.proposal) return { state: 'failed', error: action.error ?? 'failed' };
      return {
        state: 'answered',
        answer: action.proposal.answer,
        draft: ReportQueryDraftSchema.safeParse(action.proposal.draft).data ?? null,
        refusals: action.proposal.refusals,
        kept: action.kept,
        dropped: action.dropped,
        handWritten: action.model === FIXTURE_MODEL,
        actionId: action.id,
      };
    }),
  ),

  /** The saved reports of the project, for everyone on our side; the managers save, rename and remove them. */
  saved: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await readerOf(tx, input.projectId);
      const rows = (
        await tx.execute<SavedRow>(
          sql`select ${savedColumns} from saved_report s join app_user u on u.id = s.owner_id join project p on p.id = s.project_id
              where s.project_id = ${input.projectId} order by lower(s.name), s.id`,
        )
      ).rows;
      return { canManage: role === 'manager', reports: rows.map(savedView) };
    }),
  ),

  /** A saved report, run again as it is opened, under the reader's own access. */
  open: orgProcedure.input(projectInput.extend({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const reader = await readerContext(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const row = (
        await tx.execute<SavedRow>(
          sql`select ${savedColumns} from saved_report s join app_user u on u.id = s.owner_id join project p on p.id = s.project_id
              where s.id = ${input.id} and s.project_id = ${input.projectId}`,
        )
      ).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { report: savedView(row), canManage: reader.role === 'manager', run: await runDraft(tx, reader, row.query) };
    }),
  ),

  /**
   * Saves a description the catalogue accepts, with its name, the words as typed and the Deputy
   * action that turned them into it, when Deputy did; saving records that action as approved.
   */
  save: orgProcedure
    .input(projectInput.extend({ name: nameInput, request: z.string().trim().min(1).max(QUESTION_LIMIT).nullable(), query: ReportQueryDraftSchema, actionId: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const baselineSaved = (await tx.execute<{ saved: boolean }>(sql`select exists (select 1 from plan_baseline where project_id = ${input.projectId}) as saved`)).rows[0]!.saved;
        const valid = validateQuery(input.query, { baselineSaved });
        if (!valid.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: 'cannotBeMade' });
        const action = input.actionId
          ? ((await tx.execute<{ id: string }>(sql`select id from assistant_action where id = ${input.actionId} and project_id = ${input.projectId} and task = 'custom_report_query' and status = 'succeeded'`)).rows[0] ?? null)
          : null;
        if (input.actionId && !action) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const saved = (
          await tx.execute<{ id: string }>(
            sql`insert into saved_report (id, org_id, project_id, owner_id, name, request, query, catalogue_version, action_id)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, app.user_id(), ${input.name}, ${input.request}, ${JSON.stringify(input.query)}::jsonb, ${CATALOGUE_VERSION}, ${action?.id ?? null})
                returning id`,
          )
        ).rows[0]!;
        if (action) {
          await tx.execute(sql`insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id)
                               select app.uuidv7(), a.org_id, a.project_id, a.id, 'approved'::assistant_event, app.user_id() from assistant_action a
                               where a.id = ${action.id} and not exists (select 1 from assistant_action_event e where e.action_id = a.id)`);
        }
        return { id: saved.id };
      }),
    ),

  rename: orgProcedure.input(projectInput.extend({ id: z.uuid(), name: nameInput, version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update saved_report set name = ${input.name}, updated_at = now() where id = ${input.id} and project_id = ${input.projectId} and version = ${input.version} returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'saved_report', input.id) };
    }),
  ),

  remove: orgProcedure.input(projectInput.extend({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (await tx.execute<{ id: string }>(sql`delete from saved_report where id = ${input.id} and project_id = ${input.projectId} returning id`)).rows;
      if (rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { removed: true };
    }),
  ),
});
