/**
 * Gap checks for the managers (docs/spaces-and-registers.md section 7): the open checks with any
 * earlier reason, the dismissed ones, dismissing one or a group with one reason, and reopening.
 * Code finds them on confirmed rows only; a dismissal is kept against a fingerprint of what the
 * check saw, so it holds until the facts change. Gap checks and their answers are the managers'
 * only (section 16), and row-level security on gap_check_answer says so too.
 */
import { GAP_CHECKS, ReasonSchema } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { todayOf } from '../living/load';
import { fingerprintOf, gapsOf } from '../registers/gaps';

const projectInput = z.object({ projectId: z.uuid() });
const itemInput = z.object({ check: z.enum(GAP_CHECKS), key: z.string().min(1).max(300) });

export const gapsRouter = router({
  /** Every check open now, the date checks among them, and those dismissed, with the project's currency for amounts. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const { open, dismissed } = await gapsOf(tx, input.projectId, today);
      const currency = (
        await tx.execute<{ currency: string; minor_digits: number | null }>(
          sql`select p.currency, s.minor_digits from project p left join contract_setup s on s.project_id = p.id where p.id = ${input.projectId}`,
        )
      ).rows[0];
      return { today, currency: currency?.currency ?? 'SAR', minorDigits: currency?.minor_digits ?? 2, open, dismissed };
    }),
  ),

  /**
   * Dismisses checks with one reason of 1 to 500 characters: one, or each entry a grouped line stands
   * for that the manager left ticked. Each dismissal keeps its own fingerprint, so an entry whose
   * facts change comes back on its own. A check that is not open now, or a date check, is left alone.
   */
  dismiss: orgProcedure.input(projectInput.extend({ items: z.array(itemInput).min(1).max(200), reason: ReasonSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const { open } = await gapsOf(tx, input.projectId, today);
      let dismissed = 0;
      for (const item of input.items) {
        const f = open.find((o) => o.check === item.check && o.key === item.key && o.dismissible);
        if (!f) continue;
        await tx.execute(sql`insert into gap_check_answer (id, org_id, project_id, check_code, subject_key, fingerprint, reason, answered_by)
                             values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${f.check}, ${f.key}, ${fingerprintOf(f)}, ${input.reason}, app.user_id())
                             on conflict (project_id, check_code, subject_key) do update
                               set fingerprint = excluded.fingerprint, reason = excluded.reason, answered_by = excluded.answered_by, answered_at = now()`);
        dismissed++;
      }
      return { dismissed };
    }),
  ),

  /** Reopens a dismissed check: its dismissal is removed, and it shows as open while its gap is there. */
  reopen: orgProcedure.input(projectInput.extend(itemInput.shape)).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (await tx.execute(sql`delete from gap_check_answer where project_id = ${input.projectId} and check_code = ${input.check} and subject_key = ${input.key} returning id`)).rows;
      return { reopened: rows.length };
    }),
  ),
});
