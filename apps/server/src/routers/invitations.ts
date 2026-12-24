import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  canInviteToProject,
  invitationExpiry,
  invitationInput,
  uuidv7,
  type OrgRole,
  type ProjectRole,
} from '@almodeer/domain';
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
   * Invites someone to a project. Nothing is emailed (Phase 3 adds approved email); the inviter
   * copies the link and sends it themselves.
   */
  create: orgProcedure.input(invitationInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!input.projectId || !input.projectRole) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'projectAndRoleTogether' });
      }
      const myRole = (
        await tx.execute<{ role: ProjectRole | null }>(sql`select app.project_role(${input.projectId}) as role`)
      ).rows[0]?.role ?? null;
      if (!canInviteToProject({ orgRole: ctx.orgRole, projectRole: myRole }, input.projectRole)) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      }
      const member = await tx.execute(sql`select 1 from project_member pm join app_user u on u.id = pm.user_id
                                           where pm.project_id = ${input.projectId} and u.email = ${input.email} and pm.access_ended_at is null`);
      if (member.rows.length > 0) throw new TRPCError({ code: 'CONFLICT', message: 'alreadyMember' });
      const open = await tx.execute(sql`select 1 from invitation where project_id = ${input.projectId} and email = ${input.email}
                                         and accepted_at is null and revoked_at is null and expires_at > now()`);
      if (open.rows.length > 0) throw new TRPCError({ code: 'CONFLICT', message: 'alreadyInvited' });
      // Only an owner or administrator raises a guest to member (migration 0020). Anyone else's invitation leaves
      // them a guest, who joins from a named party and never on our side by default (migration 0141).
      if (!input.partyId && ctx.orgRole !== 'owner' && ctx.orgRole !== 'admin') {
        const guest = await tx.execute(sql`select 1 from membership m join app_user u on u.id = m.user_id
                                            where m.org_id = app.org_id() and m.role = 'guest' and u.email = ${input.email}`);
        if (guest.rows.length > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'guestNeedsParty' });
      }

      const id = uuidv7();
      await tx.execute(sql`insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
        values (${id}, app.org_id(), ${input.email}, ${input.orgRole}, ${input.projectId}, ${input.projectRole},
                ${input.partyId ?? null}, app.user_id(), ${invitationExpiry().toISOString()})`);
      return { id, link: `${ctx.config.APP_ORIGIN}/invite/${id}` };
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
