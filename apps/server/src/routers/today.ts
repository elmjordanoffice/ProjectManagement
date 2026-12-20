/**
 * One Today across a person's projects (docs/one-today.md; decisions E132 to E143): each project's
 * digest, the values due on the person's archived projects, and the steps opening runs. Every route
 * runs as the person asking, in the organisation open, and reads only projects where they hold a
 * role; nothing here calls Deputy, and nothing is kept on the server.
 */
import { GUEST_PROJECT_ROLES, type ProjectRole, type TodayArchivedDue } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { callerFor, composeDigest, type DigestContext } from '../today/digest';
import { oneOfFour } from '../today/limit';
import { prepareProjects } from '../today/prepare';

const digestContext = (ctx: DigestContext): DigestContext => ({ db: ctx.db, config: ctx.config, ai: ctx.ai, files: ctx.files, userId: ctx.userId, orgId: ctx.orgId });

export const todayRouter = router({
  /**
   * The person's digest of one project, four of theirs at a time (limit.ts). Refused where they hold
   * no role (`notOnProject`) and for an archived project.
   */
  project: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) => oneOfFour(ctx.userId, () => composeDigest(digestContext(ctx), input.projectId))),

  /**
   * The values due on the person's archived projects (decision E142): those where they hold a role on
   * our side, read through `benefits.due` as each archived project's Today reads it, which gives the
   * benefits they own. Projects with none due are left out.
   */
  archivedDue: orgProcedure.query(async ({ ctx }): Promise<TodayArchivedDue[]> => {
    const projects = await ctx.run(
      async (tx) =>
        (
          await tx.execute<{ id: string; name: string; code: string; identity: number; finishes_on: string | null; archived_on: string; role: ProjectRole | null }>(
            sql`select p.id, p.name, p.code, p.identity, p.finishes_on::text, p.archived_on::text, app.project_role(p.id)::text as role
                from project p where p.org_id = app.org_id() and p.archived_at is not null order by p.name, p.id`,
          )
        ).rows,
    );
    const ours = projects.filter((p) => p.role !== null && !GUEST_PROJECT_ROLES.includes(p.role));
    const call = await callerFor(digestContext(ctx));
    const out: TodayArchivedDue[] = [];
    for (const p of ours) {
      const due = await call.benefits.due({ projectId: p.id });
      if (due.lines.length === 0) continue;
      out.push({
        project: { id: p.id, name: p.name, code: p.code, identity: p.identity, finishesOn: p.finishes_on },
        today: due.today,
        archivedOn: p.archived_on,
        due: due.lines,
      });
    }
    return out;
  }),

  /**
   * The steps each named project's Today runs on opening, one project at a time, as the person, only
   * those their role there runs; the projects where something was recorded, so the app asks their
   * digests again (decision E140).
   */
  prepare: orgProcedure
    .input(z.object({ projectIds: z.array(z.uuid()).max(100), language: z.enum(['en', 'ar']) }))
    .mutation(({ ctx, input }) => prepareProjects(digestContext(ctx), input.projectIds, input.language)),
});

