/**
 * The private milestone review (docs/foresight.md section 9; decisions E104 and E105): the project
 * manager's own, read and written only by them. Every route runs as the person asking, and row-level
 * security (migration 0105) lets no one else see a row, whatever their role: for anyone else every
 * list is empty and every review is not found. There is no export, print or share route.
 *
 * "Suggest a habit" (section 9.3) asks Deputy, only when pressed, as the project manager, for one habit
 * from the review's facts (foresight/habitJobs.ts). It is offered while they manage the project, with
 * Deputy on, on a project not archived, and only when the review has something caught late or a
 * decision to look back on (section 13.2). Choosing the suggested habit keeps it as a habit in the
 * project manager's own words, and records on What Deputy did, for them alone, that it was chosen.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  HABIT_KEYS,
  numberedFacts,
  OWN_HABIT_MAX,
  OWN_WORDS_MAX,
  suggestionOffered,
  type HabitKey,
  type HabitSuggestion,
  type ReviewFacts,
  type ReviewOccasion,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { projectToday } from '../commitments/load';
import { todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';
import { deputyHasTime } from '../deputyDay';
import { prepareReviews, reviewToCome } from '../foresight/privateReview';
import { queueHabit } from '../foresight/habitJobs';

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
  suggestion: HabitSuggestion | null;
  manages: boolean;
  on_project: boolean;
  milestone_open: boolean;
};

/** The suggestion as its holder reads it: its state, and once done its habit, reasoning and the facts it cites by name. */
function suggestionView(s: HabitSuggestion | null, facts: ReviewFacts) {
  if (!s) return null;
  const byRef = new Map(numberedFacts(facts).map((f) => [f.ref, f]));
  return {
    state: s.state,
    habit: s.state === 'done' ? (s.habit ?? null) : null,
    reasoning: s.state === 'done' ? (s.reasoning ?? null) : null,
    facts: s.state === 'done' ? (s.facts ?? []).flatMap((ref) => (byRef.has(ref) ? [{ ref, section: byRef.get(ref)!.section, name: byRef.get(ref)!.name }] : [])) : [],
    fixed: s.state === 'done' ? (s.fixed ?? null) : null,
    handWritten: s.handWritten === true,
  };
}

/** Records, for its holder alone, what became of a suggested habit: chosen, or replaced by a later one. Once. */
async function suggestionEvent(tx: Tx, s: HabitSuggestion | null, event: 'approved' | 'superseded'): Promise<void> {
  if (!s?.actionId || s.state !== 'done') return;
  await tx.execute(sql`
    insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id)
    select app.uuidv7(), a.org_id, a.project_id, a.id, ${event}::assistant_event, app.user_id()
    from assistant_action a
    where a.id = ${s.actionId} and a.task = 'suggest_habit' and not exists (select 1 from assistant_action_event e where e.action_id = a.id)`);
}

const summary = (r: Pick<ReviewRow, 'id' | 'milestone_task_id' | 'occasion' | 'milestone_on' | 'prepared_on' | 'read_at' | 'facts'>) => ({
  id: r.id,
  milestoneTaskId: r.milestone_task_id,
  milestone: r.facts.milestone.name,
  occasion: r.occasion,
  milestoneOn: r.milestone_on,
  /** The date the milestone had; null for a review prepared before it was kept. */
  milestoneDue: r.facts.milestone.due ?? null,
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

  /** The milestone the caller's next review waits for, with the project's start and its day; null for anyone but its manager, and with none ahead. */
  next: orgProcedure.input(projectInput).query(({ ctx, input }) => ctx.run((tx) => reviewToCome(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY))),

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
                     coalesce(p.archived_at is not null, false) as archived, p.id is not null as on_project,
                     r.suggestion, coalesce(p.id is not null and app.is_project_manager(r.project_id), false) as manages,
                     coalesce((select m.status <> 'done' from plan_task m where m.id = r.milestone_task_id), false) as milestone_open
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
        /** "Suggest a habit": offered only with Deputy on, to the project's manager, on a project not archived, when the facts call for one. */
        suggestOffered: ctx.ai().available && r.manages && !r.archived && suggestionOffered(r.facts),
        suggestion: suggestionView(r.suggestion, r.facts),
        /** Whether its holder still sees the project, so its decisions open; not, once they have left it. */
        onProject: r.on_project,
        /** The milestone is still not done: the review was kept as it was the day it was prepared. False once done, and when it is no longer seen. */
        milestoneOpen: r.milestone_open,
        /** The project's day, for a look-back date that has come since; UTC's once the project is no longer seen. */
        today: (await projectToday(tx, r.project_id, ctx.config.ALMODEER_TODAY)) ?? todayIn('UTC', ctx.config.ALMODEER_TODAY),
      };
    }),
  ),

  /**
   * "Suggest a habit": queues Deputy's job for one of the caller's reviews, as them, and gives the
   * suggestion waiting. Refused with Deputy off, to anyone who does not manage the project now, on an
   * archived project, and when the review has nothing caught late and no decision. Asking again
   * replaces the earlier suggestion.
   */
  suggestHabit: orgProcedure.input(z.object({ id: z.uuid(), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const r = (
        await tx.execute<Pick<ReviewRow, 'id' | 'project_id' | 'facts' | 'archived' | 'suggestion' | 'manages'>>(
          sql`select r.id, r.project_id, r.facts, p.archived_at is not null as archived, r.suggestion, app.is_project_manager(r.project_id) as manages
              from private_review r join project p on p.id = r.project_id where r.id = ${input.id}`,
        )
      ).rows[0];
      if (!r) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (!ctx.ai().available) throw new TRPCError({ code: 'BAD_REQUEST', message: 'deputyOff' });
      await deputyHasTime(tx, ctx.config);
      if (!r.manages || r.archived || !suggestionOffered(r.facts)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'notOffered' });
      if (r.suggestion?.state === 'waiting') return { state: 'waiting' as const };
      await suggestionEvent(tx, r.suggestion, 'superseded');
      const today = (await projectToday(tx, r.project_id, ctx.config.ALMODEER_TODAY))!;
      await queueHabit(tx, ctx.orgId!, r.id, input.language, today);
      return { state: 'waiting' as const };
    }),
  ),

  /**
   * The habit chosen, or written, and the project manager's own words. Choosing Deputy's suggested
   * habit (`suggested`) keeps its words as a habit in their own words, as the review holds it, and
   * records on What Deputy did that it was chosen.
   */
  save: orgProcedure
    .input(
      z.object({
        id: z.uuid(),
        habitKey: z.enum(HABIT_KEYS).nullable(),
        habitOwn: z.string().trim().max(OWN_HABIT_MAX).nullable(),
        ownWords: z.string().max(OWN_WORDS_MAX).nullable(),
        suggested: z.boolean().default(false),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        if ((input.habitKey && input.habitOwn) || (input.suggested && (input.habitKey || input.habitOwn))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        let habitOwn = input.habitOwn;
        let suggestion: HabitSuggestion | null = null;
        if (input.suggested) {
          suggestion = (await tx.execute<{ suggestion: HabitSuggestion | null }>(sql`select suggestion from private_review where id = ${input.id}`)).rows[0]?.suggestion ?? null;
          if (suggestion?.state !== 'done' || !suggestion.habit) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
          habitOwn = suggestion.habit;
        }
        const ok = (await tx.execute<{ ok: boolean }>(sql`select app.save_private_review(${input.id}, ${input.habitKey}, ${habitOwn}, ${input.ownWords}) as ok`)).rows[0]?.ok;
        if (!ok) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await suggestionEvent(tx, suggestion, 'approved');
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
