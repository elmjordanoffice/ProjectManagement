/**
 * The Scrum moments of the rhythm on Today and in "Coming up" (docs/delivery-and-agile.md section 11):
 * worked out by packages/domain from the sprint's own rows, each in the shape the rhythm engine's
 * occurrences will have, and the cards each person sees: their own stand-up while it waits for their
 * answer; the stand-up's summary for the team lead, in counts; planning, the review and retrospective
 * and the close for the team lead and the managers, from each moment's reminder; and the items waiting
 * for the product owner, ours or the client's. "Coming up" lists a sprint's review, the next sprint's
 * start and a release's planned date for the managers and the team.
 *
 * Who may call it: anyone who sees the project; each gets only their own cards. Counts only: nothing
 * names who has not answered.
 */
import { z } from 'zod';
import { sql } from '@almodeer/db';
import { comingUpMoments, latestAnswers, sprintCards, sprintMoments, type SprintCard, type SprintDay } from '@almodeer/domain';
import { orgProcedure, router } from '../trpc';
import { activeSprint, caller, projectDay } from '../ceremonies/shared';
import { burndownOf, forecastsOf } from '../sprintRecords/charts';
import { readAgile } from '../sprintRecords/load';

const projectInput = z.object({ projectId: z.uuid() });

export const sprintMomentsRouter = router({
  today: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      const none = { cards: [] as SprintCard[], comingUp: [] as SprintDay[], sprint: null as { number: number } | null };
      const records = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!records) {
        // A client's product owner reads no sprint: only the shared items waiting for their answer.
        if (!me.productOwner) return none;
        const waiting = (await tx.execute<{ category: string; answer: string | null }>(sql`select category::text, answer from app.shared_backlog(${input.projectId})`)).rows.filter(
          (i) => i.category === 'done' && i.answer !== 'accepted',
        ).length;
        return { ...none, cards: waiting > 0 ? [{ kind: 'items_to_accept' as const, count: waiting }] : [] };
      }
      const active = await activeSprint(tx, input.projectId);
      const standup = active && me.readsTeamRecords ? (await tx.execute<{ answered: number; expected: number; stuck_items: number }>(sql`select answered, expected, stuck_items from app.standup_summary(${active.id}, ${today}::date)`)).rows[0] : undefined;
      const mine = active && me.person
        ? (
            await tx.execute<{ items: number; answered: boolean }>(
              sql`select (select count(*)::int from plan_task t join task_assignment a on a.task_id = t.id where t.sprint_id = ${active.id} and t.backlog_rank is not null and a.person_id = ${me.person}) as items,
                         exists (select 1 from standup_answer s where s.sprint_id = ${active.id} and s.person_id = ${me.person} and s.on_day = ${today}::date and app.standup_said(s.id)) as answered`,
            )
          ).rows[0]!
        : { items: 0, answered: false };
      const forecasts = forecastsOf(records);
      const velocityDone = records.sprints.filter((s) => s.state === 'closed' && s.done).slice(-3);
      const average = velocityDone.length === 3 && velocityDone.every((s) => s.done!.pointsTenths !== null) ? Math.round(velocityDone.reduce((a, s) => a + s.done!.pointsTenths!, 0) / 3) : null;
      const left = active ? burndownOf(records, records.sprints.find((s) => s.id === active.id)!) : null;
      const moments = sprintMoments({
        today,
        calendar,
        sprints: records.sprints.map((s) => ({ ...s, reviewRecorded: records.reviews.has(s.id), retrospectiveRecorded: records.retrospectives.has(s.id), planned: !!s.goal?.trim() && records.items.some((i) => i.sprintId === s.id) })),
        backlog: records.items.filter((i) => i.sprintId === null && i.category !== 'done' && i.rank !== null).map((i) => ({ estimateTenths: i.estimateTenths })),
        averageTenths: average,
        activeLeft: left && left.now !== null ? { left: left.now, unit: left.unit } : null,
        standup: standup ? { asked: standup.expected, answered: standup.answered } : null,
        releases: records.releases.map((r) => {
          const f = forecasts.find((x) => x.releaseId === r.id)!;
          return { id: r.id, number: r.number, name: r.name || String(r.number), plannedOn: r.plannedOn, left: f.scope - f.done, unit: f.unit, deliveredOn: r.deliveredOn };
        }),
      });
      const latest = latestAnswers(records.acceptances);
      const waiting = (records.setup.productOwnerId ? me.productOwner : me.projectManager) ? records.items.filter((i) => i.category === 'done' && latest.get(i.id)?.outcome !== 'accepted').length : 0;
      const cards = sprintCards(
        moments,
        { runsSprints: me.runsSprints, teamLead: me.person !== null && me.person === records.setup.teamLeadId, productOwner: records.setup.productOwnerId ? me.productOwner : me.projectManager, hasItemInSprint: mine.items > 0, answeredToday: mine.answered },
        { asked: standup?.expected ?? 0, answered: standup?.answered ?? 0, stuck: standup?.stuck_items ?? 0, waitingForAcceptance: waiting },
      );
      // "Coming up" is the managers' and the team's.
      const comingUp = me.manages || me.readsTeamRecords
        ? comingUpMoments(moments).map((m): SprintDay => {
            const release = m.releaseId ? records.releases.find((r) => r.id === m.releaseId)! : null;
            return release
              ? { kind: 'release', on: m.on, number: release.number, name: release.name, milestoneId: release.milestoneId, ...(m.warning?.key === 'release_left' ? { undone: { amount: m.warning.left, unit: m.warning.unit } } : {}) }
              : { kind: 'sprint', on: m.on, moment: m.kind === 'review' ? 'review' : 'start', number: m.number, ...(m.warning?.key === 'review_left' ? { undone: { amount: m.warning.left, unit: m.warning.unit } } : {}) };
          })
        : [];
      return { cards, comingUp, sprint: active ? { number: active.number } : null };
    }),
  ),
});
