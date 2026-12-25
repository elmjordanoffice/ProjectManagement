/** Making an invitation, for whoever is invited by themselves and for whoever is added to a project with one. */
import { sql, type Tx } from '@almodeer/db';
import { canInviteToProject, invitationExpiry, managesOrganisation, uuidv7, type OrgRole, type PartyKind, type ProjectRole } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';

interface Invited {
  email: string;
  orgRole: OrgRole;
  projectId: string;
  projectRole: ProjectRole;
  /** The side they come from. Without one it is ours. */
  partyId?: string | undefined;
}

export async function invite(tx: Tx, ctx: { orgRole: OrgRole; config: { APP_ORIGIN: string } }, { email, orgRole, projectId, projectRole, partyId }: Invited): Promise<{ id: string; link: string }> {
  const myRole = (await tx.execute<{ role: ProjectRole | null }>(sql`select app.project_role(${projectId}) as role`)).rows[0]?.role ?? null;
  if (!canInviteToProject({ orgRole: ctx.orgRole, projectRole: myRole }, projectRole)) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const member = await tx.execute(sql`select 1 from project_member pm join app_user u on u.id = pm.user_id
                                       where pm.project_id = ${projectId} and u.email = ${email} and pm.access_ended_at is null`);
  if (member.rows.length > 0) throw new TRPCError({ code: 'CONFLICT', message: 'alreadyMember' });
  const open = await tx.execute(sql`select 1 from invitation where project_id = ${projectId} and email = ${email}
                                     and accepted_at is null and revoked_at is null and expires_at > now()`);
  if (open.rows.length > 0) throw new TRPCError({ code: 'CONFLICT', message: 'alreadyInvited' });
  // A guest joins from the party they come from, and never on our side (migrations 0141 and 0193). Only an owner or an
  // administrator raises a guest to member (migration 0020), so anyone else's invitation leaves them one.
  const side = partyId ? (await tx.execute<{ kind: PartyKind }>(sql`select kind from party where id = ${partyId} and project_id = ${projectId}`)).rows[0]?.kind : 'internal';
  if (!side) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  if (side === 'internal') {
    if (orgRole === 'guest') throw new TRPCError({ code: 'BAD_REQUEST', message: 'guestNeedsParty' });
    const { guest, represents } = (
      await tx.execute<{ guest: boolean; represents: boolean }>(sql`
        select exists (select 1 from membership m join app_user u on u.id = m.user_id where m.org_id = app.org_id() and m.role = 'guest' and u.email = ${email}) as guest,
               exists (select 1 from project_member pm join app_user u on u.id = pm.user_id where pm.org_id = app.org_id() and pm.role in ('client_rep', 'vendor_rep') and u.email = ${email}) as represents`)
    ).rows[0]!;
    // Whoever speaks for a client or a vendor stays a guest, whoever invites them (app.accept_invitation): it is said here, not to them as they join.
    if (guest && !managesOrganisation(ctx.orgRole)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'guestNeedsParty' });
    if (guest && represents) throw new TRPCError({ code: 'BAD_REQUEST', message: 'representsThem' });
  }
  const id = uuidv7();
  await tx.execute(sql`insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
    values (${id}, app.org_id(), ${email}, ${orgRole}, ${projectId}, ${projectRole}, ${partyId ?? null}, app.user_id(), ${invitationExpiry().toISOString()})`);
  return { id, link: `${ctx.config.APP_ORIGIN}/invite/${id}` };
}
