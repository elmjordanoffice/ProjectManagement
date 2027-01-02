/**
 * Tasks: progress, activity (comments with mentions and files, check-ins and changes) and workload.
 * Anyone who sees the plan comments; the people on a task and the managers update its progress;
 * workload is the managers' view, and a team member sees their own.
 */
import { sql, type Tx } from '@almodeer/db';
import { findMentions, projectDayOf, type Confidence, isoDay } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { projectClock } from '../plan/clock';
import { computePlan, readPlan, todayIn, workloadScope } from '../plan/snapshot';
import { workload } from '../plan/workload';
import { signLink } from '../transfer/links';
import { attachmentPath, MAX_COMMENT_FILES } from '../uploads';

const taskInput = z.object({ taskId: z.uuid() });
/** A comment's text: may be empty when files go with it. */
const commentBody = z.string().trim().max(5000);
const commentInput = z.object({ body: commentBody, files: z.array(z.uuid()).max(MAX_COMMENT_FILES).default([]) });

/** What a change in a task's history was, by field name only: the audit log never holds names or notes. */
export type HistoryChange =
  | 'created' | 'deleted' | 'name' | 'duration' | 'dates' | 'constraint' | 'deadline' | 'progress' | 'outline' | 'order' | 'notes' | 'owedTo'
  | 'linkAdded' | 'linkChanged' | 'linkRemoved' | 'assigned' | 'allocationChanged' | 'unassigned' | 'commented' | 'commentDeleted' | 'restored';

/** One entry in a task's activity, with the project's day it was made on: a check-in's own, and otherwise the day of its time. */
export type ActivityItem = ActivityEntry & { on: string };

type ActivityEntry =
  | {
      kind: 'comment';
      id: string;
      at: Date;
      authorName: string | null;
      mine: boolean;
      body: string;
      editedAt: Date | null;
      mentions: { personId: string; name: string }[];
      files: { id: string; fileName: string; fileSize: number; mine: boolean }[];
    }
  | {
      kind: 'checkin';
      id: string;
      at: Date;
      personName: string;
      confidence: Confidence;
      percent: number | null;
      note: string | null;
      noteSource: 'owner' | 'draft' | null;
      checkedOn: string;
      /** The project's day it was recorded on, where it was given without a connection on a day before. */
      recordedOn: string | null;
      recordedBy: string | null;
      expectedOn: string | null;
    }
  | { kind: 'change'; id: string; at: Date; actorName: string | null; changes: HistoryChange[] };

/**
 * The audit log as activity entries: rows written together (one save, so one moment) by the same
 * person read as one change. A task that comes back after being deleted reads as restored.
 */
export function groupChanges(rows: readonly { at: Date; actor_id: string | null; actor_name: string | null; action: string; details: Record<string, unknown> }[]) {
  const oldestFirst = [...rows].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const out: Extract<ActivityEntry, { kind: 'change' }>[] = [];
  let deleted = false;
  for (const r of oldestFirst) {
    let changes = historyChanges(r.action, r.details ?? {}).filter((c) => c !== 'commented');
    if (changes.includes('deleted')) deleted = true;
    else if (deleted && changes.includes('created')) changes = changes.map((c) => (c === 'created' ? 'restored' : c));
    if (changes.length === 0) continue;
    const at = new Date(r.at);
    const last = out[out.length - 1];
    if (last && last.at.getTime() === at.getTime() && last.actorName === r.actor_name) {
      for (const c of changes) if (!last.changes.includes(c)) last.changes.push(c);
    } else out.push({ kind: 'change', id: `change:${at.toISOString()}:${r.actor_id ?? ''}`, at, actorName: r.actor_name, changes });
  }
  return out;
}

/** Finds the people a comment names and keeps them with it. */
async function saveMentions(tx: Tx, orgId: string, projectId: string, commentId: string, body: string): Promise<void> {
  if (!body.includes('@')) return;
  const people = (await tx.execute<{ id: string; name: string }>(sql`select id, name from person where project_id = ${projectId}`)).rows;
  const named = [...new Set(findMentions(body, people).map((m) => m.personId))];
  if (named.length === 0) return;
  await tx.execute(sql`insert into task_comment_mention (org_id, project_id, comment_id, person_id)
                       values ${sql.join(named.map((id) => sql`(${orgId}, ${projectId}, ${commentId}, ${id})`), sql`, `)}`);
}

function historyChanges(action: string, details: Record<string, unknown>): HistoryChange[] {
  switch (action) {
    case 'plan_task.insert':
      return ['created'];
    case 'plan_task.delete':
      return ['deleted'];
    case 'plan_task.update':
      return ((details.changed as string[] | undefined) ?? [])
        .map((c) => (c === 'owed_to' ? 'owedTo' : c))
        .filter((c): c is HistoryChange => ['name', 'duration', 'dates', 'constraint', 'deadline', 'progress', 'outline', 'order', 'notes', 'owedTo'].includes(c));
    case 'task_link.insert':
      return ['linkAdded'];
    case 'task_link.update':
      return ['linkChanged'];
    case 'task_link.delete':
      return ['linkRemoved'];
    case 'task_assignment.insert':
      return ['assigned'];
    case 'task_assignment.update':
      return ['allocationChanged'];
    case 'task_assignment.delete':
      return ['unassigned'];
    case 'task_comment.insert':
      return ['commented'];
    case 'task_comment.delete':
      return ['commentDeleted'];
    default:
      return [];
  }
}

export const tasksRouter = router({
  /**
   * Marks a task not started, in progress or done, or sets its percent complete. Done is 100%;
   * not started is 0%. The database decides who may (app.update_task_progress).
   */
  updateProgress: orgProcedure
    .input(
      z
        .object({
          taskId: z.uuid(),
          version: z.number().int(),
          status: z.enum(['not_started', 'in_progress', 'done']).optional(),
          percent: z.number().int().min(0).max(100).optional(),
        })
        .refine((i) => i.status !== undefined || i.percent !== undefined, { message: 'nothingToChange' }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = (
          await tx.execute<{ version: number }>(
            sql`select app.update_task_progress(${input.taskId}, ${input.version}, ${input.status ?? null}::task_status, ${input.percent ?? null}::smallint) as version`,
          )
        ).rows[0]!;
        return { version: row.version };
      }),
    ),

  /**
   * Everything that happened on a task, oldest first (UX-55): comments with the people they name
   * and their files, check-ins, and changes to the plan. Changes saved together read as one entry;
   * a comment's own "commented" change is left out, since the comment is there.
   */
  activity: orgProcedure.input(taskInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = (await tx.execute<{ project_id: string }>(sql`select project_id from plan_task where id = ${input.taskId}`)).rows[0];
      if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const comments = (
        await tx.execute<{ id: string; author_id: string; author_name: string | null; body: string; created_at: Date; edited_at: Date | null }>(
          sql`select c.id, c.author_id, u.name as author_name, c.body, c.created_at, c.edited_at
              from task_comment c left join app_user u on u.id = c.author_id
              where c.task_id = ${input.taskId} order by c.created_at, c.id`,
        )
      ).rows;
      const mentions = (
        await tx.execute<{ comment_id: string; person_id: string; name: string }>(
          sql`select m.comment_id, m.person_id, pe.name from task_comment_mention m join person pe on pe.id = m.person_id
              join task_comment c on c.id = m.comment_id where c.task_id = ${input.taskId}`,
        )
      ).rows;
      const files = (
        await tx.execute<{ id: string; comment_id: string | null; file_name: string; file_size: number; uploaded_by: string; created_at: Date }>(
          sql`select id, comment_id, file_name, file_size, uploaded_by, created_at from task_attachment
              where task_id = ${input.taskId} and comment_id is not null order by created_at, id`,
        )
      ).rows;
      const checkins = (
        await tx.execute<{
          id: string; person_name: string; confidence: string; percent_complete: number | null; note: string | null; note_source: string | null;
          checked_on: string; given_at: Date | null; created_at: Date; expected_on: string | null; recorded_by: string | null;
        }>(
          sql`select c.id, pe.name as person_name, c.confidence, c.percent_complete, c.note, c.note_source, c.checked_on::text, c.given_at, c.created_at, c.expected_on::text,
                     case when c.created_by is distinct from pe.user_id then u.name end as recorded_by
              from commitment_checkin c join person pe on pe.id = c.person_id left join app_user u on u.id = c.created_by
              where c.task_id = ${input.taskId}`,
        )
      ).rows;
      const audit = (
        await tx.execute<{ at: Date; actor_id: string | null; actor_name: string | null; action: string; details: Record<string, unknown> }>(
          sql`select at, actor_id, actor_name, action, details from app.task_history(${input.taskId})`,
        )
      ).rows;

      const clock = await projectClock(tx, task.project_id, ctx.config.ALMODEER_TODAY);
      const recordedLater = (c: (typeof checkins)[number]) => (c.given_at && projectDayOf(clock, c.created_at) > c.checked_on ? projectDayOf(clock, c.created_at) : null);
      const file = (f: (typeof files)[number]) => ({ id: f.id, fileName: f.file_name, fileSize: f.file_size, mine: f.uploaded_by === ctx.userId });
      const entries: ActivityEntry[] = [
        ...comments.map((c) => ({
          kind: 'comment' as const,
          id: c.id,
          at: new Date(c.created_at),
          authorName: c.author_name,
          mine: c.author_id === ctx.userId,
          body: c.body,
          editedAt: c.edited_at ? new Date(c.edited_at) : null,
          mentions: mentions.filter((m) => m.comment_id === c.id).map((m) => ({ personId: m.person_id, name: m.name })),
          files: files.filter((f) => f.comment_id === c.id).map(file),
        })),
        ...checkins.map((c) => ({
          kind: 'checkin' as const,
          id: c.id,
          at: new Date(c.created_at),
          personName: c.person_name,
          confidence: c.confidence as Confidence,
          percent: c.percent_complete,
          note: c.note,
          noteSource: c.note_source as 'owner' | 'draft' | null,
          checkedOn: c.checked_on,
          recordedOn: recordedLater(c),
          recordedBy: c.recorded_by,
          expectedOn: c.expected_on,
        })),
        // A check-in saves the percent on the task as well; that change says nothing the check-in does not.
        ...groupChanges(audit).filter((g) => !(g.changes.every((c) => c === 'progress') && checkins.some((c) => new Date(c.created_at).getTime() === g.at.getTime()))),
      ];
      const order = { comment: 0, checkin: 1, change: 2 };
      entries.sort((a, b) => a.at.getTime() - b.at.getTime() || order[a.kind] - order[b.kind]);
      const items = entries.map((e): ActivityItem => ({ ...e, on: e.kind === 'checkin' ? e.checkedOn : projectDayOf(clock, e.at) }));
      return { items, files: files.map(file) };
    }),
  ),

  /**
   * A comment, with the people it names ("@" and a name of someone on the project) and the files
   * uploaded for it. Text is needed unless there are files. Anyone who sees the plan comments.
   */
  addComment: orgProcedure.input(commentInput.extend({ taskId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = (await tx.execute<{ project_id: string }>(sql`select project_id from plan_task where id = ${input.taskId}`)).rows[0];
      if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (!input.body && input.files.length === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const row = (
        await tx.execute<{ id: string }>(sql`insert into task_comment (id, org_id, project_id, task_id, author_id, body)
                                             values (app.uuidv7(), ${ctx.orgId}, ${task.project_id}, ${input.taskId}, ${ctx.userId}, ${input.body})
                                             returning id`)
      ).rows[0]!;
      await saveMentions(tx, ctx.orgId, task.project_id, row.id, input.body);
      if (input.files.length > 0) {
        // Only the person's own files, uploaded for this task and not yet sent (row-level security agrees).
        const taken = await tx.execute(sql`update task_attachment set comment_id = ${row.id}
                                           where id = any(${sql.param(input.files)}::uuid[]) and task_id = ${input.taskId} and comment_id is null and uploaded_by = ${ctx.userId}
                                           returning id`);
        if (taken.rows.length !== input.files.length) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      }
      return { id: row.id };
    }),
  ),

  /** Only the author edits or deletes a comment; row-level security refuses anyone else. Its mentions follow the new text. */
  editComment: orgProcedure.input(z.object({ commentId: z.uuid(), body: commentBody })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ project_id: string; files: number }>(
          sql`update task_comment set body = ${input.body}, edited_at = now() where id = ${input.commentId}
              returning project_id, (select count(*)::int from task_attachment f where f.comment_id = task_comment.id) as files`,
        )
      ).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (!input.body && row.files === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      await tx.execute(sql`delete from task_comment_mention where comment_id = ${input.commentId}`);
      await saveMentions(tx, ctx.orgId, row.project_id, input.commentId, input.body);
      return { ok: true as const };
    }),
  ),

  /** Its author can put it back for a day (`putBackComment`); to everybody else it is gone. */
  deleteComment: orgProcedure.input(z.object({ commentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.remove_line('comment', ${input.commentId})`);
      return { ok: true as const };
    }),
  ),

  /** Puts back a comment its author removed, as it was: its files, the people it names and its day. */
  putBackComment: orgProcedure.input(z.object({ commentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.put_line_back(${input.commentId})`);
      return { ok: true as const };
    }),
  ),

  /** Takes back a file uploaded for a comment not yet sent; only its uploader can. */
  removeAttachment: orgProcedure.input(z.object({ attachmentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const taken = (await tx.execute<{ file_key: string }>(sql`delete from task_attachment where id = ${input.attachmentId} and comment_id is null returning file_key`)).rows[0];
      if (!taken) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await tx.execute(sql`select app.let_file_go(${taken.file_key})`);
      return { ok: true as const };
    }),
  ),

  /**
   * A five-minute link to a file on a comment, for someone who sees it now. The download checks
   * again, as the same person, when the link is used (uploads.ts).
   */
  attachmentLink: orgProcedure.input(z.object({ attachmentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<{ id: string }>(sql`select id from task_attachment where id = ${input.attachmentId}`)).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { url: signLink(ctx.config.FILE_SIGNING_SECRET, attachmentPath(row.id), {}, { userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),

  /**
   * Each person's working days per week against the days they can work. The manager and
   * co-manager see everyone; a team member on the team list sees only their own load
   * (workloadScope, which the plan also reports so the app offers the view only to them).
   */
  workload: orgProcedure
    .input(z.object({ projectId: z.uuid(), from: isoDay.optional(), weeks: z.number().int().min(1).max(26).default(8) }))
    .query(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const data = await readPlan(tx, input.projectId, ctx.userId);
        if (!data) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const me = data.people.find((p) => p.user_id === ctx.userId);
        const scope = workloadScope(data.project, me);
        if (!scope) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const today = todayIn(data.project.time_zone, ctx.config.ALMODEER_TODAY);
        const { snapshot, calendar } = computePlan(data, today);
        const from = input.from ?? (snapshot.projectStart > today ? snapshot.projectStart : today);
        return {
          scope,
          ...workload(snapshot, calendar, { from, weeks: input.weeks, personIds: scope === 'everyone' ? undefined : [me!.id] }),
        };
      }),
    ),
});
