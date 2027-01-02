/**
 * Matters: what needs the person, counted once (docs/ui/house-style.md section 8). The list is composed
 * under the person's own role on each project (../matters/compose.ts), so nothing here shows what their
 * own pages would not.
 */
import { addCalendarDays, ENTRY_STATUSES, isIsoDate, notHeardKey, type SettledIssue } from '@almodeer/domain';
import { clausePlace } from '@almodeer/i18n';
import { sql, type SQL, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { composeMatters, questionsOn } from '../matters/compose';
import { issuesOf, todayOf } from '../living/load';
import { answerQuestion, reopenQuestion, sayOfQuestion, setFinding } from '../reading/answer';
import { digestContext, fourAtATime } from '../today/procedure';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const matterKey = z.string().trim().min(1).max(200);
const versioned = z.object({ id: z.uuid(), version: z.number().int() });

/** The work that kept the date this issue was settled on has the contract's two dates again, the earlier first. Work that can't be told apart from other work of that day keeps its one. */
async function giveBothDates(tx: Tx, projectId: string, issue: SettledIssue): Promise<void> {
  const others = new Map(issue.quoteDates.filter((d) => d.date !== issue.holds.date).map((d) => [d.date, d]));
  const work = (await tx.execute<{ id: string; source: string | null }>(sql`select id, deadline_source as source from plan_task where project_id = ${projectId} and deadline = ${issue.holds.date} and alt_deadline is null`)).rows;
  if (others.size !== 1 || work.length !== 1) return;
  const [other] = others.values();
  const [first, second] = [
    { on: issue.holds.date, source: work[0]!.source },
    { on: other!.date, source: clausePlace('en', other!.clause, other!.document) },
  ].sort((a, b) => a.on.localeCompare(b.on));
  await tx.execute(sql`update plan_task set deadline = ${first!.on}, deadline_source = ${first!.source}, alt_deadline = ${second!.on}, alt_deadline_source = ${second!.source}, version = version + 1, updated_at = now()
                       where id = ${work[0]!.id}`);
}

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
        /** It was asked and there is no answer yet: what was said is kept beside the question, and the question stays open. */
        open: z.boolean().default(false),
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
        (input.question !== null || (input.findings.length > 0 && !input.open));
      if (!rests) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return ctx.run(async (tx) => {
        if (input.open) {
          await sayOfQuestion(tx, { questionId: input.question!.id, version: input.question!.version, said: input.answer });
          return { documentId: null };
        }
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
   * Opens a settled point again with everything its answer settled, which an answer does in one moment: the issues under the
   * question, the dependencies it met, and the work that kept one of the contract's two dates, which has both of them again. What
   * was answered stays beside the question until there is another answer. An issue that no question asked is opened by itself.
   */
  openAgain: orgProcedure
    .input(z.discriminatedUnion('of', [projectInput.extend({ of: z.literal('question'), ...versioned.shape }), projectInput.extend({ of: z.literal('finding'), ...versioned.shape })]))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const { settled } = await issuesOf(tx, input.projectId);
        const under = (table: 'finding' | 'register_entry', at: 'resolved_at' | 'updated_at', which: SQL) =>
          tx.execute<{ id: string; version: number }>(
            sql`select o.id, o.version from question q join ${sql.identifier(table)} o on o.project_id = q.project_id and o.${sql.identifier(at)} = q.answered_at
                where q.id = ${input.id} and q.project_id = ${input.projectId} and ${which}`,
          );
        const findings = input.of === 'finding' ? [input] : (await under('finding', 'resolved_at', sql`o.status = 'resolved'`)).rows;
        if (input.of === 'question') {
          await reopenQuestion(tx, { questionId: input.id, version: input.version });
          for (const d of (await under('register_entry', 'updated_at', sql`o.kind = 'dependency' and o.status = 'met'`)).rows) {
            await tx.execute(sql`select app.set_entry_status(${d.id}, ${d.version}, 'open', null, null, null, ${today})`);
          }
        }
        for (const f of findings) {
          await setFinding(tx, { findingId: f.id, version: f.version, status: 'open' });
          const issue = settled.find((i) => i.findingId === f.id);
          if (issue) await giveBothDates(tx, input.projectId, issue);
        }
        return { ok: true as const };
      }),
    ),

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
