/**
 * Commitments (docs/commitments.md): the list and its chains; one person's What
 * matters now; check-ins; progress drafts from an owner's comments; and, for client and vendor
 * representatives, the commitments between their party and ours. Row-level security decides who
 * sees and does what (migration 0006); these procedures check first so a refusal reads clearly.
 */
import { sql } from '@almodeer/db';
import { FIXTURE_MODEL } from '@almodeer/ai';
import { blockedChains, CONFIDENCE_LEVELS, whatMattersNow, isoDay } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated } from '../access';
import { orgProcedure, router } from '../trpc';
import { recordEvent } from '../living/actions';
import { loadCommitments, myEvidence, projectToday } from '../commitments/load';
import { partyCommitments, partyHead, partyTerms, saidBy, withDaysOff } from '../commitments/party';
import { keepsItsDate, mayBeTold, tellLanding, toldDays, whoRuns } from '../commitments/told';
import { given, keepGiven, waitedInput } from '../commitments/waited';
import { contractLanguage } from '../reading/language';

const projectInput = z.object({ projectId: z.uuid() });

export const commitmentsRouter = router({
  /**
   * Every commitment on the project, with its owners' confidence, the blocked chains and the
   * caller's own What matters now. For everyone who sees the Project plan.
   */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const { snapshot, commitments } = data;
      const me = snapshot.myPersonId;
      const may = new Set(await mayBeTold(tx, input.projectId));
      return {
        today: snapshot.today,
        myPersonId: me,
        managerPersonId: snapshot.managerPersonId,
        /** The manager and co-manager record what someone without an account said. */
        canRecordFor: snapshot.canEdit,
        /** `told`: a day somebody gives can be given to them here (app.may_be_told). */
        people: snapshot.people.map((p) => ({ ...p, told: may.has(p.id) })),
        /** Who reads every owner's word, the project manager first. */
        managers: await whoRuns(tx, input.projectId),
        parties: snapshot.parties,
        commitments,
        /** The days whoever has the work gave to the reader, who waits for it. */
        told: await toldDays(tx, input.projectId, snapshot.today),
        /** What a letter to the client or a vendor is written in; only a manager writes one. */
        letterLanguage: snapshot.canEdit ? await contractLanguage(tx, input.projectId) : null,
        chains: blockedChains(commitments),
        mine: me ? whatMattersNow(commitments, me) : null,
      };
    }),
  ),

  /**
   * A check-in: one tap of a confidence level, with a percent and a note when the owner gives them,
   * or a progress draft confirmed. Only the owner checks in, or a manager for an owner without an
   * account (app.check_in). The check-in is dated with the project's today; one that waited on the
   * device for a connection, with the day it was given.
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
        waited: waitedInput.optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const said = input.waited ? await given(tx, ctx.userId, { ...input, waited: input.waited, expectedOn: null }, today, ctx.config.ALMODEER_TODAY) : { on: today };
        if ('checkinId' in said) return said;
        const row = (
          await tx.execute<{ checkin_id: string; task_version: number }>(
            sql`select checkin_id, task_version from app.check_in(${input.taskId}, ${input.personId}, ${input.confidence}::confidence,
                  ${input.percent ?? null}::smallint, ${input.note || null}, ${input.draftId ?? null}::uuid, ${said.on}::date)`,
          )
        ).rows[0]!;
        if ('at' in said) await keepGiven(tx, row.checkin_id, said.at);
        if (input.draftId) await recordEvent(tx, { type: 'progress_draft', id: input.draftId }, 'approved');
        return { checkinId: row.checkin_id, taskVersion: row.task_version };
      }),
    ),

  /**
   * For an overdue commitment: when its owner now expects it to land, with a note and progress when
   * they give them. The same people may give it as may check in (app.expect_landing, which checks
   * in through app.check_in). The plan keeps its dates until the manager uses this one.
   */
  expectLanding: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        taskId: z.uuid(),
        personId: z.uuid(),
        expectedOn: isoDay,
        percent: z.number().int().min(0).max(100).nullable().optional(),
        note: z.string().trim().max(500).nullable().optional(),
        /** The progress draft this confirms, as a check-in does. */
        draftId: z.uuid().nullable().optional(),
        /** Whoever waits for it and was named as reading this day, before it was saved. */
        tell: z.array(z.uuid()).max(200).optional(),
        waited: waitedInput.optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const said = input.waited ? await given(tx, ctx.userId, { ...input, waited: input.waited, confidence: null }, today, ctx.config.ALMODEER_TODAY) : { on: today };
        if ('checkinId' in said) return said;
        if (input.expectedOn < today) throw new TRPCError({ code: 'BAD_REQUEST', message: 'expectedInPast' });
        // Null for a client or a vendor, who says it of late work alone.
        const work = await loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
        const row = (
          await tx.execute<{ checkin_id: string; task_version: number }>(
            sql`select checkin_id, task_version from app.expect_landing(${input.taskId}, ${input.personId}, ${input.expectedOn}::date,
                  ${input.percent ?? null}::smallint, ${input.note || null}, ${input.draftId ?? null}::uuid, ${said.on}::date, ${keepsItsDate(work, input.taskId, input.expectedOn)})`,
          )
        ).rows[0]!;
        if (work && input.tell?.length) await tellLanding(tx, work, { taskId: input.taskId, personId: input.personId, checkinId: row.checkin_id, people: input.tell });
        if ('at' in said) await keepGiven(tx, row.checkin_id, said.at);
        if (input.draftId) await recordEvent(tx, { type: 'progress_draft', id: input.draftId }, 'approved');
        return { checkinId: row.checkin_id, taskVersion: row.task_version };
      }),
    ),

  /**
   * Takes back an answer its author gave today, as if it had not been given: the day or the confidence, the
   * share of the work it reported, and the draft it confirmed (app.take_back_checkin).
   */
  takeBack: orgProcedure.input(z.object({ projectId: z.uuid(), checkinId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const row = (await tx.execute<{ task_id: string; task_version: number }>(sql`select task_id, task_version from app.take_back_checkin(${input.checkinId}, ${today}::date)`)).rows[0]!;
      return { taskId: row.task_id, taskVersion: row.task_version };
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
   * For a client or vendor representative: what their people owe us and what is owed to their party
   * (`partyCommitments`, which keeps back which of our work stands before theirs, whose it is and that it is late).
   * The links are only those between these rows, so a guest learns how their own commitments and what they are owed
   * wait on one another and nothing more of the plan. A commitment of theirs that cannot start yet is never late to
   * them: it says how many pieces of the project team's come first (`needs`) and names their own side's (`heldUpBy`).
   * Who waits on a row is named only where they are of the reader's own side; for anyone else it says that the project
   * team waits (`teamWaits`; E165). A milestone delivered and waiting for their answer says so (`delivered`; E168). The
   * two parties' names let the page say plainly when one of the groups is empty, and between whom the promises are.
   */
  party: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    const { rows, links, said, ...head } = await ctx.run(async (tx) => {
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const read = await partyCommitments(tx, input.projectId, today);
      return { ...read, today, ...(await partyHead(tx, input.projectId)), said: await saidBy(tx, input.projectId, read.rows) };
    });
    return {
      ...head,
      links,
      commitments: (await withDaysOff(ctx, input.projectId, { rows, calendar: head.calendar })).map((r) => {
        if (r.relation === 'owed') return r;
        const { percent, version: _version, ...theirs } = r;
        return { ...theirs, percentComplete: percent, owners: said(r) };
      }),
    };
  }),

  /**
   * What a client's or vendor's side and ours owe each other, for their own Today
   * (docs/ui/pages/roles.md section 3): what they owe, with how many pieces of our work come first; what
   * they are owed, as it was promised; and what the contract gives them, in the clauses they may read. It
   * names nothing of our side's work, whose it is or how late: `partyCommitments` leaves it out here, on the
   * server, and not on the page.
   */
  between: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    const { rows: read, said, terms, ...head } = await ctx.run(async (tx) => {
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!today) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const { rows } = await partyCommitments(tx, input.projectId, today);
      return { rows, today, ...(await partyHead(tx, input.projectId)), said: await saidBy(tx, input.projectId, rows), terms: await partyTerms(tx, input.projectId) };
    });
    const rows = await withDaysOff(ctx, input.projectId, { rows: read, calendar: head.calendar });
    return {
      ...head,
      youOwe: rows.flatMap((r) => {
        if (r.relation !== 'owes') return [];
        const { relation: _relation, percent, waiting: _waiting, teamWaits: _teamWaits, ...piece } = r;
        return [{ ...piece, percentComplete: percent, owners: said(r) }];
      }),
      youAreOwed: rows.flatMap((r) => {
        if (r.relation !== 'owed') return [];
        const { relation: _relation, waiting: _waiting, ...piece } = r;
        return [piece];
      }),
      terms,
    };
  }),
});
