/**
 * Keeping and deleting archived projects (docs/knowledge-and-archive.md section 10.6): the
 * organisation's keeping period, which owners and admins set; Organisation → Projects → Archived, which
 * owners, admins and portfolio leads read; an owner's request to delete a project for good, which waits
 * 30 days and any owner may cancel; and the tombstones deleted projects leave. Nothing is deleted
 * automatically.
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sql } from '@almodeer/db';
import { dayOnCalendar, ReasonSchema } from '@almodeer/domain';
import { todayIn } from '../plan/snapshot';
import { benefitCounts } from '../portfolio/read';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });

export const retentionRouter = router({
  /** The keeping period, and whether this person may set it. */
  settings: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      const r = (await tx.execute<{ years: number | null; role: string }>(sql`select keep_archived_years as years, app.org_role()::text as role from organisation where id = app.org_id()`)).rows[0]!;
      return { years: r.years, canSet: r.role === 'owner' || r.role === 'admin' };
    }),
  ),

  setYears: orgProcedure.input(z.object({ years: z.number().int().min(1).max(30).nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({ version: (await tx.execute<{ v: number }>(sql`select app.set_keep_archived(${input.years}::smallint) as v`)).rows[0]!.v })),
  ),

  /**
   * Organisation → Projects → Archived: each archived project, its keeping period, any deletion asked for, and
   * its confirmed benefits counted by state (Phase 5's join; docs/closure-and-portfolio.md section 6.6), which go
   * on being measured after archiving.
   */
  archived: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      const role = (await tx.execute<{ role: string }>(sql`select app.org_role()::text as role`)).rows[0]?.role;
      if (role !== 'owner' && role !== 'admin' && role !== 'portfolio_lead') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const today = (await tx.execute<{ d: string }>(sql`select coalesce(nullif(current_setting('app.today', true), '')::date, current_date)::text as d`)).rows[0]!.d;
      const rows = (
        await tx.execute<{
          project_id: string; name: string; code: string; archived_on: string; archived_by_name: string | null; keep_until: string | null;
          deletion_requested_on: string | null; delete_after: string | null; deletion_requested_by_name: string | null;
        }>(sql`select project_id, name, code, archived_on::text, archived_by_name, keep_until::text, deletion_requested_on::text, delete_after::text, deletion_requested_by_name
               from app.archived_projects()`)
      ).rows;
      const years = (await tx.execute<{ years: number | null }>(sql`select keep_archived_years as years from organisation where id = app.org_id()`)).rows[0]!.years;
      // ctx.run has pinned the day already where tests pin it.
      const benefits = await benefitCounts(tx, undefined);
      const realToday = todayIn('UTC');
      const tombstones =
        role === 'owner' || role === 'admin'
          ? (
              await tx.execute<{ name: string; code: string; deleted_on: string; by: string | null; files: number; records: number }>(
                sql`select t.name, t.code, t.deleted_at::date::text as deleted_on, u.name as by, t.files, t.records
                    from project_tombstone t left join app_user u on u.id = t.deletion_requested_by order by t.deleted_at desc`,
              )
            ).rows
          : [];
      return {
        today,
        years,
        role,
        canDelete: role === 'owner',
        canRestore: role === 'owner' || role === 'admin',
        projects: rows.map((r) => ({
          id: r.project_id,
          name: r.name,
          code: r.code,
          archivedOn: r.archived_on,
          archivedBy: r.archived_by_name,
          keepUntil: r.keep_until,
          past: r.keep_until !== null && r.keep_until < today,
          deletion: r.deletion_requested_on ? { on: r.deletion_requested_on, after: r.delete_after!, by: r.deletion_requested_by_name } : null,
          benefits: benefits.get(r.project_id) ?? [],
        })),
        tombstones: tombstones.map((t) => ({ name: t.name, code: t.code, deletedOn: dayOnCalendar(t.deleted_on, realToday, today), by: t.by, files: t.files, records: t.records })),
      };
    }),
  ),

  /** An owner asks for an archived project to be deleted, typing its code to confirm; it happens 30 days later unless cancelled. */
  requestDeletion: orgProcedure.input(projectInput.extend({ code: z.string().trim().min(1).max(10), note: ReasonSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const code = (await tx.execute<{ code: string }>(sql`select code from project where id = ${input.projectId}`)).rows[0]?.code;
      if (!code) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (code !== input.code.toUpperCase()) throw new TRPCError({ code: 'BAD_REQUEST', message: 'codeMismatch' });
      return { after: (await tx.execute<{ d: string }>(sql`select app.request_project_deletion(${input.projectId}, ${input.note})::text as d`)).rows[0]!.d };
    }),
  ),

  cancelDeletion: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.cancel_project_deletion(${input.projectId})`);
      return { ok: true };
    }),
  ),
});
