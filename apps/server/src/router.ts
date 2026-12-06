import type { inferRouterOutputs } from '@trpc/server';
import { router } from './trpc';
import { meRouter } from './routers/me';
import { projectsRouter } from './routers/projects';
import { invitationsRouter } from './routers/invitations';
import { readingRouter } from './routers/reading';
import { planRouter } from './routers/plan';
import { tasksRouter } from './routers/tasks';

export const appRouter = router({
  me: meRouter,
  projects: projectsRouter,
  invitations: invitationsRouter,
  reading: readingRouter,
  plan: planRouter,
  tasks: tasksRouter,
});

export type AppRouter = typeof appRouter;

/** What each procedure returns, for the app's types. */
export type AppRouterOutputs = inferRouterOutputs<AppRouter>;
