/**
 * What Deputy did (docs/living-plans.md 12.1): the latest jobs of a project, what each was about,
 * how much was kept and dropped, and what became of it. Row-level security decides whose: the
 * managers read all of it, the team and the sponsor their own, and nobody else any. It returns no
 * prompt, no answer text, no model name and no score: only whether a test answer was hand-written.
 */
import { FIXTURE_MODEL } from '@almodeer/ai';
import { sql, schema } from '@almodeer/db';
import { z } from 'zod';
import { projectToday } from '../commitments/load';
import { orgProcedure, router } from '../trpc';

/** How many actions the panel lists at a time. */
const PAGE = 50;

type ActionRow = {
  id: string;
  task: schema.AssistantTask;
  subject_type: schema.AssistantSubject;
  subject_id: string;
  requested_by_name: string | null;
  status: 'succeeded' | 'failed';
  error: string | null;
  kept: number;
  dropped: number;
  hand_written: boolean;
  created_at: Date;
  on: string;
  events: { event: 'approved' | 'rejected' | 'superseded'; at: string }[];
};

export const deputyRouter = router({
  actions: orgProcedure.input(z.object({ projectId: z.uuid(), cursor: z.uuid().optional() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!today) return { actions: [], nextCursor: null };
      const rows = (
        await tx.execute<ActionRow>(sql`
          select a.id, a.task, a.subject_type, a.subject_id, u.name as requested_by_name, a.status, a.error, a.kept, a.dropped,
                 coalesce(a.model = ${FIXTURE_MODEL}, false) as hand_written, a.created_at,
                 -- The project's day, as every date on the living screens is. A job run on the real calendar's today ran on
                 -- the project's today: the same day in production, the pinned day under a clock pinned for development and tests.
                 (case when (a.created_at at time zone p.time_zone)::date = (now() at time zone p.time_zone)::date then ${today}::date
                       else least((a.created_at at time zone p.time_zone)::date, ${today}::date) end)::text as on,
                 coalesce((select jsonb_agg(jsonb_build_object('event', e.event, 'at', e.created_at) order by e.created_at, e.id)
                           from assistant_action_event e where e.action_id = a.id), '[]'::jsonb) as events
          from assistant_action a left join app_user u on u.id = a.requested_by join project p on p.id = a.project_id
          where a.project_id = ${input.projectId} ${input.cursor ? sql`and a.id < ${input.cursor}` : sql``}
          order by a.id desc
          limit ${PAGE + 1}`)
      ).rows;
      const page = rows.slice(0, PAGE);
      return {
        actions: page.map((r) => ({
          id: r.id,
          task: r.task,
          subject: { type: r.subject_type, id: r.subject_id },
          // Empty for Deputy's reading of the conversation: nobody asks for one, and who opened the page is not held (docs/conversation.md section 10).
          requestedBy: r.requested_by_name ?? '',
          status: r.status,
          error: r.error,
          kept: r.kept,
          dropped: r.dropped,
          handWritten: r.hand_written,
          at: new Date(r.created_at),
          on: r.on,
          events: r.events.map((e) => ({ event: e.event, at: new Date(e.at) })),
          outcome: r.events.at(-1)?.event ?? null,
        })),
        // Ids are time-ordered, so the last id shown is where the next page starts.
        nextCursor: rows.length > PAGE ? page.at(-1)!.id : null,
      };
    }),
  ),
});
