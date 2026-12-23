/**
 * Plan → Documents as the page draws it (docs/ui/pages/paper.md section 8): the first words of each record on
 * the shelf, for the reader of the project's archive.
 */
import { z } from 'zod';
import { coversOf } from '../archive/covers';
import { archiveItems } from '../archive/items';
import { projectToday } from '../commitments/load';
import { todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';

export const shelfRouter = router({
  covers: orgProcedure
    .input(z.object({ projectId: z.uuid() }))
    .query(({ ctx, input }) => 
      ctx.run(async (tx) => ({
        /** The project's day, which every date on the page is said from. */
        today: (await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY)) ?? todayIn('UTC', ctx.config.ALMODEER_TODAY),
        covers: await coversOf(tx, input.projectId, await archiveItems(tx, input.projectId, ctx.config.ALMODEER_TODAY)),
      })),
    ),
});
