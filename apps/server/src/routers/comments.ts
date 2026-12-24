/**
 * Comments on a subject (docs/reports-and-sponsor.md section 11.2; docs/architecture.md section 4.1):
 * the status snapshot, a register entry, a decision or a report, one thread each, with replies on
 * the same subject. Comments are internal: read and written only by members of our organisation
 * whose project role is project manager, co-manager, team member or sponsor, while they can read the
 * subject (`app.reads_comment_subject`, which runs as the caller). A client or vendor representative
 * and an observer read none, and no comment reaches a live link or an export. Comments are only
 * added; their author and time are the database's.
 */
import { sql } from '@almodeer/db';
import { projectDayOf } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { projectClock } from '../plan/clock';
import { orgProcedure, router } from '../trpc';

export const COMMENT_SUBJECTS = ['status_snapshot', 'register_entry', 'decision', 'report'] as const;
const subjectInput = z.object({ projectId: z.uuid(), subjectType: z.enum(COMMENT_SUBJECTS), subjectId: z.uuid() });

export interface CommentView {
  id: string;
  replyTo: string | null;
  authorName: string;
  mine: boolean;
  body: string;
  /** The project's day it was written. */
  on: string;
}

export const commentsRouter = router({
  /**
   * A subject's thread, oldest first, each comment on the project's day it was written, and whether the
   * reader may add to it, which nobody may on an archived project. Anyone who may not read the subject's comments gets an
   * empty thread and may not write: a guest, an observer, or someone who no longer reads the subject.
   */
  list: orgProcedure.input(subjectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const reads = (
        await tx.execute<{ ok: boolean }>(sql`select app.reads_comment_subject(${input.subjectType}, ${input.subjectId}, ${input.projectId}) as ok`)
      ).rows[0]?.ok ?? false;
      if (!reads) return { canWrite: false, comments: [] as CommentView[] };
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const rows = (
        await tx.execute<{ id: string; reply_to_id: string | null; author_name: string; mine: boolean; body: string; created_at: string }>(
          sql`select c.id, c.reply_to_id, coalesce(pe.name, u.name) as author_name, c.author_id = app.user_id() as mine, c.body, c.created_at
              from comment c join app_user u on u.id = c.author_id left join person pe on pe.project_id = c.project_id and pe.user_id = c.author_id
              where c.project_id = ${input.projectId} and c.subject_type = ${input.subjectType} and c.subject_id = ${input.subjectId}
              order by c.created_at, c.id`,
        )
      ).rows;
      const live = (await tx.execute<{ live: boolean }>(sql`select archived_at is null as live from project where id = ${input.projectId}`)).rows[0]?.live ?? false;
      return {
        canWrite: live,
        comments: rows.map((r): CommentView => ({ id: r.id, replyTo: r.reply_to_id, authorName: r.author_name, mine: r.mine, body: r.body, on: projectDayOf(clock, r.created_at) })),
      };
    }),
  ),

  /** Adds a comment, or a reply to one on the same subject, as the person writing it. */
  add: orgProcedure.input(subjectInput.extend({ replyTo: z.uuid().nullable().default(null), body: z.string().trim().min(1).max(2000) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const reads = (
        await tx.execute<{ ok: boolean }>(sql`select app.reads_comment_subject(${input.subjectType}, ${input.subjectId}, ${input.projectId}) as ok`)
      ).rows[0]?.ok ?? false;
      if (!reads) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const id = (
        await tx.execute<{ id: string }>(
          sql`insert into comment (id, org_id, project_id, subject_type, subject_id, reply_to_id, author_id, body)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.subjectType}, ${input.subjectId}, ${input.replyTo}, app.user_id(), ${input.body}) returning id`,
        )
      ).rows[0]!.id;
      return { id };
    }),
  ),
});
