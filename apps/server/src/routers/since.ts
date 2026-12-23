/**
 * "Since you last looked" (docs/reports-and-sponsor.md section 13): the reader's own list for a
 * space, composed under their own access, and the two ways a line clears. Opening a line adds its id
 * to their `last_seen`; once every line of the window they were shown (the newest 200) is opened, or
 * when they mark all as seen, `seen_at` moves to the newest line they were shown, never to the time
 * of the visit, so a change made while they looked still shows next time, and the earlier lines the
 * window left out clear with the rest. A visit alone clears nothing. Only the reader's own
 * row is ever read or written (app.visit_seen, app.open_seen_line, app.mark_all_seen).
 *
 * A list that holds the status first has the status pipeline run the rule and record any change, as
 * every read of the status does (docs/architecture.md section 3.9.2), so a change of status shows here
 * as soon as it shows on the status itself.
 */
import { inSpace, SINCE_SPACES } from '@almodeer/domain';
import { sql, type Db } from '@almodeer/db';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { composeSince, sinceFinish, type SinceFinish, type SinceView } from '../since/compose';
import { refreshStatus } from '../status/pipeline';

const spaceInput = z.object({ projectId: z.uuid(), space: z.enum(SINCE_SPACES) });
/** The time of the newest line the person was shown, as the list gave it. */
const newestShown = z.iso.datetime();

/** Has the rule run for a list that holds the status, and gives how the project finished, once it has. */
async function finishFor(ctx: { db: Db; orgId: string; userId: string; config: { ALMODEER_TODAY?: string | undefined } }, input: z.infer<typeof spaceInput>): Promise<SinceFinish | null> {
  if (!inSpace(input.space, { kind: 'status' })) return null;
  return sinceFinish(await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY));
}

export const sinceRouter = router({
  /** The reader's list for a space. The first visit starts it, empty; no visit clears a line. */
  list: orgProcedure.input(spaceInput).query(async ({ ctx, input }): Promise<SinceView> => {
    const finish = await finishFor(ctx, input);
    const { window: _window, ...view } = await ctx.run((tx) => composeSince(tx, { projectId: input.projectId, space: input.space, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, finish }));
    return view;
  }),

  /**
   * Opening a line: its id joins the lines opened, and the list clears once every line of the window
   * the person was shown is opened, the earlier lines with it. A line no longer in that window (its
   * item gone, or already cleared) changes nothing.
   */
  open: orgProcedure.input(spaceInput.extend({ lineId: z.uuid(), newest: newestShown })).mutation(async ({ ctx, input }) => {
    const finish = await finishFor(ctx, input);
    return ctx.run(async (tx) => {
      const shown = await composeSince(tx, { projectId: input.projectId, space: input.space, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, finish, upTo: input.newest });
      if (!shown.window.includes(input.lineId)) return { cleared: false };
      const row = (
        await tx.execute<{ opened: string[] }>(
          sql`select opened::text[] as opened
              from app.open_seen_line(${input.projectId}, ${input.space}, ${input.lineId}, ${sql.param(shown.window)}::uuid[], ${input.newest}::timestamptz)`,
        )
      ).rows[0];
      return { cleared: (row?.opened.length ?? 0) === 0 };
    });
  }),

  /** "Mark all as seen": the list clears up to the newest line the person was shown. */
  markAll: orgProcedure.input(spaceInput.extend({ newest: newestShown })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.mark_all_seen(${input.projectId}, ${input.space}, ${input.newest}::timestamptz)`);
      return { cleared: true };
    }),
  ),
});
