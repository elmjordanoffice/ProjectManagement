import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import { router } from './trpc';
import { meRouter } from './routers/me';
import { projectsRouter } from './routers/projects';
import { invitationsRouter } from './routers/invitations';
import { readingRouter } from './routers/reading';
import { planRouter } from './routers/plan';
import { tasksRouter } from './routers/tasks';
import { plansRouter } from './routers/plans';
import { kickoffRouter } from './routers/kickoff';
import { readinessRouter } from './routers/readiness';
import { commitmentsRouter } from './routers/commitments';
import { briefsRouter } from './routers/briefs';
import { peopleRouter } from './routers/people';
import { contractRouter } from './routers/contract';
import { datesRouter } from './routers/dates';
import { acceptanceRouter } from './routers/acceptance';
import { outgoingRouter, paymentsRouter } from './routers/outgoing';
import { deputyRouter } from './routers/deputy';
import { transferRouter } from './routers/transfer';
import { searchRouter } from './routers/search';

export const appRouter = router({
  me: meRouter,
  projects: projectsRouter,
  invitations: invitationsRouter,
  reading: readingRouter,
  plan: planRouter,
  tasks: tasksRouter,
  plans: plansRouter,
  kickoff: kickoffRouter,
  readiness: readinessRouter,
  commitments: commitmentsRouter,
  briefs: briefsRouter,
  people: peopleRouter,
  contract: contractRouter,
  dates: datesRouter,
  acceptance: acceptanceRouter,
  outgoing: outgoingRouter,
  payments: paymentsRouter,
  deputy: deputyRouter,
  transfer: transferRouter,
  search: searchRouter,
});

export type AppRouter = typeof appRouter;

/** What each procedure returns, for the app's types. */
export type AppRouterOutputs = inferRouterOutputs<AppRouter>;

/** What each procedure takes, for the app's types. */
export type AppRouterInputs = inferRouterInputs<AppRouter>;
