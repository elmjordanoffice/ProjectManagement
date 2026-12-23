export const ORG_ROLES = ['owner', 'admin', 'portfolio_lead', 'member', 'guest'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const PROJECT_ROLES = [
  'manager',
  'co_manager',
  'team',
  'sponsor',
  'client_rep',
  'vendor_rep',
  'observer',
] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

/** Project roles held by people from outside the organisation. They always represent a party. */
export const GUEST_PROJECT_ROLES: readonly ProjectRole[] = ['client_rep', 'vendor_rep'];

/** Project roles a guest may hold. Observers may be internal or external (an outside auditor). */
export const ROLES_OPEN_TO_GUESTS: readonly ProjectRole[] = ['client_rep', 'vendor_rep', 'observer'];

export function isGuestProjectRole(role: ProjectRole): boolean {
  return GUEST_PROJECT_ROLES.includes(role);
}

/** Organisation roles that can manage members and invitations for the whole organisation. */
export function managesOrganisation(role: OrgRole): boolean {
  return role === 'owner' || role === 'admin';
}

/** Organisation roles that open every project of the organisation, with a role on it or without (the database's `app.can_see_project`). */
export function seesEveryProject(role: OrgRole): boolean {
  return managesOrganisation(role) || role === 'portfolio_lead';
}

/** Project roles that run the project: they see every shared item and invite people. */
export function runsProject(role: ProjectRole | null): boolean {
  return role === 'manager' || role === 'co_manager';
}

/**
 * Who may invite someone to a project with a given role.
 * Org owners and admins invite anyone. The PM invites anyone, including another PM. The co-manager
 * invites anyone except a PM. The database's invitation policy enforces the same rule.
 */
export function canInviteToProject(
  inviter: { orgRole: OrgRole; projectRole: ProjectRole | null },
  invitedRole: ProjectRole,
): boolean {
  if (managesOrganisation(inviter.orgRole)) return true;
  if (inviter.projectRole === 'manager') return true;
  if (inviter.projectRole === 'co_manager') return invitedRole !== 'manager';
  return false;
}

/** The organisation role an invitation creates when the invited person is not yet a member. */
export function orgRoleForProjectInvite(projectRole: ProjectRole, external: boolean): OrgRole {
  if (external || isGuestProjectRole(projectRole)) return 'guest';
  return 'member';
}
