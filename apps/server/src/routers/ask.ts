/**
 * Ask (docs/knowledge-and-archive.md section 18): one question from the search sheet, answered once,
 * in the scope chosen: "This project" or "All my projects". Offered to members of the organisation
 * while Deputy is on; never to a guest (decision E81). The asker reads their own questions and
 * answers for seven days, removes one sooner, and says whether an answer helped; nobody else reads
 * them, an admin included (row-level security, migration 0091).
 */
import { TRPCError } from '@trpc/server';
import { sql } from '@almodeer/db';
import { ASK_QUESTION_LIMIT, FIXTURE_MODEL } from '@almodeer/ai';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { deputyHasTime, roomForAQuestion } from '../deputyDay';
import { askQuestion, type StoredAnswer } from '../ask/jobs';
import { searchAsAsked } from '../ask/evidence';
import { everywhereHits, type EverywhereHit, type EverywhereRow } from './search';

const scopeInput = z.object({ projectId: z.uuid().nullable() });

type QuestionRow = {
  id: string;
  project_id: string | null;
  scope: 'project' | 'all';
  question: string;
  language: 'en' | 'ar';
  state: 'waiting' | 'answered' | 'not_found' | 'refused' | 'failed';
  answer: StoredAnswer | null;
  action_id: string | null;
  created_at: string;
  model: string | null;
  feedback: 'helpful' | 'wrong' | null;
};

const columns = sql`q.id, q.project_id, q.scope, q.question, q.language, q.state, q.answer, q.action_id, q.created_at::text, a.model,
  (select e.event::text from assistant_action_event e where e.action_id = q.action_id and e.event in ('helpful', 'wrong') order by e.created_at desc limit 1) as feedback`;

const view = (r: QuestionRow) => ({
  id: r.id,
  projectId: r.project_id,
  scope: r.scope,
  question: r.question,
  language: r.language,
  state: r.state,
  answer: r.answer,
  askedAt: r.created_at,
  /** Answered by hand-written fixtures, in tests and the demo, never by a model. */
  handWritten: r.model === FIXTURE_MODEL,
  feedback: r.feedback,
});

export const askRouter = router({
  /** Whether "Ask" is offered: to members while Deputy is on, and never to a guest. */
  offered: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      const role = (await tx.execute<{ role: string | null }>(sql`select app.org_role()::text as role`)).rows[0]?.role ?? null;
      return { offered: ctx.ai().available && role !== null && role !== 'guest', limit: ASK_QUESTION_LIMIT };
    }),
  ),

  /** Asks one question, in the scope chosen. The answer is read with `question`. */
  ask: orgProcedure.input(scopeInput.extend({ question: z.string().trim().min(1).max(ASK_QUESTION_LIMIT) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!ctx.ai().available) throw new TRPCError({ code: 'BAD_REQUEST', message: 'deputyOff' });
      await deputyHasTime(tx, ctx.config);
      await roomForAQuestion(tx);
      try {
        return { id: await askQuestion(tx, ctx.orgId, { projectId: input.projectId }, input.question) };
      } catch (error) {
        // Row-level security refuses a guest, and a question about a project the asker has no role on.
        if (error instanceof Error && /row-level security/.test(error.message)) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        throw error;
      }
    }),
  ),

  /** One of the asker's questions with its answer, once checked. */
  question: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<QuestionRow>(sql`select ${columns} from ask_question q left join assistant_action a on a.id = q.action_id where q.id = ${input.id}`)).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return view(row);
    }),
  ),

  /**
   * The search Ask ran for one of the asker's questions, its question's words and Deputy's terms, run
   * again as the asker: what stands in the place of an answer that Deputy didn't give
   * (docs/knowledge-and-archive.md section 18.4; gate item 22). For "This project" the results carry no
   * project, as the project's own search shows them.
   */
  results: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<QuestionRow>(sql`select ${columns} from ask_question q left join assistant_action a on a.id = q.action_id where q.id = ${input.id}`)).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (row.state === 'waiting' || row.state === 'failed') return { hits: [] as EverywhereHit[] };
      const found = await searchAsAsked(tx, { projectId: row.project_id }, row.question, row.answer?.terms ?? []);
      const words = new Map(found.map((f) => [`${f.kind}:${f.id}`, f.words]));
      const hits = await everywhereHits(tx, found as EverywhereRow[], (r) => words.get(`${r.kind}:${r.id}`) ?? row.question);
      return { hits: row.scope === 'project' ? hits.map((h) => ({ ...h, project: null })) : hits };
    }),
  ),

  /** The asker's own questions of the last seven days, the latest first. */
  mine: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      const rows = (
        await tx.execute<QuestionRow>(
          sql`select ${columns} from ask_question q left join assistant_action a on a.id = q.action_id
              where q.asked_by = app.user_id() and q.expires_at > now() order by q.created_at desc, q.id desc limit 50`,
        )
      ).rows;
      return { questions: rows.map(view) };
    }),
  ),

  /** Removes one of the asker's questions before its seven days are up. */
  remove: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const gone = (await tx.execute(sql`delete from ask_question where id = ${input.id} returning id`)).rows.length;
      if (!gone) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { removed: true };
    }),
  ),

  /** "Helpful" or "Something is wrong", kept as an event on What Deputy did. The latest one stands. */
  feedback: orgProcedure.input(z.object({ id: z.uuid(), event: z.enum(['helpful', 'wrong']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const action = (
        await tx.execute<{ id: string; project_id: string | null }>(
          sql`select a.id, a.project_id from ask_question q join assistant_action a on a.id = q.action_id
              where q.id = ${input.id} and q.state in ('answered', 'not_found', 'refused')`,
        )
      ).rows[0];
      if (!action) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await tx.execute(
        sql`insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id)
            values (app.uuidv7(), app.org_id(), ${action.project_id}, ${action.id}, ${input.event}::assistant_event, app.user_id())`,
      );
      return { feedback: input.event };
    }),
  ),
});
