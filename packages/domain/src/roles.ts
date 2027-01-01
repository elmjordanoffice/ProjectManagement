import type { PartyKind } from './project';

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

/** The parts somebody can have in the project, by the side they stand on, the likeliest first. */
export const ROLES_FROM: Readonly<Record<PartyKind, readonly ProjectRole[]>> = {
  internal: ['team', 'co_manager', 'sponsor', 'observer', 'manager'],
  sponsor: ['sponsor', 'observer'],
  client: ['client_rep', 'observer'],
  vendor: ['vendor_rep', 'observer'],
  partner: ['vendor_rep', 'observer'],
};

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

/**
 * Who may take somebody off a project (migration 0224): whoever manages it, and a project manager only another one. Nobody takes
 * themselves off, and the last project manager stays, as the database holds.
 */
export const canTakeOffProject = (taker: ProjectRole | null, role: ProjectRole | null): boolean => taker === 'manager' || (taker === 'co_manager' && role !== 'manager');

/** The organisation role an invitation creates when the invited person is not yet a member. */
export function orgRoleForProjectInvite(projectRole: ProjectRole, external: boolean): OrgRole {
  if (external || isGuestProjectRole(projectRole)) return 'guest';
  return 'member';
}

/** And for somebody the project names already, or names now, by the side they stand on. Whoever comes from outside is a guest; the sponsor is one of our own people. */
export const orgRoleFrom = (side: PartyKind, projectRole: ProjectRole): OrgRole => orgRoleForProjectInvite(projectRole, side !== 'internal' && projectRole !== 'sponsor');
