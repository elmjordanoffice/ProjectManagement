import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { invitationInput, type OrgRole, type ProjectRole } from '@almodeer/domain';
import { invite } from '../team/invite';
import { authedProcedure, orgProcedure, router } from '../trpc';

export const invitationsRouter = router({
  /** Accepts an invitation addressed to the signed-in person. Returns the organisation joined. */
  accept: authedProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.asUser(async (tx) => {
      const rows = await tx.execute<{ org_id: string }>(sql`select app.accept_invitation(${input.id}) as org_id`);
      return { orgId: rows.rows[0]!.org_id };
    }),
  ),

  /** Whether an invitation that doesn't open was withdrawn: said to whom it was sent, and to anybody else it wasn't. */
  withdrawn: authedProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.asUser(async (tx) => (await tx.execute<{ withdrawn: boolean }>(sql`select app.invitation_withdrawn(${input.id}) as withdrawn`)).rows[0]!),
  ),

  /** Open invitations to a project. Visible to the people who run it. */
  list: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{
        id: string; email: string; org_role: OrgRole; project_role: ProjectRole; party_id: string | null;
        party_name: string | null; invited_by_name: string; expires_at: Date; created_at: Date; handed_on: Date | null;
      }>(sql`select i.id, i.email, i.org_role, i.project_role, i.party_id, pa.name as party_name,
                    u.name as invited_by_name, i.expires_at, i.created_at, i.handed_on
             from invitation i
             left join party pa on pa.id = i.party_id
             left join app_user u on u.id = i.invited_by
             where i.project_id = ${input.projectId} and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
             order by i.created_at desc`);
      return rows.rows.map((r) => ({
        id: r.id, email: r.email, orgRole: r.org_role, projectRole: r.project_role, partyId: r.party_id,
        partyName: r.party_name, invitedByName: r.invited_by_name, expiresAt: new Date(r.expires_at),
        createdAt: new Date(r.created_at),
        /** When its link was first copied or put in an email; null while nobody has been told. */
        handedOn: r.handed_on ? new Date(r.handed_on) : null,
        link: `${ctx.config.APP_ORIGIN}/invite/${r.id}`,
      }));
    }),
  ),

  /**
   * Invitations whose time ran out unused in the last thirty days, for whoever could make them anew: nobody else would learn that
   * the link stopped working. Of each address the last one alone, and none of somebody who was invited again or is here by now.
   */
  expired: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{ id: string; email: string; project_role: ProjectRole; party_id: string | null; party_name: string | null; expires_at: Date }>(
        sql`select i.id, i.email, i.project_role, i.party_id, pa.name as party_name, i.expires_at
            from invitation i left join party pa on pa.id = i.party_id
            where i.project_id = ${input.projectId} and i.accepted_at is null and i.revoked_at is null
              and i.expires_at <= now() and i.expires_at > now() - interval '30 days'
              and not exists (select 1 from invitation n where n.project_id = i.project_id and n.email = i.email and (n.created_at, n.id) > (i.created_at, i.id))
              and not exists (select 1 from project_member pm join app_user u on u.id = pm.user_id where pm.project_id = i.project_id and u.email = i.email and pm.access_ended_at is null)
            order by i.expires_at desc, i.id`,
      );
      return rows.rows.map((r) => ({ id: r.id, email: r.email, projectRole: r.project_role, partyId: r.party_id, partyName: r.party_name, expiresAt: new Date(r.expires_at) }));
    }),
  ),

  /**
   * Invites someone to a project. Nothing is emailed (Phase 3 adds approved email); the inviter
   * copies the link and sends it themselves.
   */
  create: orgProcedure.input(invitationInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { projectId, projectRole, personId, ...rest } = input;
      if (!projectId || !projectRole) throw new TRPCError({ code: 'BAD_REQUEST', message: 'projectAndRoleTogether' });
      if (!personId) return invite(tx, ctx, { ...rest, projectId, projectRole });
      const named = (await tx.execute<{ party_id: string }>(sql`select party_id from person where id = ${personId} and project_id = ${projectId}`)).rows[0];
      if (!named) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (rest.partyId && rest.partyId !== named.party_id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const made = await invite(tx, ctx, { ...rest, projectId, projectRole, partyId: named.party_id });
      await tx.execute(sql`select app.address_person(${personId}, ${rest.email})`);
      return made;
    }),
  ),

  /** Its link was copied or put in an email, so from now on the person counts as invited. The first time is the one kept. */
  handed: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute(sql`update invitation set handed_on = coalesce(handed_on, now()) where id = ${input.id} and revoked_at is null returning id`);
      if (rows.rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true };
    }),
  ),

  revoke: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute(sql`update invitation set revoked_at = now() where id = ${input.id} and revoked_at is null returning id`);
      if (rows.rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true };
    }),
  ),
});
