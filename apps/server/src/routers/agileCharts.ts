/**
 * The agile charts' figures for Report → Health (docs/delivery-and-agile.md section 12): done per
 * sprint, and each release's progress and forecast, for those who read the plan: the managers, the team
 * and the sponsor, none of which holds anyone's confidence (section 3.4). Client and vendor
 * representatives read their releases through the backlog they are shared; everyone else is refused.
 * Each chart's figures come with the input packages/charts draws it from, the same a report's files
 * draw from. Run → Sprint, Plan → Backlog and a release's page read theirs with their own pages.
 */
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { notAllowed } from '../ceremonies/shared';
import { readAgile } from '../sprintRecords/load';
import { releaseCards, velocityView } from '../sprintRecords/views';

const projectInput = z.object({ projectId: z.uuid() });

export const agileChartsRouter = router({
  /** Done per sprint, the last six closed sprints, and each release with its forecast and progress chart. */
  releases: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const records = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!records) throw notAllowed();
      // In continuous flow there is no sprint, so no done per sprint: each release's forecast rests on the items finished per week.
      return { today: records.today, cadence: records.cadence, velocity: records.cadence === 'flow' ? null : velocityView(records), releases: releaseCards(records) };
    }),
  ),
});
