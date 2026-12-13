/**
 * The agile charts' figures (docs/delivery-and-agile.md section 12): a sprint's burndown, done per
 * sprint, and each release's progress and forecast, for those who read the plan: the managers, the
 * team and the sponsor, who reads the burndown, the board and the releases, none of which holds anyone's
 * confidence (section 3.4). Client and vendor representatives read their releases through the backlog
 * they are shared; everyone else is refused. Each chart's figures come with the input packages/charts
 * draws it from, the same a report's files draw from.
 */
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { notAllowed } from '../ceremonies/shared';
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

  /** Done per sprint, the last six closed sprints, and each release with its forecast and progress chart. */
  releases: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const records = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!records) throw notAllowed();
      return { today: records.today, velocity: velocityView(records), releases: releaseCards(records) };
    }),
  ),
});
