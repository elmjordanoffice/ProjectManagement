/**
 * What Deputy did (docs/living-plans.md 12.1): the latest jobs of a project, what each was about,
 * how much was kept and dropped, and what became of it. Row-level security decides whose: the
 * managers read all of it, the team and the sponsor their own, and nobody else any. It returns no
 * prompt, no answer text, no model name and no score: only whether a test answer was hand-written.
 */
import { FIXTURE_MODEL } from '@almodeer/ai';
import { sql, schema } from '@almodeer/db';
import type { PlanKind } from '@almodeer/domain';
import { z } from 'zod';
import { projectToday } from '../commitments/load';
import { orgProcedure, router } from '../trpc';

/** How many actions the panel lists at a time. */
const PAGE = 50;

/** The kinds of document Deputy may have written the words of. */
type DocumentKind = 'payment_request' | 'change_request' | 'report' | 'word_request' | 'closure_pack';

type ActionRow = {
  id: string;
  task: schema.AssistantTask;
  subject_type: schema.AssistantSubject;
  subject_id: string;
  requested_by_name: string;
  status: 'succeeded' | 'failed';
  error: string | null;
  kept: number;
  dropped: number;
  hand_written: boolean;
  created_at: Date;
  on: string;
  events: { event: 'approved' | 'rejected' | 'superseded'; at: string }[];
  plan_id: string | null;
  plan_kind: PlanKind | null;
  document_kind: DocumentKind | null;
  document_title: string | null;
};

/** The plan or the document a job wrote, or read, by what it is called; null for the rest, and for one that is gone or not the reader's. */
const writtenBy = (r: ActionRow): { plan: PlanKind; documentId: string } | { document: DocumentKind; title: string } | null =>
  r.plan_kind && r.plan_id ? { plan: r.plan_kind, documentId: r.plan_id } : r.document_kind && r.document_title !== null ? { document: r.document_kind, title: r.document_title } : null;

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
                           from assistant_action_event e where e.action_id = a.id), '[]'::jsonb) as events,
                 -- Read as the reader reads plans and documents: a job on one they may not open keeps its row and says no name.
                 pl.id as plan_id, pl.kind as plan_kind, o.kind as document_kind, o.title as document_title
          from assistant_action a join app_user u on u.id = a.requested_by join project p on p.id = a.project_id
          left join plan_run pr on a.subject_type = 'plan_run' and pr.id = a.subject_id left join plan_document pl on pl.id = pr.document_id
          left join outgoing o on a.subject_type = 'outgoing' and o.id = a.subject_id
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
          about: writtenBy(r),
          requestedBy: r.requested_by_name,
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
