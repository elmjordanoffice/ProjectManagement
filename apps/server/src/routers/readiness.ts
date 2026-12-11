/**
 * Readiness for each stage (docs/plan-set.md section 6), the manager's marks, and moving the
 * project to another stage. The evidence is counts and approved plans only, read through one
 * database function, so everyone on our side of the project sees the same readiness without seeing
 * the contract; client and vendor representatives do not see it.
 */
import { sql } from '@almodeer/db';
import {
  assessReadiness,
  isAutoReadiness,
  monitoringActive,
  READINESS_KEYS,
  READINESS_MARKS,
  STAGES,
  type ReadinessEvidence,
  type ReadinessMarkStatus,
  type Stage,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { projectToday } from '../commitments/load';
import { reportReadiness } from '../reports/readiness';

const projectInput = z.object({ projectId: z.uuid() });
const keyInput = z.string().refine((k) => READINESS_KEYS.includes(k), 'unknown');

export const readinessRouter = router({
  get: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // The registers' dates are read on the project's day, which tests and development pin.
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const row = (
        await tx.execute<{ evidence: ReadinessEvidence | null; conflicts: number | null; phase: Stage; version: number; manages: boolean; approves: boolean }>(
          sql`select app.readiness_evidence(p.id, ${today}::date) as evidence, app.open_date_conflicts(p.id) as conflicts, p.phase, p.version,
                     app.manages_project(p.id) as manages, app.is_project_manager(p.id) as approves
              from project p where p.id = ${input.projectId}`,
        )
      ).rows[0];
      if (!row?.evidence) return { visible: false as const };
      // A deadline the contract gives two dates for is an issue still open with the client (UX-79).
      // Reports going out on schedule are dated by the server, from the report rules (step 3c).
      const evidence: ReadinessEvidence = { ...row.evidence, dateConflicts: row.conflicts ?? 0, reports: today ? await reportReadiness(tx, input.projectId, today) : undefined };
      const marks = (
        await tx.execute<{ key: string; status: ReadinessMarkStatus; note: string; marked_at: Date; marker: string | null }>(
          sql`select m.key, m.status, m.note, m.marked_at, u.name as marker from readiness_mark m left join app_user u on u.id = m.marked_by where m.project_id = ${input.projectId}`,
        )
      ).rows;
      const plain = marks.map((m) => ({ key: m.key, status: m.status, note: m.note }));
      const lists = [...STAGES, 'monitoring' as const].map((stage) => ({ stage, items: assessReadiness(stage, evidence, plain) }));
      return {
        visible: true as const,
        stage: row.phase,
        rowVersion: row.version,
        monitoring: monitoringActive(row.phase),
        canMark: row.manages,
        canMove: row.approves,
        lists,
        marks: marks.map((m) => ({ key: m.key, status: m.status, note: m.note, markedAt: new Date(m.marked_at), markedBy: m.marker })),
      };
    }),
  ),

  /** Marks an item ready (when Almodeer cannot see it) or not applying here, with a note. */
  mark: orgProcedure
    .input(projectInput.extend({ key: keyInput, status: z.enum(READINESS_MARKS), note: z.string().trim().min(1).max(600) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        if (input.status === 'ready' && isAutoReadiness(input.key)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'checkedAutomatically' });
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
      const version = (await tx.execute<{ version: number }>(sql`select app.set_stage(${input.projectId}, ${input.stage}, ${input.rowVersion}) as version`)).rows[0]!.version;
      return { rowVersion: version };
    }),
  ),
});
