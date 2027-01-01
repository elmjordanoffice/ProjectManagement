/**
 * Matters: what needs the person, counted once (docs/ui/house-style.md section 8). The list is composed
 * under the person's own role on each project (../matters/compose.ts), so nothing here shows what their
 * own pages would not.
 */
import { addCalendarDays, ENTRY_STATUSES, isIsoDate, notHeardKey } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { composeMatters, questionsOn } from '../matters/compose';
import { todayOf } from '../living/load';
import { answerQuestion, setFinding } from '../reading/answer';
import { digestContext, fourAtATime } from '../today/procedure';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const matterKey = z.string().trim().min(1).max(200);
const versioned = z.object({ id: z.uuid(), version: z.number().int() });

export const mattersRouter = router({
  /**
   * The person's matters on one project, with what waits undated and what is coming up. The number that
   * needs them is `matters.length`, on the page, in the sidebar and on the phone's tab; All my projects
   * asks for each project and adds them (`acrossMatters`), four of theirs composed at a time. Refused
   * where they hold no role (`notOnProject`) and for an archived project.
   */
  list: fourAtATime.input(projectInput).query(({ ctx, input }) => composeMatters(digestContext(ctx), input.projectId)),

  /** Every question the contract leaves open, each with what rests on it, for Questions and issues and the brief. The managers' only. */
  questions: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    await ctx.run((tx) => requireManager(tx, input.projectId));
    return questionsOn(digestContext(ctx), input.projectId);
  }),

  /**
   * Answers one question everywhere it stands, together or not at all: the question keeps the answer as
   * a source, its issues are resolved with the answer as their note, the dependencies the person says it
   * settles are met, and work the contract dates twice keeps the date it settles on. Each is named with
   * the version they saw, and must still rest on the question.
   */
  answer: orgProcedure
    .input(
      projectInput.extend({
        key: matterKey,
        answer: z.string().trim().min(1).max(5000),
        question: versioned.nullable(),
        findings: z.array(versioned).max(20),
        dependencies: z.array(versioned).max(20),
        /** The one of the two dates it settles, for the work the question names (`OpenQuestion.dated`). */
        date: z.object({ taskId: z.uuid(), version: z.number().int(), on: isoDate }).nullable().default(null),
        /** The client gave the answer, on a call or in writing: it is the last word heard from them (../foresight/notHeard.ts). */
        fromClient: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.run((tx) => requireManager(tx, input.projectId));
      const { questions, for: client } = await questionsOn(digestContext(ctx), input.projectId);
      const open = questions.find((q) => q.key === input.key);
      const settled = input.date === null ? null : (open?.dated?.taskId === input.date.taskId && open.dated.dates.find((d) => d.on === input.date!.on)) || undefined;
      const dependencies = new Set(open?.entries.filter((e) => e.kind === 'dependency').map((e) => e.id));
      const rests =
        open !== undefined &&
        settled !== undefined &&
        (input.question?.id ?? null) === (open.question?.id ?? null) &&
        input.findings.every((f) => open.findings.some((o) => o.id === f.id)) &&
        input.dependencies.every((d) => dependencies.has(d.id)) &&
        (input.question !== null || input.findings.length > 0);
      if (!rests) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return ctx.run(async (tx) => {
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const note = input.answer.slice(0, 2000);
        const documentId = input.question ? (await answerQuestion(tx, ctx.orgId, { questionId: input.question.id, version: input.question.version, answer: input.answer })).documentId : null;
        for (const f of input.findings) await setFinding(tx, { findingId: f.id, version: f.version, status: 'resolved', note });
        const met: (typeof ENTRY_STATUSES)['dependency'][number] = 'met';
        for (const d of input.dependencies) {
          await tx.execute(sql`select app.set_entry_status(${d.id}, ${d.version}, ${met}, null, null, ${input.answer.slice(0, 500)}, ${today})`);
        }
        if (input.date && settled) {
          const rows = (
            await tx.execute<{ version: number }>(
              sql`update plan_task set deadline = ${settled.on}, deadline_source = ${settled.source}, alt_deadline = null, alt_deadline_source = null, version = version + 1, updated_at = now()
                  where id = ${input.date.taskId} and version = ${input.date.version} returning version`,
            )
          ).rows;
          await expectUpdated(tx, rows, 'plan_task', input.date.taskId);
        }
        if (input.fromClient && client) await tx.execute(sql`select app.answer_not_heard(${input.projectId}, ${notHeardKey('party', client.partyId)}, 'heard', ${input.answer.slice(0, 500)}, null)`);
        return { documentId };
      });
    }),

  /**
   * "Not yet": the client was asked and can't say yet. It is the last word heard from them, kept with its day, and the
   * question stays open with everything that rests on it.
   */
  notYet: orgProcedure.input(projectInput.extend({ key: matterKey, note: z.string().trim().min(1).max(500) })).mutation(async ({ ctx, input }) => {
    await ctx.run((tx) => requireManager(tx, input.projectId));
    const { questions, for: client } = await questionsOn(digestContext(ctx), input.projectId);
    if (!client || !questions.some((q) => q.key === input.key)) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
    await ctx.run((tx) => tx.execute(sql`select app.answer_not_heard(${input.projectId}, ${notHeardKey('party', client.partyId)}, 'heard', ${input.note}, null)`));
    return { ok: true as const };
  }),

  /** The reader opened a report that was given to them: it waits for them no longer. */
  opened: orgProcedure.input(projectInput.extend({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.open_given(${input.projectId}, ${input.id})`);
      return { ok: true as const };
    }),
  ),

  /**
   * "Not this week": the matter leaves the list, and the number, until the day given, within the next
   * two weeks; on every device, because it is kept with the person. What is put off is what the matter is
   * made of (`Matter.parts`), so it comes back sooner when anything is added to it. No day brings it back at once.
   */
  putOff: orgProcedure
    .input(projectInput.extend({ parts: z.array(matterKey).min(1).max(500), until: isoDate.nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (input.until !== null && (input.until <= today || input.until > addCalendarDays(today, 14))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        await tx.execute(sql`select app.put_off_matters(${input.projectId}, ${sql.param(input.parts)}::text[], ${input.until}::date)`);
        return { ok: true as const };
      }),
    ),
});
