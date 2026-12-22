/**
 * The route All my projects is read through, for each of a person's projects: their digest and their
 * matters (docs/one-today.md section 8.1).
 */
import { authedProcedure, orgProcedure } from '../trpc';
import type { DigestContext } from './digest';
import { oneOfFour } from './limit';
import { withSharedLoads } from './shared';

export const digestContext = (ctx: DigestContext): DigestContext => ({ db: ctx.db, config: ctx.config, ai: ctx.ai, files: ctx.files, userId: ctx.userId, orgId: ctx.orgId });

/**
 * A route of the organisation open, run once one of the person's four places is free (limit.ts): the
 * place is taken before the organisation's own check, so the batched request for every project holds at
 * most four of the pool's connections at any moment, the checks included. The digest's loads are shared
 * from that check on (today/shared.ts).
 */
export const fourAtATime = authedProcedure
  .use(({ ctx, next }) => {
    const orgId = ctx.orgId;
    // Without an organisation the check that follows refuses the request, and nothing is read to share.
    return oneOfFour(ctx.userId, () => (orgId ? withSharedLoads({ userId: ctx.userId, orgId }, () => next()) : next()));
  })
  .concat(orgProcedure);
