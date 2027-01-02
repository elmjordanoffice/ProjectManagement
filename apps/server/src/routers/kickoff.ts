/**
 * The two kickoff drafts: the deck outline and the first email to the client. Deputy drafts both
 * from the approved charter; the manager edits them. Almodeer sends nothing. "Mark as sent" records
 * that the project manager sent the email from their own mail, after which it no longer changes.
 */
import { sql, type Tx } from '@almodeer/db';
import { FIXTURE_MODEL, PLANNING_PROMPT_VERSIONS } from '@almodeer/ai';
import { ClientEmail, KICKOFF_DRAFTS, KickoffOutline, parsePlanContent, type KickoffDraftKind, type PlanRef } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { deputyHasTime } from '../deputyDay';
import { recordEvent } from '../living/actions';
import { dayOrNone, projectClock } from '../plan/clock';
import { startedOf } from '../plans/started';

const projectInput = z.object({ projectId: z.uuid() });
const kindInput = z.enum(KICKOFF_DRAFTS);
const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

type RunState = 'queued' | 'running' | 'succeeded' | 'failed';

async function approvedCharterLanguage(tx: Tx, projectId: string): Promise<'en' | 'ar' | null> {
  const row = (
    await tx.execute<{ content: unknown }>(
      sql`select v.content from plan_document d join plan_version v on v.id = d.approved_version_id where d.project_id = ${projectId} and d.kind = 'charter'`,
    )
  ).rows[0];
  return row ? parsePlanContent('charter', row.content).language : null;
}

/** The sources an edited draft keeps: those Deputy linked, never new ones. */
function keptRefs(next: readonly PlanRef[], prev: readonly PlanRef[] | undefined): PlanRef[] {
  if (!prev) return [];
  const wanted = new Set(next.map((r) => `${r.kind}:${r.id}`));
  return prev.filter((r) => wanted.has(`${r.kind}:${r.id}`));
}

/** The values still worth checking: those Deputy flagged that the edited text still contains. */
const stillPresent = (values: readonly string[], text: string) => values.filter((v) => text.includes(v));

export const kickoffRouter = router({
  state: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const roles = (
        await tx.execute<{ manages: boolean; approves: boolean }>(
          sql`select app.manages_project(${input.projectId}) as manages, app.is_project_manager(${input.projectId}) as approves`,
        )
      ).rows[0];
      if (!roles?.manages) return { visible: false as const };
      const drafts = (
        await tx.execute<{
          kind: KickoffDraftKind; id: string; content: unknown; version: number; sent_at: Date | null; sender: string | null; model: string | null;
        }>(sql`select k.kind, k.id, k.content, k.version, k.sent_at, u.name as sender, r.model
               from kickoff_draft k left join app_user u on u.id = k.sent_by left join plan_run r on r.id = k.run_id
               where k.project_id = ${input.projectId}`)
      ).rows;
      const runs = (
        await tx.execute<{ kickoff_kind: KickoffDraftKind; status: RunState; error_code: string | null }>(
          sql`select distinct on (kickoff_kind) kickoff_kind, status, error_code from plan_run
              where project_id = ${input.projectId} and kind = 'kickoff' order by kickoff_kind, created_at desc, id desc`,
        )
      ).rows;
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return {
        visible: true as const,
        today: clock.today,
        canMarkSent: roles.approves,
        ai: { available: ctx.ai().available },
        /** The work has started, and the day the kick-off was held, so the page never says these come first. */
        started: await startedOf(tx, input.projectId),
        charterApproved: (await approvedCharterLanguage(tx, input.projectId)) !== null,
        drafts: KICKOFF_DRAFTS.map((kind) => {
          const d = drafts.find((x) => x.kind === kind);
          const run = runs.find((r) => r.kickoff_kind === kind);
          return {
            kind,
            run: run ? { status: run.status, errorCode: run.error_code } : null,
            draft: d
              ? {
                  id: d.id,
                  rowVersion: d.version,
                  outline: kind === 'kickoff_outline' ? KickoffOutline.parse(d.content) : null,
                  email: kind === 'client_email' ? ClientEmail.parse(d.content) : null,
                  sentOn: dayOrNone(clock, d.sent_at),
                  sentBy: d.sender,
                  handWritten: d.model === FIXTURE_MODEL,
                }
              : null,
          };
        }),
      };
    }),
  ),

  /** Asks Deputy to draft one of the two, from the approved charter, in its language unless another is asked for. A draft already there is replaced; a sent email is not. */
  draft: orgProcedure.input(projectInput.extend({ kind: kindInput, language: z.enum(['en', 'ar']).optional() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const ai = ctx.ai();
      if (!ai.available) throw bad('aiNotConfigured');
      await deputyHasTime(tx, ctx.config);
      const charterIn = await approvedCharterLanguage(tx, input.projectId);
      if (!charterIn) throw bad('needsCharter');
      const sent = (
        await tx.execute(sql`select 1 from kickoff_draft where project_id = ${input.projectId} and kind = ${input.kind} and sent_at is not null`)
      ).rows.length;
      if (sent) throw bad('emailSent');
      const open = (
        await tx.execute(sql`select 1 from plan_run where project_id = ${input.projectId} and kind = 'kickoff' and kickoff_kind = ${input.kind} and status in ('queued', 'running')`)
      ).rows.length;
      if (open) throw bad('drafting');
      const promptVersion = input.kind === 'kickoff_outline' ? PLANNING_PROMPT_VERSIONS.draft_kickoff_outline : PLANNING_PROMPT_VERSIONS.draft_client_email;
      const runId = (
        await tx.execute<{ id: string }>(sql`insert into plan_run (id, org_id, project_id, kind, kickoff_kind, language, effort, prompt_version, requested_by)
                                             values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 'kickoff', ${input.kind}, ${input.language ?? charterIn}, ${ai.effort}, ${promptVersion}, app.user_id())
                                             returning id`)
      ).rows[0]!.id;
      await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'draft_kickoff', ${runId}, app.user_id())`);
      return { runId };
    }),
  ),

  /** Saves the manager's edit of a draft. */
  edit: orgProcedure
    .input(projectInput.extend({ kind: kindInput, rowVersion: z.number().int(), content: z.unknown() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const row = (
          await tx.execute<{ id: string; content: unknown; sent_at: Date | null }>(
            sql`select id, content, sent_at from kickoff_draft where project_id = ${input.projectId} and kind = ${input.kind}`,
          )
        ).rows[0];
        if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        if (row.sent_at) throw bad('emailSent');
        let content: KickoffOutline | ClientEmail;
        if (input.kind === 'kickoff_outline') {
          const prev = KickoffOutline.parse(row.content);
          const next = KickoffOutline.safeParse(input.content);
          if (!next.success) throw bad('invalid');
          const before = new Map(prev.slides.map((s) => [s.id, s]));
          const slides = next.data.slides.map((s) => ({
            ...s,
            title: s.title.trim(),
            points: s.points.map((p) => p.trim()).filter(Boolean),
            refs: keptRefs(s.refs, before.get(s.id)?.refs),
          }));
          const text = slides.flatMap((s) => [s.title, ...s.points]).join('\n');
          content = KickoffOutline.parse({ language: prev.language, slides, unverified: stillPresent(prev.unverified, text) });
        } else {
          const prev = ClientEmail.parse(row.content);
          const next = ClientEmail.safeParse(input.content);
          if (!next.success) throw bad('invalid');
          const subject = next.data.subject.trim();
          const body = next.data.body.trim();
          content = ClientEmail.parse({ language: prev.language, subject, body, refs: keptRefs(next.data.refs, prev.refs), unverified: stillPresent(prev.unverified, `${subject}\n${body}`) });
        }
        const rows = (
          await tx.execute<{ version: number }>(sql`update kickoff_draft set content = ${JSON.stringify(content)}::jsonb, updated_at = now(), version = version + 1
                                                    where id = ${row.id} and version = ${input.rowVersion} and sent_at is null returning version`)
        ).rows;
        return { rowVersion: await expectUpdated(tx, rows, 'kickoff_draft', row.id) };
      }),
    ),

  /** Records that the project manager sent the email from their own mail. It counts as raising the open issues with the client. */
  markSent: orgProcedure.input(projectInput.extend({ rowVersion: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const approves = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${input.projectId}) as ok`)).rows[0]?.ok;
      if (!approves) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const row = (
        await tx.execute<{ id: string; sent_at: Date | null }>(sql`select id, sent_at from kickoff_draft where project_id = ${input.projectId} and kind = 'client_email'`)
      ).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (row.sent_at) throw bad('emailSent');
      const rows = (
        await tx.execute<{ version: number }>(sql`update kickoff_draft set sent_by = app.user_id(), sent_at = now(), updated_at = now(), version = version + 1
                                                  where id = ${row.id} and version = ${input.rowVersion} and sent_at is null returning version`)
      ).rows;
      const rowVersion = await expectUpdated(tx, rows, 'kickoff_draft', row.id);
      await recordEvent(tx, { type: 'kickoff_draft', id: row.id }, 'approved');
      return { rowVersion };
    }),
  ),
});
