/**
 * Commitments (docs/commitments.md): the list, chains and who waits on whom; one person's What
 * matters now; check-ins; progress drafts from an owner's comments; and, for client and vendor
 * representatives, the commitments between their party and ours. Row-level security decides who
 * sees and does what (migration 0006); these procedures check first so a refusal reads clearly.
 */
import { sql } from '@almodeer/db';
import { FIXTURE_MODEL } from '@almodeer/ai';
import { blockedChains, CONFIDENCE_LEVELS, peopleLinks, whatMattersNow, type Confidence } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated } from '../access';
import { orgProcedure, router } from '../trpc';
import { recordEvent } from '../living/actions';
import { loadCommitments, myEvidence, myPerson, projectToday, readCheckins } from '../commitments/load';

const projectInput = z.object({ projectId: z.uuid() });

export const commitmentsRouter = router({
  /**
   * Every commitment on the project, with its owners' confidence, the blocked chains, who waits on
   * whom, and the caller's own What matters now. For everyone who sees the Project plan.
   */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const { snapshot, commitments } = data;
      const me = snapshot.myPersonId;
      return {
        today: snapshot.today,
        myPersonId: me,
        managerPersonId: snapshot.managerPersonId,
        /** The manager and co-manager record what someone without an account said. */
        canRecordFor: snapshot.canEdit,
        people: snapshot.people,
        parties: snapshot.parties,
        commitments,
        chains: blockedChains(commitments),
        links: peopleLinks(commitments),
        mine: me ? whatMattersNow(commitments, me) : null,
      };
    }),
  ),

  /** Every check-in on one commitment, newest first, with who recorded it when that was not the owner. */
  history: orgProcedure.input(z.object({ projectId: z.uuid(), taskId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await readCheckins(tx, input.projectId, input.taskId);
      return rows.reverse().map((c) => ({
        id: c.id,
        personId: c.personId,
        confidence: c.confidence,
        percent: c.percent,
        note: c.note,
        noteSource: c.noteSource,
        checkedOn: c.checkedOn,
        recordedBy: c.recordedBy,
      }));
    }),
  ),

  /**
   * A check-in: one tap of a confidence level, with a percent and a note when the owner gives them,
   * or a progress draft confirmed. Only the owner checks in, or a manager for an owner without an
   * account (app.check_in). The check-in is dated with the project's today.
   */
  checkIn: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        taskId: z.uuid(),
        personId: z.uuid(),
        confidence: z.enum(CONFIDENCE_LEVELS),
        percent: z.number().int().min(0).max(100).nullable().optional(),
        note: z.string().trim().max(500).nullable().optional(),
        draftId: z.uuid().nullable().optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const row = (
          await tx.execute<{ checkin_id: string; task_version: number }>(
            sql`select checkin_id, task_version from app.check_in(${input.taskId}, ${input.personId}, ${input.confidence}::confidence,
                  ${input.percent ?? null}::smallint, ${input.note || null}, ${input.draftId ?? null}::uuid, ${today}::date)`,
          )
        ).rows[0]!;
        if (input.draftId) await recordEvent(tx, { type: 'progress_draft', id: input.draftId }, 'approved');
        return { checkinId: row.checkin_id, taskVersion: row.task_version };
      }),
    ),

  /** The caller's progress drafts that still apply: drafted from their latest comments, since their latest check-in. */
  drafts: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const me = data?.snapshot.myPersonId;
      if (!data || !me) return [];
      const evidence = new Map((await myEvidence(tx, data, me)).map((e) => [e.taskId, e.key]));
      const rows = (
        await tx.execute<{
          id: string;
          task_id: string;
          evidence_key: string;
          status: string;
          percent: number | null;
          note: string | null;
          cited: string[];
          model: string | null;
          version: number;
        }>(
          sql`select distinct on (task_id) id, task_id, evidence_key, status, percent, note, cited, model, version
              from progress_draft where project_id = ${input.projectId} and person_id = ${me} and outcome is null
              order by task_id, created_at desc`,
        )
      ).rows;
      return rows
        .filter((r) => evidence.get(r.task_id) === r.evidence_key && r.status !== 'failed')
        .map((r) => ({
          id: r.id,
          taskId: r.task_id,
          state: r.status === 'succeeded' ? ('ready' as const) : ('working' as const),
          percent: r.percent,
          note: r.note,
          cited: r.cited.length,
          /** Written by hand for end-to-end tests, never Deputy's work: the app says so. */
          handWritten: r.model === FIXTURE_MODEL,
          version: r.version,
        }));
    }),
  ),

  /**
   * Asks Deputy to draft progress on each of the caller's open commitments they have written about
   * since their last check-in. The same evidence is drafted once. Without Deputy, nothing is asked.
   */
  prepareDrafts: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!ctx.ai().available) return { deputy: false, queued: 0 };
      const data = await loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const me = data?.snapshot.myPersonId;
      if (!data || !me) return { deputy: true, queued: 0 };
      let queued = 0;
      for (const e of await myEvidence(tx, data, me)) {
        const id = (
          await tx.execute<{ id: string }>(
            sql`insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, requested_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${e.taskId}, ${me}, ${e.key}, app.user_id())
                on conflict (task_id, person_id, evidence_key) do nothing returning id`,
          )
        ).rows[0]?.id;
        if (!id) continue;
        await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'draft_progress', ${id}, app.user_id())`);
        queued++;
      }
      return { deputy: true, queued };
    }),
  ),

  /** Leaves a draft unused. It does not come back for the same comments. */
  setAsideDraft: orgProcedure.input(z.object({ draftId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update progress_draft set outcome = 'set_aside', updated_at = now(), version = version + 1
              where id = ${input.draftId} and version = ${input.version} and status = 'succeeded' and outcome is null returning version`,
        )
      ).rows;
      const version = await expectUpdated(tx, rows, 'progress_draft', input.draftId);
      await recordEvent(tx, { type: 'progress_draft', id: input.draftId }, 'rejected');
      return { version };
    }),
  ),

  /**
   * For a client or vendor representative: what their people owe us, what is owed to their party,
   * and what their people wait on (app.my_party_commitments). Our side's confidence is not shown.
   */
  party: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const rows = (
        await tx.execute<{
          task_id: string;
          name: string;
          due: string | null;
          percent: number;
          status: 'not_started' | 'in_progress' | 'done';
          relation: 'owes' | 'owed' | 'waits_on';
          owners: { personId: string; name: string; partyName: string; confidence: Confidence | null; checkedOn: string | null }[];
          waiting: { personId: string; name: string }[];
          version: number;
        }>(sql`select task_id, name, due::text, percent, status, relation, owners, waiting, version from app.my_party_commitments(${input.projectId})`)
      ).rows;
      return {
        today,
        myPersonId: await myPerson(tx, input.projectId),
        commitments: rows.map((r) => ({
          taskId: r.task_id,
          name: r.name,
          due: r.due,
          percentComplete: r.percent,
          kept: r.status === 'done',
          overdue: r.status !== 'done' && r.due !== null && r.due < today,
          relation: r.relation,
          owners: r.owners,
          waiting: r.waiting,
        })),
      };
    }),
  ),
});
