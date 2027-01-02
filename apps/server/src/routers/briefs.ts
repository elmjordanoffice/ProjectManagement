/**
 * Meeting briefs (docs/commitments.md section 7), for the manager and co-manager. A brief is
 * composed from current data whenever it is read; Deputy chooses the one difficult topic in a
 * background job, and without Deputy the topic is chosen by rule.
 */
import { sql } from '@almodeer/db';
import { MEETING_WITH, isoDay } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { deputyHasTime } from '../deputyDay';
import { briefView, composeMeetingBrief, readBrief } from '../commitments/brief';
import { projectToday } from '../commitments/load';
import { composeCall, composeMeeting, composeTopics } from '../matters/call';
import { digestContext } from '../today/procedure';

const language = z.enum(['en', 'ar']);

export const briefsRouter = router({
  /**
   * The brief for a call with the client, from the questions open now (../matters/call.ts): what to ask,
   * what was answered today, and what each side owes. Read beside someone else, so it holds no
   * colleague's name, no share done and no forecast.
   */
  forCall: orgProcedure.input(z.object({ projectId: z.uuid() })).query(async ({ ctx, input }) => {
    await ctx.run((tx) => requireManager(tx, input.projectId));
    return composeCall(digestContext(ctx), input.projectId);
  }),

  /** What the client is likely to ask on it, with our own forecast: asked for only when the manager opens the locked row. */
  forCallAlone: orgProcedure.input(z.object({ projectId: z.uuid() })).query(async ({ ctx, input }) => {
    await ctx.run((tx) => requireManager(tx, input.projectId));
    return composeTopics(digestContext(ctx), input.projectId);
  }),

  /** The project's briefs, the soonest meeting first; past meetings after the coming ones. */
  list: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const today = (await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY))!;
      const rows = (
        await tx.execute<{
          id: string; meets_on: string; with_kind: (typeof MEETING_WITH)[number]; party_name: string | null; title: string | null; topic_status: string | null; has_topic: boolean;
        }>(
          sql`select b.id, b.meets_on::text, b.with_kind, pa.name as party_name, b.title, b.topic_status, b.topic is not null as has_topic
              from meeting_brief b left join party pa on pa.id = b.party_id
              where b.project_id = ${input.projectId} order by b.meets_on, b.created_at`,
        )
      ).rows.map((r) => ({
        id: r.id,
        meetsOn: r.meets_on,
        with: r.with_kind,
        partyName: r.party_name,
        title: r.title,
        past: r.meets_on < today,
        // Deputy's part, for the Deputy panel (UX-16): choosing the difficult topic, or chosen.
        topic: r.topic_status === 'queued' || r.topic_status === 'running' ? ('working' as const) : r.topic_status === 'succeeded' && r.has_topic ? ('chosen' as const) : null,
      }));
      return [...rows.filter((r) => !r.past), ...rows.filter((r) => r.past).reverse()];
    }),
  ),

  /** Prepares a brief for a meeting. With Deputy set up, it starts choosing the difficult topic. */
  create: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        with: z.enum(MEETING_WITH),
        partyId: z.uuid().nullable().optional(),
        meetsOn: isoDay,
        title: z.string().trim().min(1).max(200).nullable().optional(),
        language,
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const needsParty = input.with === 'client' || input.with === 'vendor';
        if (needsParty !== Boolean(input.partyId)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        if (input.partyId) {
          const kind = (await tx.execute<{ kind: string }>(sql`select kind from party where id = ${input.partyId} and project_id = ${input.projectId}`)).rows[0]?.kind;
          if (kind !== input.with) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        }
        const deputy = ctx.ai().available;
        const id = (
          await tx.execute<{ id: string }>(
            sql`insert into meeting_brief (id, org_id, project_id, meets_on, with_kind, party_id, title, created_by,
                                           topic_status, topic_language, topic_requested_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.meetsOn}, ${input.with}, ${input.partyId ?? null}, ${input.title || null}, app.user_id(),
                        ${deputy ? 'queued' : null}::run_status, ${deputy ? input.language : null}::locale, ${deputy ? ctx.userId : null}::uuid)
                returning id`,
          )
        ).rows[0]!.id;
        if (deputy) await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'brief_topic', ${id}, app.user_id())`);
        return { id, deputy };
      }),
    ),

  /** The brief composed from the project as it is now: `sheet` is what whoever the meeting is with may read, and the rest, the difficult topic and the answers to bring back with it, is the manager's own. */
  get: orgProcedure.input(z.object({ briefId: z.uuid() })).query(async ({ ctx, input }) => {
    const composed = await ctx.run(async (tx) => {
      const row = await readBrief(tx, input.briefId);
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return composeMeetingBrief(tx, row, ctx.userId, ctx.config.ALMODEER_TODAY);
    });
    if (!composed) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
    const view = briefView(composed, ctx.ai().available);
    return { ...view, ...(await composeMeeting(digestContext(ctx), composed, view.topic)) };
  }),

  /** Asks Deputy to choose the difficult topic again, from the brief as it is now. */
  chooseTopic: orgProcedure.input(z.object({ briefId: z.uuid(), version: z.number().int(), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await readBrief(tx, input.briefId);
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, row.project_id);
      if (!ctx.ai().available) throw new TRPCError({ code: 'BAD_REQUEST', message: 'deputyOff' });
      await deputyHasTime(tx, ctx.config);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update meeting_brief set topic_status = 'queued', topic = null, topic_fingerprint = null, topic_error = null, topic_model = null,
                topic_prompt_version = null, topic_language = ${input.language}, topic_requested_by = app.user_id(), updated_at = now(), version = version + 1
              where id = ${input.briefId} and version = ${input.version} and topic_status is distinct from 'queued' and topic_status is distinct from 'running'
              returning version`,
        )
      ).rows;
      const version = await expectUpdated(tx, rows, 'meeting_brief', input.briefId);
      await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'brief_topic', ${input.briefId}, app.user_id())`);
      return { version };
    }),
  ),

  delete: orgProcedure.input(z.object({ briefId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (await tx.execute(sql`delete from meeting_brief where id = ${input.briefId} returning id`)).rows;
      if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),
});
