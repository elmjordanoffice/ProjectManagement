/**
 * The private milestone review (docs/foresight.md section 9; decisions E104 and E105): the project
 * manager's own, read and written only by them. Every route runs as the person asking, and row-level
 * security (migration 0105) lets no one else see a row, whatever their role: for anyone else every
 * list is empty and every review is not found. There is no export, print or share route.
 */
import { sql } from '@almodeer/db';
import { HABIT_KEYS, OWN_HABIT_MAX, OWN_WORDS_MAX, type HabitKey, type ReviewFacts, type ReviewOccasion } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { prepareReviews } from '../foresight/privateReview';

const projectInput = z.object({ projectId: z.uuid() });

type ReviewRow = {
  id: string;
  project_id: string;
  milestone_task_id: string | null;
  occasion: ReviewOccasion;
  prepared_on: string;
  milestone_on: string;
  period_from: string;
  period_to: string;
  facts: ReviewFacts;
  habits_offered: HabitKey[];
  habit_key: HabitKey | null;
  habit_own: string | null;
  own_words: string | null;
  read_at: Date | null;
  archived: boolean;
  on_project: boolean;
};

const summary = (r: Pick<ReviewRow, 'id' | 'milestone_task_id' | 'occasion' | 'milestone_on' | 'prepared_on' | 'read_at' | 'facts'>) => ({
  id: r.id,
  milestoneTaskId: r.milestone_task_id,
  milestone: r.facts.milestone.name,
  occasion: r.occasion,
  milestoneOn: r.milestone_on,
  preparedOn: r.prepared_on,
  read: r.read_at !== null,
});

export const privateReviewRouter = router({
  /** Prepares the reviews due now, for the project manager, when they open Today. */
  prepare: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const archived = (await tx.execute<{ archived: boolean }>(sql`select archived_at is not null as archived from project where id = ${input.projectId}`)).rows[0]?.archived;
      if (archived !== false) return { made: 0 };
      return { made: await prepareReviews(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY) };
    }),
  ),

  /** The caller's own reviews on the project, the newest first. Empty for anyone who holds none. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (
        await tx.execute<ReviewRow>(
          sql`select id, milestone_task_id, occasion, milestone_on::text, prepared_on::text, read_at, facts from private_review
              where project_id = ${input.projectId} order by milestone_on desc, created_at desc`,
        )
      ).rows;
      return rows.map(summary);
    }),
  ),

  /**
   * One review of the caller's, marked read when first opened, whatever their role on its project now: a
   * holder who is no longer its manager, or no longer on it at all, keeps their reviews (section 9.5), so
   * the project is read only where they still see it, never to find the review.
   */
  get: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const r = (
        await tx.execute<ReviewRow>(
          sql`select r.id, r.project_id, r.milestone_task_id, r.occasion, r.prepared_on::text, r.milestone_on::text, r.period_from::text, r.period_to::text,
                     r.facts, r.habits_offered, r.habit_key, r.habit_own, r.own_words, r.read_at,
                     coalesce(p.archived_at is not null, false) as archived, p.id is not null as on_project
              from private_review r left join project p on p.id = r.project_id where r.id = ${input.id}`,
        )
      ).rows[0];
      if (!r) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (!r.read_at) await tx.execute(sql`update private_review set read_at = now() where id = ${input.id}`);
      return {
        ...summary(r),
        projectId: r.project_id,
        periodFrom: r.period_from,
        periodTo: r.period_to,
        facts: r.facts,
        habitsOffered: r.habits_offered,
        habitKey: r.habit_key,
        habitOwn: r.habit_own,
        ownWords: r.own_words,
        archived: r.archived,
        /** Whether its holder still sees the project, so its decisions open; not, once they have left it. */
        onProject: r.on_project,
      };
    }),
  ),

  /** The habit chosen, or written, and the project manager's own words. */
  save: orgProcedure
    .input(
      z.object({
        id: z.uuid(),
        habitKey: z.enum(HABIT_KEYS).nullable(),
        habitOwn: z.string().trim().max(OWN_HABIT_MAX).nullable(),
        ownWords: z.string().max(OWN_WORDS_MAX).nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        if (input.habitKey && input.habitOwn) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const ok = (
          await tx.execute<{ ok: boolean }>(sql`select app.save_private_review(${input.id}, ${input.habitKey}, ${input.habitOwn}, ${input.ownWords}) as ok`)
        ).rows[0]?.ok;
        if (!ok) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        return { ok: true as const };
      }),
    ),

  /** Deletes one of the caller's reviews, on an archived project too. It is gone. */
  remove: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const ok = (await tx.execute<{ ok: boolean }>(sql`select app.delete_private_review(${input.id}) as ok`)).rows[0]?.ok;
      if (!ok) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),
});
