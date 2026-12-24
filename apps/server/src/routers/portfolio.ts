/**
 * The portfolio (docs/closure-and-portfolio.md section 6; decisions E125 to E131), for the
 * organisation's owners, admins and portfolio leads, on Organisation → Projects. It takes the place of
 * step 3f's `organisation.projects`. Everyone else is refused, a project's own manager included, who
 * reads their project in the project.
 *
 * - `list`: every active project worst first, with its status word, its finish against its contract
 *   date and its counts, with the filters by stage, status, client and how the work runs. Never by
 *   person (E129). The archived projects keep step 3h's Archived view.
 * - `project`: one project's page: its status, finish, stage and readiness, commitments by their dates,
 *   register entries and decisions as counts, the budget's three totals as the sponsor reads them, and
 *   the project manager as who to ask.
 * - `exportLink`: a five-minute link to the portfolio in Excel or PDF (routes.ts).
 */
import { APPROACH_CHOICES, SHOWN_STATUSES, STAGES } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { todayIn } from '../plan/snapshot';
import { PORTFOLIO_EXPORT_FORMATS } from '../portfolio/export';
import { readPortfolio, readPortfolioProject, type Reader } from '../portfolio/read';
import { signPortfolioLink } from '../portfolio/routes';
import { orgProcedure, router } from '../trpc';

const leaders = orgProcedure.use(({ ctx, next }) => {
  if (ctx.orgRole !== 'owner' && ctx.orgRole !== 'admin' && ctx.orgRole !== 'portfolio_lead') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  return next();
});

const filters = z.strictObject({
  stage: z.enum(STAGES).optional(),
  status: z.enum([...SHOWN_STATUSES, 'none']).optional(),
  client: z.string().trim().min(1).max(200).optional(),
  approach: z.enum(APPROACH_CHOICES).optional(),
});

export const portfolioRouter = router({
  list: leaders.input(filters.optional()).query(async ({ ctx, input }) => {
    const reader: Reader = { db: ctx.db, orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY };
    const list = await readPortfolio(reader, input ?? {});
    // The organisation's day: its projects keep their own, but the axis marks one today for all of them.
    return { ...list, today: todayIn('UTC', ctx.config.ALMODEER_TODAY) };
  }),

  project: leaders.input(z.object({ projectId: z.uuid() })).query(async ({ ctx, input }) => {
    const reader: Reader = { db: ctx.db, orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY };
    const found = await readPortfolioProject(reader, input.projectId);
    if (!found) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
    // The project's own day, which its page counts from.
    return { ...found, today: todayIn(found.row.timeZone, ctx.config.ALMODEER_TODAY) };
  }),

  exportLink: leaders.input(z.object({ format: z.enum(PORTFOLIO_EXPORT_FORMATS), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) => ({
    url: signPortfolioLink(ctx.config.FILE_SIGNING_SECRET, input.format, input.language, { userId: ctx.userId, orgId: ctx.orgId }),
  })),
});
