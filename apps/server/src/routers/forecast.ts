/**
 * The finish forecast's chances (docs/foresight.md sections 5 and 12.5): `forecast.replay` gives the
 * stretches the chances rest on, with k, m and the slowest date, to every reader of the finish forecast,
 * in the same words for all of them; guests and the organisation's leaders without a project role, who
 * read no forecast, are refused. The pipeline works it out as a manager, as it does the status.
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { readStatus } from '../status/view';

export const forecastRouter = router({
  replay: orgProcedure.input(z.object({ projectId: z.uuid() })).query(async ({ ctx, input }) => {
    const { view } = await readStatus(ctx.db, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, input.projectId);
    if (!view?.forecast) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
    return { today: view.forecast.today, chances: view.forecast.chances, releases: view.forecast.releaseChances };
  }),
});
