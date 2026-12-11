/**
 * Organisation settings (docs/reports-and-sponsor.md sections 3 and 12.6): the organisation's report
 * templates and its logo, for its owners and admins, who need no project role. Templates and the logo
 * are uploaded through plain HTTP routes (delivery/routes.ts), checked by their content; here they are
 * listed, a template is removed (retired, so files made with it are not changed and it is no longer
 * offered), and the logo is removed. A replaced or removed logo file is kept, because an approved
 * report's content names the logo it was approved with.
 */
import { dayOnCalendar } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated } from '../access';
import { LOGO_PATH } from '../delivery/routes';
import { readTemplates } from '../delivery/load';
import { checkLogo } from '../exports/reportTemplates';
import { todayIn } from '../plan/snapshot';
import { signLink } from '../transfer/links';
import { orgProcedure, router } from '../trpc';

async function requireOwnerOrAdmin(tx: Tx): Promise<void> {
  const role = (await tx.execute<{ role: string | null }>(sql`select app.org_role()::text as role`)).rows[0]?.role;
  if (role !== 'owner' && role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

export const organisationRouter = router({
  /** The organisation's active templates, with their fields, and its logo, read from a link signed for this person. */
  settings: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const org = (await tx.execute<{ name: string; logo_key: string | null; logo_sha256: string | null }>(sql`select name, logo_key, logo_sha256 from organisation where id = app.org_id()`))
        .rows[0]!;
      // Organisation settings hold no project, so their days are dated in UTC, on the pinned calendar under test.
      const realToday = todayIn('UTC');
      const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
      const templates = await readTemplates(tx, { active: true });
      let logo: { url: string; width: number; height: number } | null = null;
      if (org.logo_key && org.logo_sha256) {
        const check = checkLogo(await ctx.files.get(org.logo_key));
        if (check.ok) logo = { url: signLink(ctx.config.FILE_SIGNING_SECRET, LOGO_PATH, { h: org.logo_sha256 }, { userId: ctx.userId, orgId: ctx.orgId }), width: check.width, height: check.height };
      }
      return {
        organisation: org.name,
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name,
          type: t.file_type,
          language: t.language,
          fields: t.fields,
          uploadedBy: t.uploaded_by_name ?? '',
          uploadedOn: dayOnCalendar(t.uploaded_on, realToday, today),
          version: t.version,
        })),
        logo,
      };
    }),
  ),

  /** Stops offering a template. Files already made with it, and the reports that name it, keep it. */
  removeTemplate: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update report_template set status = 'retired', updated_at = now() where id = ${input.id} and version = ${input.version} and status = 'active' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'report_template', input.id) };
    }),
  ),

  /** Removes the logo from the organisation; the file stays stored for the reports approved with it. */
  removeLogo: orgProcedure.mutation(({ ctx }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      await tx.execute(sql`select app.set_organisation_logo(null, null, null)`);
      return { ok: true as const };
    }),
  ),
});
