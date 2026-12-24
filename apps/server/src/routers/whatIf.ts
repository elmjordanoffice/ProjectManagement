/**
 * What if… (docs/foresight.md section 6; decisions E95 to E97): the project's
 * managers only, the project manager and co-manager. Every procedure checks first, so the refusal
 * reads clearly, and row-level security and the definer functions of migration 0102 refuse anyone
 * else anyway. A scenario is worked out on a copy of the plan in memory and changes nothing until a
 * manager applies it; applying writes the Schedule and the project calendar as one change, with undo.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  APPLIES_TO_SCHEDULE,
  changeDates,
  changeFacts,
  compareFacts,
  scheduleEdits,
  WHAT_IF_BASES,
  WHAT_IF_LIMITS,
  WhatIfChanges,
  workOutPlanAsIs,
  workOutScenario,
  type WhatIfBase,
  type WhatIfChange,
  type Unappliable,
  type WhatIfPlan,
  type WhatIfResult,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { todayIn } from '../plan/snapshot';
import { readWhatIfPlan } from '../whatIf/load';
import { keepApplied, readApplied } from '../whatIf/applied';

const projectInput = z.object({ projectId: z.uuid() });
const base = z.enum(WHAT_IF_BASES);
const name = z.string().trim().min(1).max(WHAT_IF_LIMITS.nameLength);

type ScenarioRow = {
  id: string;
  name: string;
  changes: WhatIfChange[];
  base: WhatIfBase;
  fingerprint: string;
  worked_out_on: string;
  state: 'draft' | 'applied' | 'undone';
  applied_by: string | null;
  applied_on: string | null;
  undone_by: string | null;
  undone_on: string | null;
  version: number;
  created_at: Date;
};

/** A scenario as the managers read it: who applied or undid it is named, as the project's history names them. */
export interface ScenarioView {
  id: string;
  name: string;
  changes: WhatIfChange[];
  base: WhatIfBase;
  workedOutOn: string;
  state: ScenarioRow['state'];
  applied: { by: string | null; on: string } | null;
  undone: { by: string | null; on: string } | null;
  version: number;
  /** The plan has changed since it was worked out. */
  stale: boolean;
  /** It holds Schedule changes that applying would write. */
  applies: boolean;
}

async function projectToday(tx: Tx, projectId: string, pinned: string | undefined): Promise<string> {
  const row = (await tx.execute<{ time_zone: string }>(sql`select time_zone from project where id = ${projectId}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return todayIn(row.time_zone, pinned);
}

async function readScenarios(tx: Tx, projectId: string, id?: string): Promise<ScenarioRow[]> {
  return (
    await tx.execute<ScenarioRow>(
      sql`select s.id, s.name, s.changes, s.base, s.fingerprint, s.worked_out_on::text, s.state, ua.name as applied_by,
                 s.applied_on::text, uu.name as undone_by, s.undone_on::text,
                 s.version, s.created_at
          from scenario s
          left join app_user ua on ua.id = s.applied_by left join app_user uu on uu.id = s.undone_by
          where s.project_id = ${projectId} and (${id ?? null}::uuid is null or s.id = ${id ?? null}::uuid)
          order by s.created_at`,
    )
  ).rows;
}

const viewOf = (row: ScenarioRow, fingerprint: string): ScenarioView => ({
  id: row.id,
  name: row.name,
  changes: row.changes,
  base: row.base,
  workedOutOn: row.worked_out_on,
  state: row.state,
  applied: row.applied_on ? { by: row.applied_by, on: row.applied_on } : null,
  undone: row.undone_on ? { by: row.undone_by, on: row.undone_on } : null,
  version: row.version,
  stale: row.fingerprint.trim() !== fingerprint,
  applies: row.changes.some((c) => APPLIES_TO_SCHEDULE.has(c.kind)),
});

/** Everything a scenario's page needs: the plan the app works scenarios out on, and what the pickers list. */
interface Context {
  plan: WhatIfPlan;
  fingerprint: string;
}

/** The plan and its fingerprint; `chances: false` where no result's chances are shown, so none is replayed. */
async function contextOf(tx: Tx, projectId: string, userId: string, pinned: string | undefined, options: { chances: boolean } = { chances: true }): Promise<Context> {
  await requireManager(tx, projectId);
  const today = await projectToday(tx, projectId, pinned);
  const plan = await readWhatIfPlan(tx, projectId, userId, today, pinned, options);
  const fingerprint = (await tx.execute<{ f: string }>(sql`select app.plan_fingerprint(${projectId}) as f`)).rows[0]!.f.trim();
  return { plan, fingerprint };
}

/** The changes as the domain checks them: a refusal names the first that fails. */
function parseChanges(changes: unknown): WhatIfChange[] {
  const parsed = WhatIfChanges.safeParse(changes);
  if (!parsed.success) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  return parsed.data;
}

const changesInput = z.array(z.unknown()).max(WHAT_IF_LIMITS.changes);

/**
 * What changed since, as the refusal words it: a task and who changed it, a link, the calendar, a
 * dependency or assumption linked to another task (`entry`), or a change that can no longer be applied
 * at all (`reason`: the task gone, made a summary or turned into a milestone or back; the link gone).
 */
type Changed = {
  taskId: string | null;
  name: string | null;
  by: string | null;
  link?: boolean;
  calendar?: boolean;
  entry?: boolean;
  entryId?: string;
  reason?: Unappliable['reason'];
};

/** How many scenarios count toward the 10: those not applied (an applied one stays in the Schedule's history). */
const counted = (rows: readonly Pick<ScenarioRow, 'state'>[]) => rows.filter((r) => r.state !== 'applied').length;

export const whatIfRouter = router({
  /** The scenarios kept on the project, each with its key date, and the plan as it is. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // The list shows each scenario's first sentence, never its chances: none is replayed here.
      const { plan, fingerprint } = await contextOf(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, { chances: false });
      const asIs = workOutPlanAsIs(plan);
      const rows = await readScenarios(tx, input.projectId);
      // An applied scenario reads as it was applied, never worked out again.
      const applied = await readApplied(tx, input.projectId);
      return {
        today: plan.today,
        // The plan as it is finishes when every other page says it does (docs/architecture.md section 3.19).
        planAsIs: plan.finish,
        limit: WHAT_IF_LIMITS.kept,
        kept: counted(rows),
        scenarios: rows.map((r) => {
          const result = applied.get(r.id)?.result ?? workOutScenario(plan, r.changes, r.base, asIs, { chances: false });
          return { ...viewOf(r, fingerprint), headline: result.headline, key: result.key, late: result.commitments.late.length };
        }),
      };
    }),
  ),

  /**
   * Every change kept and not applied, with all its dates on both bases, beside the plan as it is, in one
   * answer (packages/domain/src/whatIfDates.ts): what the drawing on Plan bends to, what Side by side sets
   * next to each other and what Today names, so no page works a date out again. An applied one is in the
   * plan already, so it has no dates of its own here. `facts` is what its short name is made of (`changeShortName`).
   */
  dates: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { plan, fingerprint } = await contextOf(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, { chances: false });
      const asIs = workOutPlanAsIs(plan);
      const datesOf = (changes: WhatIfChange[]) => changeDates(plan, changes, workOutScenario(plan, changes, 'plan', asIs, { chances: false }));
      const [rows, applied] = [[] as ScenarioRow[], [] as ScenarioRow[]];
      for (const r of await readScenarios(tx, input.projectId)) (r.state === 'applied' ? applied : rows).push(r);
      return {
        today: plan.today,
        /** Whether there is a pace to give a second date by. */
        paced: plan.pace !== null,
        planAsIs: datesOf([]),
        kept: rows.map((r) => ({ ...viewOf(r, fingerprint), facts: changeFacts(plan, r.changes), dates: datesOf(r.changes) })),
        /** Those already in the Schedule, as records: `get` has what each showed when it was applied. */
        applied: applied.map((r) => viewOf(r, fingerprint)),
        limit: WHAT_IF_LIMITS.kept,
        /** Once the project has finished there is nothing left to try. */
        finished: plan.finish.finished !== null,
      };
    }),
  ),

  /**
   * A scenario with the plan it is worked out on, so the app can work it out while a control moves
   * (section 6.5), and the server's result. Without an id, a new scenario: the plan, and the plan as it is.
   */
  get: orgProcedure.input(projectInput.extend({ id: z.uuid().nullable() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { plan, fingerprint } = await contextOf(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const row = input.id ? (await readScenarios(tx, input.projectId, input.id))[0] : undefined;
      if (input.id && !row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const scenario = row ? viewOf(row, fingerprint) : null;
      const kept = (await tx.execute<{ n: number }>(sql`select count(*)::int as n from scenario where project_id = ${input.projectId} and state <> 'applied'`)).rows[0]!.n;
      // Applied, it is the record of what was applied, frozen when it was applied.
      const applied = row?.state === 'applied' ? ((await readApplied(tx, input.projectId)).get(row.id) ?? null) : null;
      return { plan, scenario, result: workOutScenario(plan, row?.changes ?? [], row?.base ?? 'plan'), kept, limit: WHAT_IF_LIMITS.kept, applied };
    }),
  ),

  /** The server's result for changes not yet kept: what replaces the app's figures once a control rests. */
  workOut: orgProcedure.input(projectInput.extend({ changes: changesInput, base })).query(({ ctx, input }) =>
    ctx.run(async (tx): Promise<WhatIfResult> => {
      const { plan } = await contextOf(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      return workOutScenario(plan, parseChanges(input.changes), input.base);
    }),
  ),

  /**
   * Keeps a scenario as worked out now: new without an id, or changed at the version read. At most 10 not
   * applied are kept: the database counts them under the project's lock and refuses an eleventh
   * ('tooMany'). A new one opened by the rehearsal room's "Try it in What if…" names the way or
   * sign it was tried from, and is kept on that answer (docs/foresight.md section 7.4).
   */
  save: orgProcedure
    .input(
      projectInput.extend({
        id: z.uuid().nullable(),
        version: z.number().int().nullable(),
        name,
        changes: changesInput,
        base,
        rehearsalItemId: z.uuid().nullable().default(null),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const changes = parseChanges(input.changes);
        const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const row = (
          await tx.execute<{ id: string; version: number }>(
            sql`select id, version from app.save_scenario(${input.projectId}, ${input.id}, ${input.version}, ${input.name}, ${JSON.stringify(changes)}::jsonb, ${input.base}, ${today}::date)`,
          )
        ).rows[0];
        if (!row) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        if (!input.id && input.rehearsalItemId) {
          // Only a way or sign of this project's rehearsals, as the manager reads them; anything else keeps the scenario alone.
          const item = input.rehearsalItemId;
          const ours = (
            await tx.execute<{ yes: boolean }>(
              sql`select exists (select 1 from rehearsal_way where id = ${item} and project_id = ${input.projectId}
                                 union all select 1 from rehearsal_sign where id = ${item} and project_id = ${input.projectId}) as yes`,
            )
          ).rows[0]!.yes;
          if (ours) await tx.execute(sql`select app.rehearsal_scenario(${item}, ${row.id})`);
        }
        return row;
      }),
    ),

  /** Up to three scenarios beside the plan as it is, with what the sentence above them names (section 6.6). */
  compare: orgProcedure.input(projectInput.extend({ ids: z.array(z.uuid()).min(1).max(10) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (new Set(input.ids).size > WHAT_IF_LIMITS.compared) throw new TRPCError({ code: 'BAD_REQUEST', message: 'compareThree' });
      const { plan, fingerprint } = await contextOf(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const asIs = workOutPlanAsIs(plan);
      const rows = (await readScenarios(tx, input.projectId)).filter((r) => input.ids.includes(r.id));
      if (rows.length !== new Set(input.ids).size) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const ordered = [...new Set(input.ids)].map((id) => rows.find((r) => r.id === id)!);
      const applied = await readApplied(tx, input.projectId);
      const scenarios = ordered.map((r) => ({ scenario: viewOf(r, fingerprint), result: applied.get(r.id)?.result ?? workOutScenario(plan, r.changes, r.base, asIs) }));
      return {
        today: plan.today,
        money: plan.money,
        planAsIs: workOutScenario(plan, [], 'plan', asIs),
        scenarios,
        facts: compareFacts(scenarios.map((s) => ({ id: s.scenario.id, result: s.result }))),
      };
    }),
  ),

  /**
   * Applies a scenario's Schedule changes as one change (section 6.7): durations, starts, links and
   * lags, days off and working weekdays, and the holds dependencies and client duties add. `version` is
   * the scenario's version the manager previewed: one saved since refuses it ('changedElsewhere'), and
   * the row is held until the apply ends. Refused whole when any change can no longer be applied (its
   * task gone or made a summary, its link gone), naming what changed; and, in the database, when any task
   * it touches, the task a dependency or assumption it holds is linked to, or the calendar changed since
   * it was worked out, naming each task and who changed it.
   */
  applyToSchedule: orgProcedure.input(projectInput.extend({ id: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx): Promise<{ ok: true; tasks: number } | { ok: false; changed: Changed[] }> => {
      const { plan } = await contextOf(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, { chances: false });
      // The scenario as previewed, held until the apply ends: a save meanwhile waits, then finds it applied.
      const held = (
        await tx.execute<{ version: number }>(sql`select version from scenario where id = ${input.id} and project_id = ${input.projectId} for update`)
      ).rows[0];
      if (!held) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (held.version !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      const row = (await readScenarios(tx, input.projectId, input.id))[0]!;
      const edits = scheduleEdits(plan, row.changes);
      if (edits.unappliable.length > 0) {
        const names = new Map(plan.schedule.tasks.map((t) => [t.id, t.name]));
        const entries = new Map([...plan.dependencies, ...plan.assumptions].map((e) => [e.id, e.title]));
        return {
          ok: false,
          changed: edits.unappliable.map((u) => ({
            taskId: u.taskId,
            name: u.reason === 'entry' ? (u.entryId ? (entries.get(u.entryId) ?? null) : null) : u.taskId ? (names.get(u.taskId) ?? null) : null,
            by: null,
            reason: u.reason,
            ...(u.entryId ? { entryId: u.entryId } : {}),
          })),
        };
      }
      if (edits.tasks.length === 0 && edits.links.length === 0 && !edits.calendar) throw new TRPCError({ code: 'BAD_REQUEST', message: 'nothingToApply' });
      const payload = {
        tasks: edits.tasks.map((e) => ({
          taskId: e.taskId,
          ...(e.duration !== undefined ? { duration: e.duration } : {}),
          ...(e.constraint ? { constraintType: e.constraint.type, constraintDate: e.constraint.date } : {}),
          ...(e.manualStart ? { manualStart: e.manualStart } : {}),
        })),
        links: edits.links,
        calendar: edits.calendar,
      };
      const result = (
        await tx.execute<{ r: { ok: boolean; tasks?: number; changed?: Changed[] } }>(sql`select app.apply_scenario(${input.id}, ${input.version}, ${JSON.stringify(payload)}::jsonb) as r`)
      ).rows[0]!.r;
      // What it showed when applied, on the plan just before: the scenario reads as this from now on.
      if (result.ok) await keepApplied(tx, input.id, plan, row.changes, row.base);
      return result.ok ? { ok: true, tasks: result.tasks ?? 0 } : { ok: false, changed: result.changed ?? [] };
    }),
  ),

  /** Puts back what applying wrote, refused whole, naming each task, when any changed since. */
  undo: orgProcedure.input(projectInput.extend({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx): Promise<{ ok: true } | { ok: false; changed: Changed[] }> => {
      await requireManager(tx, input.projectId);
      const result = (await tx.execute<{ r: { ok: boolean; changed?: Changed[] } }>(sql`select app.undo_scenario(${input.id}) as r`)).rows[0]!.r;
      return result.ok ? { ok: true } : { ok: false, changed: result.changed ?? [] };
    }),
  ),

  /**
   * Removes a scenario from the list: a draft, one undone, or one applied, whose change stays in the
   * Schedule and its history; its undo goes with it.
   */
  remove: orgProcedure.input(projectInput.extend({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (await tx.execute(sql`delete from scenario where id = ${input.id} and project_id = ${input.projectId} returning id`)).rows;
      if (rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),

  /** Names, once, the milestone a confirmed delay penalty counts from (section 6.4); it can be changed. */
  setPenaltyAnchor: orgProcedure.input(projectInput.extend({ penaltyId: z.uuid(), taskId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      await tx.execute(sql`select app.set_penalty_anchor(${input.penaltyId}, ${input.taskId})`);
      return { ok: true as const };
    }),
  ),
});
