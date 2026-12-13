/**
 * The agile charts' figures (docs/delivery-and-agile.md section 12): a sprint's burndown, done per
 * sprint, and each release's progress and forecast, for those who read the plan: the managers, the
 * team and the sponsor, who reads the burndown, the board and the releases, none of which holds anyone's
 * confidence (section 3.4). Client and vendor representatives read their releases through the backlog
 * they are shared; everyone else is refused. Each chart's figures come with the input packages/charts
 * draws it from, the same a report's files draw from.
 */
import { z } from 'zod';
import { sql } from '@almodeer/db';
import { latestAnswers } from '@almodeer/domain';
import { orgProcedure, router } from '../trpc';
import { activeSprint, caller, notAllowed, projectDay } from '../ceremonies/shared';
import { currentSprint } from '../sprintRecords/charts';
import { readAgile } from '../sprintRecords/load';
import { burndownView, releaseCards, velocityView } from '../sprintRecords/views';

const projectInput = z.object({ projectId: z.uuid() });

export const agileChartsRouter = router({
  /** A sprint's burndown, by its number, or the current sprint's: the running one, else the next planned, else the latest closed. Null with no sprint. */
  burndown: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1).max(999).nullable() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const records = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!records) throw notAllowed();
      const sprint = input.number === null ? currentSprint(records) : (records.sprints.find((s) => s.number === input.number) ?? null);
      return sprint ? burndownView(records, sprint) : null;
    }),
  ),

  /**
   * Run → Sprint's list and its three things (section 7.4): every sprint with its dates, state and
   * whether its review and retrospective are recorded; and, for the sprint shown, the items stuck in
   * today's stand-up (a count, for those who read the stand-up, null for anyone else), the items done
   * that wait for the product owner, and the items added after its start. Counts only: no one is named.
   */
  sprints: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1).max(999).nullable() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const records = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!records) throw notAllowed();
      const me = await caller(tx, input.projectId);
      const shown = input.number === null ? currentSprint(records) : (records.sprints.find((s) => s.number === input.number) ?? null);
      const active = await activeSprint(tx, input.projectId);
      const standupToday = shown !== null && active !== null && active.id === shown.id && today >= shown.startsOn && today <= shown.endsOn && calendar.isWorkday(today);
      const stuck =
        me.readsTeamRecords && standupToday
          ? ((await tx.execute<{ stuck_items: number }>(sql`select stuck_items from app.standup_summary(${shown.id}, ${today}::date)`)).rows[0]?.stuck_items ?? 0)
          : null;
      const latest = latestAnswers(records.acceptances);
      const inShown = shown ? records.items.filter((i) => i.sprintId === shown.id && i.rank !== null) : [];
      const waiting = inShown.filter((i) => i.category === 'done' && latest.get(i.id)?.outcome !== 'accepted').length;
      // Items that came into the sprint after its start and are in it still.
      const added = new Set<string>();
      if (shown && shown.startedAt) {
        const before = new Map<string, string | null>();
        for (const row of records.rows) {
          if (row.sprintId === shown.id && before.get(row.itemId) !== shown.id && Date.parse(row.at) > Date.parse(shown.startedAt)) added.add(row.itemId);
          before.set(row.itemId, row.sprintId);
        }
      }
      return {
        today,
        shown: shown ? shown.number : null,
        things: { stuck, waiting, added: inShown.filter((i) => added.has(i.id)).length },
        canRecord: me.runsSprints,
        readsTeamRecords: me.readsTeamRecords,
        sprints: records.sprints
          .slice()
          .sort((a, b) => a.number - b.number)
          .map((s) => ({ number: s.number, name: s.name, goal: s.goal, startsOn: s.startsOn, endsOn: s.endsOn, state: s.state, review: records.reviews.has(s.id), retrospective: records.retrospectives.has(s.id) })),
      };
    }),
  ),

  /** Done per sprint, the last six closed sprints, and each release with its forecast and progress chart. */
  releases: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const records = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!records) throw notAllowed();
      return { today: records.today, velocity: velocityView(records), releases: releaseCards(records) };
    }),
  ),
});
