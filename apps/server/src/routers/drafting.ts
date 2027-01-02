/**
 * Drafting the registers (docs/spaces-and-registers.md sections 8 and 15): whether they have started,
 * how Deputy's runs went ("Kept 4, dropped 1", per register), the drafts and proposals waiting for
 * the managers, starting the registers, and keeping them current when a manager opens Today, Plan or
 * Run. Drafts and proposals are the managers' only, so everyone else learns nothing here; so are the
 * counts Today reads beside them, of the entries past their date.
 */
import { FIXTURE_MODEL, type DraftCounts } from '@almodeer/ai';
import { sql } from '@almodeer/db';
import { pastItsDate, type RegisterKind } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { todayOf } from '../living/load';
import { draftRuns, draftsOffered, prepareRegisters, registersStarted, startRegisters } from '../registers/drafting';

const projectInput = z.object({ projectId: z.uuid() });
const languageInput = z.enum(['en', 'ar']);

/** What waits for the managers in each register: drafts to confirm. */
export type DraftsWaiting = {
  risk: number;
  assumption: number;
  issue: number;
  dependency: number;
  lesson: number;
  benefit: number;
  stakeholder: number;
  letter: number;
  message: number;
  check: number;
};

/** The confirmed risks, issues and dependencies past their date (docs/spaces-and-registers.md section 7.2), for Today's row. */
export type PastDate = { risk: number; issue: number; dependency: number };

export const draftingRouter = router({
  /**
   * For the managers: whether the registers have started, Deputy's latest run and how much of each
   * kind it kept and dropped, what waits to be confirmed, and how many risks, issues and dependencies
   * are past their date on the project's today, which Today counts. Anyone else is told nothing.
   */
  state: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      if (!manages) return { visible: false as const };
      const ai = ctx.ai();
      const runs = await draftRuns(tx, input.projectId);
      const latest = runs[0] ?? null;
      const actions = (
        await tx.execute<{ job_id: string; status: 'succeeded' | 'failed'; proposal: { counts: DraftCounts } | null; model: string | null }>(
          sql`select job_id, status, proposal, model from assistant_action
              where project_id = ${input.projectId} and task = 'draft_registers' order by id desc limit 50`,
        )
      ).rows;
      // For each kind, the counts of the latest run that drafted any of it.
      const counts: Partial<DraftCounts> = {};
      for (const a of actions) {
        for (const [kind, c] of Object.entries(a.proposal?.counts ?? {}) as [keyof DraftCounts, { kept: number; dropped: number }][]) {
          if (!counts[kind] && c.kept + c.dropped > 0) counts[kind] = c;
        }
      }
      const waiting = (
        await tx.execute<DraftsWaiting & { proposals: number }>(
          sql`select
                count(*) filter (where e.kind = 'risk')::int as risk, count(*) filter (where e.kind = 'assumption')::int as assumption,
                count(*) filter (where e.kind = 'issue')::int as issue, count(*) filter (where e.kind = 'dependency')::int as dependency,
                count(*) filter (where e.kind = 'lesson')::int as lesson, count(*) filter (where e.kind = 'benefit')::int as benefit,
                (select count(*) from stakeholder s where s.project_id = ${input.projectId} and s.state = 'draft')::int as stakeholder,
                (select count(*) from raci_assignment r where r.project_id = ${input.projectId} and r.state = 'draft')::int as letter,
                (select count(*) from communication_item c where c.project_id = ${input.projectId} and c.state = 'draft')::int as message,
                (select count(*) from quality_check q where q.project_id = ${input.projectId} and q.state = 'draft')::int as check,
                (select count(*) from register_proposal p where p.project_id = ${input.projectId} and p.state = 'open')::int as proposals
              from register_entry e where e.project_id = ${input.projectId} and e.state = 'draft'`,
        )
      ).rows[0]!;
      const { proposals, ...drafts } = waiting;
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const dated = (
        await tx.execute<{ kind: RegisterKind; status: string; review_on: string | null; fields: Record<string, unknown> }>(
          sql`select kind, status, review_on::text, fields from register_entry
              where project_id = ${input.projectId} and state = 'confirmed' and kind in ('risk', 'issue', 'dependency')`,
        )
      ).rows;
      const pastDate: PastDate = { risk: 0, issue: 0, dependency: 0 };
      for (const e of dated) if (pastItsDate({ kind: e.kind, status: e.status, reviewOn: e.review_on, fields: e.fields }, today)) pastDate[e.kind as keyof PastDate] += 1;
      const latestAction = latest ? actions.find((a) => a.job_id === latest.id) : undefined;
      const started = await registersStarted(tx, input.projectId);
      return {
        visible: true as const,
        started,
        /** The registers hold something already, and Deputy hasn't drafted them: it still may. */
        offered: started && ai.available && (await draftsOffered(tx, input.projectId, runs)),
        deputy: {
          available: ai.available,
          running: latest !== null && (latest.status === 'queued' || latest.status === 'running'),
          failed: latest?.status === 'failed' || latestAction?.status === 'failed',
          handWritten: actions.some((a) => a.model === FIXTURE_MODEL),
        },
        counts,
        drafts,
        proposals,
        pastDate,
      };
    }),
  ),

  /**
   * "Start the registers": code composes at once what comes straight from sources, and Deputy, when
   * it is set up, drafts the rest in the background. Safe to repeat.
   */
  start: orgProcedure.input(projectInput.extend({ language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return startRegisters(tx, { orgId: ctx.orgId, userId: ctx.userId, ai: ctx.ai }, input.projectId, input.language);
    }),
  ),

  /** "No, thanks" to Deputy's first drafts: not offered again on this project. */
  refuse: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      await tx.execute(
        sql`insert into register_draft_refusal (project_id, org_id, refused_by) values (${input.projectId}, app.org_id(), app.user_id()) on conflict (project_id) do nothing`,
      );
      return { ok: true as const };
    }),
  ),

  /** Undo of "No, thanks", for whoever pressed it. */
  offerAgain: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const { rowCount } = await tx.execute(sql`delete from register_draft_refusal where project_id = ${input.projectId} and refused_by = app.user_id()`);
      if (!rowCount) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),

  /**
   * Called when a manager opens Today, Plan or Run: code drafts what needs no judgement, and Deputy is
   * asked once for the evidence that arrived since its last run. Nothing for anyone else.
   */
  prepare: orgProcedure.input(projectInput.extend({ language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      if (!manages) return { drafted: 0, asked: false };
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return prepareRegisters(tx, { orgId: ctx.orgId, userId: ctx.userId, ai: ctx.ai }, input.projectId, today, input.language);
    }),
  ),
});
