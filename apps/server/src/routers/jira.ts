/**
 * Importing from Jira (docs/delivery-and-agile.md section 16; decision E58): the preview of what a
 * Jira file the manager chose would bring into the backlog, the import as one change, and its undo.
 * The file was read and kept when it was sent (jira/routes.ts); each step reads it again under its
 * fingerprint and works out every row against the project as it is now, so what the manager saw is
 * what is written. The project's managers only: the database refuses anyone else as well
 * (app.apply_jira_import, app.undo_jira_import and the policies of jira_import).
 */
import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { runReading } from '../apart';
import { todayOf } from '../living/load';
import { jiraProject, storedJira } from '../jira/load';
import { jiraChoicesInput, planJiraImport } from '../jira/mapping';
import { storedFileInput } from '../storedFile';
import { orgProcedure, router } from '../trpc';

const fileInput = z.object({ projectId: z.uuid(), file: storedFileInput });

export const jiraRouter = router({
  /** What importing the file would do, with the choices made so far: nothing is written. */
  preview: orgProcedure.input(fileInput.extend({ choices: jiraChoicesInput.default({ statuses: {}, versions: {}, types: {}, dueDates: false }) })).query(({ ctx, input }) =>
    runReading(ctx, async (tx) => {
      const project = await jiraProject(tx, input.projectId);
      const file = await storedJira(ctx.files, ctx.orgId, input.file);
      const plan = planJiraImport(file, project, input.choices);
      return {
        fileName: input.file.name,
        ...plan.preview,
        columns: project.columns,
        releases: project.releases,
        undecided: plan.undecided,
      };
    }),
  ),

  /**
   * Brings the file's issues into the backlog as one change, once every status has a column, every
   * fix version a release or none and every other issue type a kind. Issues already here are skipped
   * by their key. Returns the import, which its undo names.
   */
  importIssues: orgProcedure.input(fileInput.extend({ choices: jiraChoicesInput })).mutation(({ ctx, input }) =>
    runReading(ctx, async (tx) => {
      const project = await jiraProject(tx, input.projectId);
      const file = await storedJira(ctx.files, ctx.orgId, input.file);
      const plan = planJiraImport(file, project, input.choices);
      if (plan.invalid) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const { statuses, versions, types } = plan.undecided;
      if (statuses.length + versions.length + types.length > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'undecided' });
      if (plan.rows.length === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'alreadyHere' });
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const payload = {
        file: { key: input.file.key, sha256: input.file.sha256, name: input.file.name, format: file.format },
        choices: input.choices,
        read: file.issues.length,
        here: plan.preview.alreadyHere,
        leftOut: plan.preview.leftOut,
        releases: plan.releases,
        rows: plan.rows,
        links: plan.links,
      };
      const id = (
        await tx.execute<{ id: string }>(sql`select app.apply_jira_import(${input.projectId}, ${JSON.stringify(payload)}::jsonb, ${today}::date) as id`)
      ).rows[0]!.id;
      return { importId: id, imported: plan.rows.length, alreadyHere: plan.preview.alreadyHere };
    }),
  ),

  /**
   * The import that stands, most recent first, for the banner on Plan → Backlog that offers its undo until
   * it is dismissed. Only the managers read jira_import; anyone else gets none.
   */
  latest: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ id: string; imported: number; epics: number; stories: number; bugs: number; tasks: number; subtasks: number; to_do: number }>(
          sql`with last as (select id, issues_imported, tasks from jira_import where project_id = ${input.projectId} and undone_at is null order by imported_at desc, id desc limit 1)
              select last.id, last.issues_imported as imported,
                     count(*) filter (where t.kind = 'epic')::int as epics,
                     count(*) filter (where t.kind = 'story')::int as stories,
                     count(*) filter (where t.kind = 'bug')::int as bugs,
                     count(*) filter (where t.kind = 'task' and t.backlog_rank is not null)::int as tasks,
                     count(*) filter (where t.kind = 'task' and t.backlog_rank is null)::int as subtasks,
                     count(*) filter (where t.backlog_rank is not null and t.status <> 'done')::int as to_do
              from last left join plan_task t on t.project_id = ${input.projectId} and last.tasks ? t.id::text
              group by last.id, last.issues_imported`,
        )
      ).rows[0];
      if (!row) return null;
      const { id, imported, to_do: toDo, ...kinds } = row;
      // An issue of another type came in as a story or a task.
      return { importId: id, imported, kinds: { ...kinds, others: 0 }, toDo };
    }),
  ),

  /** Takes an import back out as one change, while nobody has worked on what it brought in since. */
  undo: orgProcedure.input(z.object({ projectId: z.uuid(), importId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<{ project_id: string }>(sql`select project_id from jira_import where id = ${input.importId}`)).rows[0];
      if (!row || row.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const removed = (await tx.execute<{ n: number }>(sql`select app.undo_jira_import(${input.importId}) as n`)).rows[0]!.n;
      return { removed };
    }),
  ),
});
