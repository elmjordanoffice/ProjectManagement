/**
 * The Organisation area (docs/delivery-and-agile.md section 4.7; UX-42): the organisation's own pages,
 * outside any project. Owners and admins read and change all of it: its members and their roles, who
 * may create projects, its project templates, and, from step 3c (docs/reports-and-sponsor.md sections
 * 3 and 12.6), its report templates and logo. Portfolio leads read its projects alone, each with its
 * status word. Members and guests have none of it. The database enforces each change
 * (app.set_organisation_settings, app.set_member_role, app.remove_member, app.set_may_create,
 * app.save_project_template, app.retire_project_template); these routes refuse first, in words.
 *
 * Report templates and the logo are uploaded through plain HTTP routes (delivery/routes.ts), checked
 * by their content; here they are listed, a template is removed (retired, so files made with it are
 * not changed and it is no longer offered), and the logo is removed. A replaced or removed logo file
 * is kept, because an approved report's content names the logo it was approved with.
 */
import { approachOf, dayOnCalendar, invitationExpiry, ORG_ROLES, uuidv7, type DeliveryApproach, type OrgRole, type ProjectRole, type ProjectStatus, type Stage } from '@almodeer/domain';
import { sql, withContext, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated } from '../access';
import { LOGO_PATH } from '../delivery/routes';
import { readTemplates } from '../delivery/load';
import { checkLogo } from '../exports/reportTemplates';
import { todayIn } from '../plan/snapshot';
import { refreshStatus } from '../status/pipeline';
import { composeStatus } from '../status/view';
import { signLink } from '../transfer/links';
import { orgProcedure, router } from '../trpc';

async function requireOwnerOrAdmin(tx: Tx): Promise<void> {
  const role = (await tx.execute<{ role: string | null }>(sql`select app.org_role()::text as role`)).rows[0]?.role;
  if (role !== 'owner' && role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

/** The roles a member is given from Members: every role but a guest's, who is invited to a project for a party. Only an owner gives the owner's. */
const MEMBER_ROLES = ORG_ROLES.filter((r): r is Exclude<OrgRole, 'guest'> => r !== 'guest');

/** Worst first, as the sponsor's list is (docs/reports-and-sponsor.md section 11.4); a project with no status yet last. */
const WORST: Record<ProjectStatus, number> = { off_track: 0, at_risk: 1, on_track: 2 };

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

  /**
   * Organisation → Members, for owners and admins: each member with their organisation role, whether
   * they may create projects while the organisation lists them, and the projects they are on with
   * their role on each; then the guests, who are invited per project for a party. Never anyone's
   * activity, count of work or workload.
   */
  members: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const org = (await tx.execute<{ project_creation: 'members' | 'listed' }>(sql`select project_creation from organisation where id = app.org_id()`)).rows[0]!;
      const rows = (
        await tx.execute<{ user_id: string; name: string; email: string; role: OrgRole; may_create: boolean; version: number }>(
          sql`select m.user_id, u.name, u.email, m.role, m.may_create_projects as may_create, m.version
              from membership m join app_user u on u.id = m.user_id where m.org_id = app.org_id()
              order by array_position(array['owner','admin','portfolio_lead','member','guest']::org_role[], m.role), u.name, u.id`,
        )
      ).rows;
      const roles = (
        await tx.execute<{ user_id: string; project_id: string; project: string; code: string; role: ProjectRole }>(
          sql`select pm.user_id, p.id as project_id, p.name as project, p.code, pm.role from project_member pm join project p on p.id = pm.project_id
              where pm.org_id = app.org_id() order by p.name, p.id`,
        )
      ).rows;
      const pending = (
        await tx.execute<{ id: string; email: string; org_role: OrgRole; expires_at: Date }>(
          sql`select id, email, org_role, expires_at from invitation
              where org_id = app.org_id() and project_id is null and accepted_at is null and revoked_at is null and expires_at > now() order by created_at`,
        )
      ).rows;
      const person = (r: (typeof rows)[number]) => ({
        userId: r.user_id,
        name: r.name,
        email: r.email,
        role: r.role,
        mayCreate: r.role === 'owner' || r.role === 'admin' || org.project_creation === 'members' || r.may_create,
        listed: r.may_create,
        version: r.version,
        me: r.user_id === ctx.userId,
        projects: roles.filter((x) => x.user_id === r.user_id).map((x) => ({ id: x.project_id, name: x.project, code: x.code, role: x.role })),
      });
      return {
        projectCreation: org.project_creation,
        myRole: ctx.orgRole,
        members: rows.filter((r) => r.role !== 'guest').map(person),
        guests: rows.filter((r) => r.role === 'guest').map(person),
        invitations: pending.map((i) => ({ id: i.id, email: i.email, role: i.org_role, expiresAt: new Date(i.expires_at), link: `${ctx.config.APP_ORIGIN}/invite/${i.id}` })),
      };
    }),
  ),

  /** Invites someone to the organisation with a role and no project; nothing is emailed, the link is copied. Nobody is invited as an owner: another owner makes them one from Members. */
  invite: orgProcedure
    .input(z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(254)), role: z.enum(['member', 'portfolio_lead', 'admin']) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireOwnerOrAdmin(tx);
        const member = await tx.execute(sql`select 1 from membership m join app_user u on u.id = m.user_id where m.org_id = app.org_id() and u.email = ${input.email} and m.role <> 'guest'`);
        if (member.rows.length > 0) throw new TRPCError({ code: 'CONFLICT', message: 'alreadyMember' });
        const open = await tx.execute(sql`select 1 from invitation where org_id = app.org_id() and project_id is null and email = ${input.email}
                                           and accepted_at is null and revoked_at is null and expires_at > now()`);
        if (open.rows.length > 0) throw new TRPCError({ code: 'CONFLICT', message: 'alreadyInvited' });
        const id = uuidv7();
        await tx.execute(sql`insert into invitation (id, org_id, email, org_role, invited_by, expires_at)
                             values (${id}, app.org_id(), ${input.email}, ${input.role}, app.user_id(), ${invitationExpiry().toISOString()})`);
        return { id, link: `${ctx.config.APP_ORIGIN}/invite/${id}` };
      }),
    ),

  /** Changes a member's organisation role; an owner's only by another owner, and never leaving the organisation without one. */
  setRole: orgProcedure.input(z.object({ userId: z.uuid(), role: z.enum(MEMBER_ROLES) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const version = (await tx.execute<{ version: number }>(sql`select app.set_member_role(${input.userId}, ${input.role}::org_role) as version`)).rows[0]!.version;
      return { version };
    }),
  ),

  /** Removes someone from the organisation: their membership and their project roles end; what they wrote stays, under their name. */
  removeMember: orgProcedure.input(z.object({ userId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      if (input.userId === ctx.userId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'notYourself' });
      await tx.execute(sql`select app.remove_member(${input.userId})`);
      return { ok: true as const };
    }),
  ),

  /** "May create projects", for a member or portfolio lead, read while the organisation lists them. */
  setMayCreate: orgProcedure.input(z.object({ userId: z.uuid(), on: z.boolean() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const version = (await tx.execute<{ version: number }>(sql`select app.set_may_create(${input.userId}, ${input.on}) as version`)).rows[0]!.version;
      return { version };
    }),
  ),

  /**
   * Organisation → Projects, for owners, admins and portfolio leads: every project with its client,
   * how its work runs, its stage, contract date and status word, worst first; a project with no
   * project manager says so. The status word only, as the organisation's leaders read it today.
   */
  projects: orgProcedure.query(async ({ ctx }) => {
    if (ctx.orgRole !== 'owner' && ctx.orgRole !== 'admin' && ctx.orgRole !== 'portfolio_lead') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
    const projects = await ctx.run(
      async (tx) =>
        (
          await tx.execute<{
            id: string; name: string; code: string; phase: Stage; approach: DeliveryApproach; chosen_at: Date | null; finishes_on: string | null;
            client: string | null; managed: boolean; cadence: 'sprints' | 'flow' | null;
          }>(sql`select p.id, p.name, p.code, p.phase, p.approach, p.approach_chosen_at as chosen_at, p.finishes_on::text, app.work_cadence(p.id) as cadence,
                        (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client,
                        exists (select 1 from project_member pm where pm.project_id = p.id and pm.role = 'manager') as managed
                 from project p where p.org_id = app.org_id() order by p.name, p.id`)
        ).rows,
    );
    const rows = [];
    for (const p of projects) {
      const run = p.managed ? await refreshStatus(ctx.db, ctx.orgId, ctx.userId, p.id, ctx.config.ALMODEER_TODAY) : null;
      const status = run ? await withContext(ctx.db, { userId: ctx.userId, orgId: ctx.orgId }, (tx) => composeStatus(tx, p.id, run)) : null;
      rows.push({
        id: p.id,
        name: p.name,
        code: p.code,
        client: p.client,
        approach: approachOf({ approach: p.approach, chosenAt: p.chosen_at ? new Date(p.chosen_at).toISOString() : null, cadence: p.cadence }),
        stage: p.phase,
        contractDate: p.finishes_on,
        status: status?.status ?? null,
        needsManager: !p.managed,
      });
    }
    return rows.sort(
      (a, b) =>
        (a.status ? WORST[a.status] : 3) - (b.status ? WORST[b.status] : 3) ||
        (a.contractDate ?? '9999-12-31').localeCompare(b.contractDate ?? '9999-12-31') ||
        a.name.localeCompare(b.name),
    );
  }),

  /**
   * Organisation → Templates → Projects, for owners and admins: the organisation's project templates,
   * active and retired, with who made each and from which project, and the projects one can be saved from.
   */
  projectTemplates: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const templates = (
        await tx.execute<{
          id: string; name: string; line: string | null; approach: DeliveryApproach; status: 'active' | 'retired'; made_at: Date; made_by: string | null;
          made_from: string | null; rows: number; cadence: 'sprints' | 'flow' | null;
        }>(sql`select t.id, t.name, t.line, t.approach, t.setup->>'cadence' as cadence, t.status, t.made_at, u.name as made_by, p.name as made_from, jsonb_array_length(t.outline) as rows
               from project_template t left join app_user u on u.id = t.made_by left join project p on p.id = t.made_from
               where t.org_id = app.org_id() order by t.status, t.name, t.id`)
      ).rows;
      const projects = (await tx.execute<{ id: string; name: string; code: string }>(sql`select id, name, code from project where org_id = app.org_id() order by name, id`)).rows;
      const realToday = todayIn('UTC');
      const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
      return {
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name,
          line: t.line,
          approach: approachOf({ approach: t.approach, chosenAt: new Date(t.made_at).toISOString(), cadence: t.cadence }).choice,
          active: t.status === 'active',
          madeBy: t.made_by ?? '',
          madeFrom: t.made_from,
          madeOn: dayOnCalendar(new Date(t.made_at).toISOString().slice(0, 10), realToday, today),
          rows: t.rows,
        })),
        projects,
      };
    }),
  ),

  /** Saves a project's structure as one of the organisation's templates: a frozen copy holding no person, date, deadline, progress, note or entry. */
  saveTemplate: orgProcedure
    .input(z.object({ projectId: z.uuid(), name: z.string().trim().min(1).max(80), line: z.string().trim().max(300).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireOwnerOrAdmin(tx);
        const id = (await tx.execute<{ id: string }>(sql`select app.save_project_template(${input.projectId}, ${input.name}, ${input.line}) as id`)).rows[0]!.id;
        return { id };
      }),
    ),

  /** Retires a project template: it is not offered again, and the projects made from it keep what it gave them. */
  retireTemplate: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      await tx.execute(sql`select app.retire_project_template(${input.id})`);
      return { ok: true as const };
    }),
  ),

  /** Organisation → Settings, for owners and admins: its name and who may create projects, with the row's version. */
  general: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      await requireOwnerOrAdmin(tx);
      const row = (
        await tx.execute<{ name: string; project_creation: 'members' | 'listed'; version: number }>(sql`select name, project_creation, version from organisation where id = app.org_id()`)
      ).rows[0]!;
      return { name: row.name, projectCreation: row.project_creation, version: row.version };
    }),
  ),

  /** Changes the organisation's name and who may create projects, against the version read. */
  updateGeneral: orgProcedure
    .input(z.object({ name: z.string().trim().min(1).max(120), projectCreation: z.enum(['members', 'listed']), version: z.number().int() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireOwnerOrAdmin(tx);
        const version = (
          await tx.execute<{ version: number }>(sql`select app.set_organisation_settings(${input.name}, ${input.projectCreation}, ${input.version}) as version`)
        ).rows[0]!.version;
        return { version };
      }),
    ),
});
