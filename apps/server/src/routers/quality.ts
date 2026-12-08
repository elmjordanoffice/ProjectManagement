/**
 * The quality checks of the acceptance checklist (docs/spaces-and-registers.md section 6.11;
 * migration 0021): one check on a deliverable or a task, the acceptance criterion it comes from, its
 * status and its evidence. Only the managers record checks; a team member reads the checks of the
 * subjects where they hold R or A in the matrix; the sponsor reads every confirmed check; nobody
 * else reads any. Delivery, acceptance and payment requests stay the managers', on step 3a's pages.
 */
import { isIsoDate, QUALITY_STATUSES, type QualityCheckView, type QualityStatus, type QualitySubjectKind, type RegisterOrigin, type RegisterState } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { currentFacts, factById, todayOf } from '../living/load';
import { registerRole } from '../registers/load';

const projectInput = z.object({ projectId: z.uuid() });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

type Row = {
  id: string; subject_kind: QualitySubjectKind; subject_key: string; subject: string; check_text: string; criterion_fact_label: string | null; status: QualityStatus;
  evidence_note: string | null; has_evidence: boolean; checked_by: string | null; checked_on: string | null; state: RegisterState; origin: RegisterOrigin; version: number;
};

export const qualityRouter = router({
  /** The checks the reader may read, and for the managers the drafts waiting for them. */
  checks: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (!role) return { canManage: false, checks: [] as QualityCheckView[], drafts: [] as QualityCheckView[] };
      const rows = (
        await tx.execute<Row>(
          sql`select q.id, q.subject_kind, q.subject_key, coalesce(q.deliverable_fact_label, t.name) as subject, q.check_text, q.criterion_fact_label, q.status,
                     q.evidence_note, q.evidence_acceptance_id is not null or q.evidence_document_id is not null as has_evidence, u.name as checked_by,
                     q.checked_on::text, q.state, q.origin, q.version
              from quality_check q left join plan_task t on t.id = q.task_id left join app_user u on u.id = q.checked_by
              where q.project_id = ${input.projectId} and q.state <> 'set_aside' order by subject, q.created_at`,
        )
      ).rows;
      const manages = role === 'manager';
      const view = (q: Row): QualityCheckView => ({
        id: q.id,
        subjectKind: q.subject_kind,
        subjectKey: q.subject_key,
        subject: q.subject,
        check: q.check_text,
        criterion: manages ? q.criterion_fact_label : null,
        status: q.status,
        evidenceNote: q.evidence_note,
        hasEvidence: q.has_evidence,
        checkedBy: q.checked_by,
        checkedOn: q.checked_on,
        state: q.state,
        origin: q.origin,
        version: q.version,
      });
      return { canManage: manages, checks: rows.filter((q) => q.state === 'confirmed').map(view), drafts: rows.filter((q) => q.state === 'draft').map(view) };
    }),
  ),

  /** A manager adds a check on a deliverable or a task, from a confirmed acceptance criterion or in their own words: confirmed when saved. */
  add: orgProcedure
    .input(
      projectInput.extend({
        subject: z.discriminatedUnion('kind', [z.object({ kind: z.literal('deliverable'), factId: z.uuid() }), z.object({ kind: z.literal('task'), taskId: z.uuid() })]),
        check: z.string().trim().min(1).max(600),
        criterionFactId: z.uuid().nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const facts = input.subject.kind === 'deliverable' || input.criterionFactId ? await currentFacts(tx, input.projectId) : [];
        const d = input.subject.kind === 'deliverable' ? factById(facts, input.subject.factId, ['deliverable']).link : null;
        const c = input.criterionFactId ? factById(facts, input.criterionFactId, ['acceptance_criterion']).link : null;
        return (
          await tx.execute<{ id: string; version: number }>(
            sql`insert into quality_check (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label, task_id,
                  check_text, criterion_fact_id, criterion_fact_key, criterion_fact_hash, criterion_fact_label, state, origin, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.subject.kind}, ${d?.id ?? null}, ${d?.key ?? null}, ${d?.hash ?? null}, ${d?.label ?? null},
                  ${input.subject.kind === 'task' ? input.subject.taskId : null}, ${input.check}, ${c?.id ?? null}, ${c?.key ?? null}, ${c?.hash ?? null}, ${c?.label ?? null},
                  'confirmed', 'manager', app.user_id())
                returning id, version`,
          )
        ).rows[0]!;
      }),
    ),

  /** A manager records a check: its status, the day, and its evidence (an acceptance, a source document or a note). Whoever records it is the one who checked it. */
  record: orgProcedure
    .input(
      z.object({
        id: z.uuid(),
        version: z.number().int(),
        status: z.enum(QUALITY_STATUSES),
        checkedOn: isoDate.nullable(),
        evidence: z.object({ acceptanceId: z.uuid().nullable(), documentId: z.uuid().nullable(), note: z.string().trim().min(1).max(500).nullable() }),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const project = (await tx.execute<{ project_id: string }>(sql`select project_id from quality_check where id = ${input.id}`)).rows[0]?.project_id;
        if (!project) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, project);
        const today = await todayOf(tx, project, ctx.config.ALMODEER_TODAY);
        const on = input.status === 'not_checked' ? null : (input.checkedOn ?? today);
        if (on !== null && on > today) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const e = input.evidence;
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update quality_check set status = ${input.status}, checked_on = ${on}, evidence_acceptance_id = ${e.acceptanceId}, evidence_document_id = ${e.documentId},
                  evidence_note = ${e.note}
                where id = ${input.id} and version = ${input.version} returning version`,
          )
        ).rows;
        return { version: await expectUpdated(tx, rows, 'quality_check', input.id) };
      }),
    ),
});
