/**
 * Readiness for each stage (docs/plan-set.md section 6), the manager's marks, and moving the
 * project to another stage. The evidence is counts and approved plans only, read through one
 * database function, so everyone on our side of the project sees the same readiness without seeing
 * the contract; client and vendor representatives do not see it.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  assessAgileReadiness,
  assessReadiness,
  isAutoReadiness,
  monitoringActive,
  projectDayOf,
  READINESS_KEYS,
  READINESS_MARKS,
  STAGES,
  type AgileReadinessEvidence,
  type PlanSummary,
  type ReadinessEvidence,
  type ReadinessMarkStatus,
  type Stage,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { projectToday } from '../commitments/load';
import { projectClock } from '../plan/clock';
import { reportReadiness } from '../reports/readiness';

const projectInput = z.object({ projectId: z.uuid() });

/** The project's day, for what the database dates itself. */
const setDay = (tx: Tx, today: string) => tx.execute(sql`select set_config('app.today', ${today}, true)`);

/** The counts `app.readiness_evidence` adds on a project whose work runs in sprints (migration 0045). */
export interface RawAgileReadiness {
  productOwnerNamed: boolean;
  definitionOfDoneLines: number;
  countsItems: boolean;
  releases: number;
  firstReleaseItems: number;
  firstReleaseUnestimated: number;
  closedSprints: number;
  closedSprintsUnrecorded: number;
}

/**
 * The four keys' evidence, from the counts, with the first release's name for its reason: its own
 * name, or its number for "Release {n}" in the reader's language, which the app words. A reader who
 * does not read the plan reads the counts without the name.
 */
export async function agileReadiness(tx: Tx, projectId: string, raw: RawAgileReadiness | undefined): Promise<AgileReadinessEvidence | null> {
  if (!raw) return null;
  const first = (await tx.execute<{ name: string }>(sql`select coalesce(name, number::text) as name from release where project_id = ${projectId} order by number limit 1`)).rows[0];
  return {
    productOwnerNamed: raw.productOwnerNamed,
    doneLines: raw.definitionOfDoneLines,
    estimates: raw.countsItems ? 'items' : 'points',
    firstRelease: raw.releases > 0 ? { name: first?.name ?? '', unestimated: raw.firstReleaseUnestimated } : null,
    closedSprints: raw.closedSprints,
    closedWithoutRecords: raw.closedSprintsUnrecorded,
  };
}

const keyInput = z.string().refine((k) => READINESS_KEYS.includes(k), 'unknown');

export const readinessRouter = router({
  get: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // The registers' dates are read on the project's day, which tests and development pin.
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const row = (
        await tx.execute<{ evidence: ReadinessEvidence | null; conflicts: number | null; phase: Stage; version: number; manages: boolean; approves: boolean; begun: number }>(
          // The stage is a manager's word (E167), so how much of the work has begun is read beside it.
          sql`select (select count(*)::int from plan_task t where t.project_id = p.id and t.status <> 'not_started' and t.duration > 0 and not exists (select 1 from plan_task c where c.parent_id = t.id)) as begun,
                     app.readiness_evidence(p.id, ${today}::date) as evidence, app.open_date_conflicts(p.id) as conflicts, p.phase, p.version,
                     app.manages_project(p.id) as manages, app.is_project_manager(p.id) as approves
              from project p where p.id = ${input.projectId}`,
        )
      ).rows[0];
      if (!row?.evidence) return { visible: false as const };
      // A deadline the contract gives two dates for is an issue still open with the client (UX-79).
      // Reports going out on schedule are dated by the server, from the report rules (step 3c).
      // The scope statement's draft is the managers' alone, so only they read what it still lacks.
      const draftScope = (
        await tx.execute<{ summary: PlanSummary }>(
          sql`select v.summary from plan_document d join plan_version v on v.id = d.current_version_id where d.project_id = ${input.projectId} and d.kind = 'scope' and v.status = 'draft'`,
        )
      ).rows[0]?.summary;
      const evidence: ReadinessEvidence = { ...row.evidence, deputy: ctx.ai().available, dateConflicts: row.conflicts ?? 0, draftScope, reports: today ? await reportReadiness(tx, input.projectId, today) : undefined };
      const marks = (
        await tx.execute<{ key: string; status: ReadinessMarkStatus; note: string; marked_at: Date; marker: string | null }>(
          sql`select m.key, m.status, m.note, m.marked_at, u.name as marker from readiness_mark m left join app_user u on u.id = m.marked_by where m.project_id = ${input.projectId}`,
        )
      ).rows;
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      await setDay(tx, clock.today);
      const stagesLeft = (await tx.execute<{ stage: Stage; on: string }>(sql`select stage, left_on::text as "on" from app.stages_left(${input.projectId})`)).rows;
      const plain = marks.map((m) => ({ key: m.key, status: m.status, note: m.note }));
      // On a project whose work runs in sprints, each stage's keys of work in sprints follow its own (docs/delivery-and-agile.md section 17.7).
      const agile = await agileReadiness(tx, input.projectId, (row.evidence as { agile?: RawAgileReadiness }).agile);
      const lists = [...STAGES, 'monitoring' as const].map((stage) => ({ stage, items: [...assessReadiness(stage, evidence, plain), ...(agile ? assessAgileReadiness(stage, agile, plain) : [])] }));
      return {
        visible: true as const,
        stage: row.phase,
        rowVersion: row.version,
        monitoring: monitoringActive(row.phase),
        canMark: row.manages,
        canMove: row.approves,
        begun: row.begun,
        /** The stages behind it that a manager moved it on from, each with the last day of that. */
        stagesLeft,
        lists,
        marks: marks.map((m) => ({ key: m.key, status: m.status, note: m.note, markedOn: projectDayOf(clock, m.marked_at), markedBy: m.marker })),
      };
    }),
  ),

  /** Marks an item ready (when Almodeer cannot see it, or the contract's facts were added by hand) or not applying here, with a note. */
  mark: orgProcedure
    .input(projectInput.extend({ key: keyInput, status: z.enum(READINESS_MARKS), note: z.string().trim().min(1).max(600) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        // What a reading of the contract would say is theirs to say while its facts were added by hand.
        const evidence = (await tx.execute<{ e: Pick<ReadinessEvidence, 'reading'> }>(sql`select app.readiness_evidence(${input.projectId}) as e`)).rows[0]!.e;
        if (input.status === 'ready' && isAutoReadiness(input.key, evidence)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'checkedAutomatically' });
        await tx.execute(sql`insert into readiness_mark (id, org_id, project_id, key, status, note, marked_by)
                             values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.key}, ${input.status}, ${input.note}, app.user_id())
                             on conflict (project_id, key) do update set status = excluded.status, note = excluded.note, marked_by = excluded.marked_by,
                               marked_at = now(), version = readiness_mark.version + 1`);
        return { ok: true };
      }),
    ),

  clear: orgProcedure.input(projectInput.extend({ key: keyInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      await tx.execute(sql`delete from readiness_mark where project_id = ${input.projectId} and key = ${input.key}`);
      return { ok: true };
    }),
  ),

  /** Moves the project to another stage. The project manager only. */
  moveStage: orgProcedure.input(projectInput.extend({ stage: z.enum(STAGES), rowVersion: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // The move keeps the project's day.
      await setDay(tx, (await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY)).today);
      const version = (await tx.execute<{ version: number }>(sql`select app.set_stage(${input.projectId}, ${input.stage}, ${input.rowVersion}) as version`)).rows[0]!.version;
      return { rowVersion: version };
    }),
  ),
});
